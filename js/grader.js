/*
 * grader.js — move classification in the style of Chess.com's Classification V2.
 *
 * Core rule: the Expected Points model. A move is judged by how much it lowers
 * the mover's expected score (0..1), where expected score depends on both the
 * engine evaluation and the player's rating. Thresholds (expected points lost):
 *   Best 0  ·  Excellent ≤ .02  ·  Good ≤ .05  ·  Inaccuracy ≤ .10  ·  Mistake ≤ .20  ·  Blunder > .20
 *
 * Special labels:
 *   Book       the move reaches a known opening position (from openings.js)
 *   Brilliant  best or nearly best AND a sound piece sacrifice, when you were not
 *              already completely winning and are not worse after it
 *   Great      best or nearly best AND every other move is much worse (an "only move"),
 *              or a critical turning point
 *   Miss       an error right after your opponent's mistake: you failed to punish it
 *
 * On top of that, a material safety net makes sure a move that throws away a
 * piece is never shown as good just because the position was already decided.
 */
(function (global) {
  'use strict';

  const RANK = { brilliant: 0, great: 1, best: 2, excellent: 3, good: 4, book: 4, inaccuracy: 5, mistake: 6, miss: 7, blunder: 8 };
  const worse = (a, b) => (RANK[b] > RANK[a] ? b : a);

  function make(C, Openings) {
    const VAL = C.PIECE_VALUES;
    const isMate = s => Math.abs(s) > C.MATE - 200;
    const clampCp = s => isMate(s) ? Math.sign(s) * 2000 : Math.max(-2000, Math.min(2000, s));

    // value of the cheapest legal capturer of `sq` for side `by` (0 if none)
    function cheapestAttacker(pos, sq, by) {
      const flip = pos.turn !== by;
      if (flip) pos.makeNull();
      let best = 0;
      for (const mv of pos.genMoves([], true)) {
        if (C.mTo(mv) !== sq) continue;
        const us = pos.turn;
        const pt = pos.board[C.mFrom(mv)] & 7;
        pos.make(mv);
        const legal = !pos.isAttacked(pos.kingSq[us], us ^ 1);
        pos.unmake();
        if (!legal) continue;
        const v = pt === C.K ? 5000 : VAL[pt];
        if (!best || v < best) best = v;
      }
      if (flip) pos.unmakeNull();
      return best;
    }

    // does the move leave a piece (N, B, R, Q) where it can be taken for less than it is worth?
    function isSacrifice(pos, m) {
      const from = C.mFrom(m), to = C.mTo(m);
      const mover = pos.board[from] & 7;
      if (mover === C.P || mover === C.K) return false;
      const captured = (C.mFlags(m) & C.F_CAP) ? (VAL[pos.board[to] & 7] || 100) : 0;
      const us = pos.turn;
      pos.make(m);
      let sac = false;
      const att = cheapestAttacker(pos, to, us ^ 1);
      if (att && att < 5000) {
        const defended = pos.isAttacked(to, us);
        const given = VAL[mover] - captured;
        if (!defended && given >= 200) sac = true;
        if (defended && att < VAL[mover] && given - att >= 150) sac = true;
      }
      pos.unmake();
      return sac;
    }

    // o: { pos (position before the move), rec (move record), before, after (engine results,
    //      white's view: score, best, second), prevKind, prevMove, rating, standardStart, ply }
    function classify(o) {
      const sign = o.rec.color === 0 ? 1 : -1;
      const ep = s => C.expectedPoints(sign * s, o.rating);
      const epBest = ep(o.before.score);
      const epPlayed = ep(o.after.score);
      const isBest = o.rec.uci === o.before.best;
      const loss = isBest ? 0 : Math.max(0, epBest - epPlayed);
      const acc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss * 100) - 3.1669));

      if (o.standardStart && o.ply <= 30 && Openings && o.rec.fen && Openings.isBookPosition(o.rec.fen)) return { kind: 'book', loss: 0, acc: 100 };

      let kind = isBest || loss < 0.0005 ? 'best' : loss <= 0.02 ? 'excellent' : loss <= 0.05 ? 'good' : loss <= 0.10 ? 'inaccuracy' : loss <= 0.20 ? 'mistake' : 'blunder';

      // material safety net (centipawns from the mover's view)
      const cpB = clampCp(sign * o.before.score), cpA = clampCp(sign * o.after.score);
      const cpLoss = Math.max(0, cpB - cpA);
      // (classic rule of thumb: losing 2+ pawns of value is a blunder, 1.5 a mistake, 1 an inaccuracy)
      if (cpA < 500) {
        if (cpLoss >= 300 && cpA > -1500) kind = worse(kind, 'blunder');
        else if (cpLoss >= 160) kind = worse(kind, 'mistake');
        else if (cpLoss >= 100) kind = worse(kind, 'inaccuracy');
      }

      // walking into a forced mate that wasn't there before is always a blunder
      if (isMate(o.after.score) && sign * o.after.score < 0 && !(isMate(o.before.score) && sign * o.before.score < 0)) kind = 'blunder';
      // letting a forced mate slip away (while not still winning big) is a miss
      else if (isMate(o.before.score) && sign * o.before.score > 0 && !isMate(o.after.score) && cpA < 500) kind = worse(kind, 'miss');

      // Miss: an error right after the opponent's error
      if ((kind === 'mistake' || kind === 'blunder') && (o.prevKind === 'mistake' || o.prevKind === 'blunder' || o.prevKind === 'miss')) kind = 'miss';

      // Brilliant / Great (only for best or nearly best moves)
      if (loss <= 0.02 && RANK[kind] <= RANK.excellent) {
        const generous = o.rating < 1000;
        if (epPlayed >= 0.5 && epBest < 0.95 && isSacrifice(o.pos, o.rec.m)) kind = 'brilliant';
        else if (o.before.second != null) {
          const epSecond = ep(o.before.second);
          const recapture = o.prevMove && (C.mFlags(o.prevMove) & C.F_CAP) && C.mTo(o.prevMove) === C.mTo(o.rec.m);
          const gap = generous ? 0.18 : 0.25;
          if (!recapture && epBest - epSecond >= gap && epBest >= 0.3 && epBest < 0.97) kind = 'great';
        }
      }
      return { kind, loss, acc };
    }

    // rough playing strength for an average accuracy (for the game report)
    function performance(acc) {
      const T = [[40, 300], [55, 600], [65, 900], [72, 1100], [78, 1350], [83, 1600], [87, 1850], [91, 2100], [94, 2350], [97, 2650]];
      if (acc <= T[0][0]) return T[0][1];
      for (let i = 1; i < T.length; i++) if (acc <= T[i][0]) {
        const [a0, r0] = T[i - 1], [a1, r1] = T[i];
        return Math.round((r0 + (r1 - r0) * (acc - a0) / (a1 - a0)) / 50) * 50;
      }
      return T[T.length - 1][1];
    }

    return { classify, performance, isSacrifice };
  }

  global.Grader = { make, RANK };
})(typeof window !== 'undefined' ? window : globalThis);
