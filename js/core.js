/*
 * core.js — chess rules + bot engine.
 *
 * Everything lives inside ChessCore() so the same code can run on the page
 * AND inside a Web Worker (the UI stringifies this function to build the
 * worker, so the bot can think without freezing the page).
 *
 * Board: 64 squares, index 0 = a8, 7 = h8, 56 = a1, 63 = h1.
 * Pieces: 0 empty, 1-6 white P N B R Q K, 9-14 black (8 | type).
 * Moves are ints: from | to<<6 | promo<<12 | flags<<16.
 */
function ChessCore(scope) {
  'use strict';

  const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
  const WHITE = 0, BLACK = 1;
  const FILES = 'abcdefgh';
  const F_CAP = 1, F_EP = 2, F_CASTLE = 4, F_DOUBLE = 8;
  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const PIECE_CHARS = ' PNBRQK  pnbrqk';

  const mFrom = m => m & 63;
  const mTo = m => (m >> 6) & 63;
  const mPromo = m => (m >> 12) & 7;
  const mFlags = m => m >>> 16;

  const sqName = s => FILES[s & 7] + (8 - (s >> 3));
  const sqIndex = n => (8 - parseInt(n[1], 10)) * 8 + FILES.indexOf(n[0]);

  // ---------- precomputed attack tables ----------
  const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]]; // 0-3 rook, 4-7 bishop
  const KN = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  const KNIGHT = [], KING = [], RAYS = [];
  for (let s = 0; s < 64; s++) {
    const r = s >> 3, f = s & 7;
    KNIGHT[s] = []; KING[s] = []; RAYS[s] = [];
    for (const [dr, df] of KN) {
      const rr = r + dr, ff = f + df;
      if (rr >= 0 && rr < 8 && ff >= 0 && ff < 8) KNIGHT[s].push(rr * 8 + ff);
    }
    for (let d = 0; d < 8; d++) {
      const [dr, df] = DIRS[d];
      if (r + dr >= 0 && r + dr < 8 && f + df >= 0 && f + df < 8) KING[s].push((r + dr) * 8 + f + df);
      const ray = [];
      let rr = r + dr, ff = f + df;
      while (rr >= 0 && rr < 8 && ff >= 0 && ff < 8) { ray.push(rr * 8 + ff); rr += dr; ff += df; }
      RAYS[s].push(ray);
    }
  }

  // castling-rights masks: bits 1=K 2=Q 4=k 8=q
  const CMASK = new Array(64).fill(15);
  CMASK[56] = 13; CMASK[63] = 14; CMASK[60] = 12;
  CMASK[0] = 7; CMASK[7] = 11; CMASK[4] = 3;

  // ---------- zobrist hashing (two 32-bit keys) ----------
  let seed = 0x2545F491;
  const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
  const ZP = [], ZP2 = [];
  for (let p = 0; p < 15; p++) {
    ZP[p] = new Int32Array(64); ZP2[p] = new Int32Array(64);
    for (let s = 0; s < 64; s++) { ZP[p][s] = rnd(); ZP2[p][s] = rnd(); }
  }
  const ZSIDE = rnd(), ZSIDE2 = rnd();
  const ZC = [], ZC2 = [], ZEP = [], ZEP2 = [];
  for (let i = 0; i < 16; i++) { ZC[i] = rnd(); ZC2[i] = rnd(); }
  for (let i = 0; i < 8; i++) { ZEP[i] = rnd(); ZEP2[i] = rnd(); }

  // =====================================================================
  //  Position — the rules
  // =====================================================================
  class Position {
    constructor(fen) {
      this.board = new Int8Array(64);
      this.load(fen || START_FEN);
    }

    load(fen) {
      const parts = fen.trim().split(/\s+/);
      const b = this.board;
      b.fill(0);
      let s = 0;
      for (const ch of parts[0]) {
        if (ch === '/') continue;
        if (ch >= '1' && ch <= '8') { s += +ch; continue; }
        const i = PIECE_CHARS.indexOf(ch);
        if (i < 1 || s > 63) throw new Error('Bad FEN');
        b[s++] = i;
      }
      if (s !== 64) throw new Error('Bad FEN');
      this.turn = parts[1] === 'b' ? BLACK : WHITE;
      const c = parts[2] || '-';
      this.castle = (c.includes('K') ? 1 : 0) | (c.includes('Q') ? 2 : 0) | (c.includes('k') ? 4 : 0) | (c.includes('q') ? 8 : 0);
      this.ep = parts[3] && parts[3] !== '-' ? sqIndex(parts[3]) : -1;
      this.half = +(parts[4] || 0);
      this.full = +(parts[5] || 1);
      this.kingSq = [-1, -1];
      for (let i = 0; i < 64; i++) {
        if (b[i] === K) this.kingSq[0] = i;
        else if (b[i] === (8 | K)) this.kingSq[1] = i;
      }
      this.stack = [];
      this.computeHash();
      this.hist = [this.h];
      this.hist2 = [this.h2];
    }

    computeHash() {
      let h = 0, h2 = 0;
      for (let s = 0; s < 64; s++) {
        const p = this.board[s];
        if (p) { h ^= ZP[p][s]; h2 ^= ZP2[p][s]; }
      }
      if (this.turn === BLACK) { h ^= ZSIDE; h2 ^= ZSIDE2; }
      h ^= ZC[this.castle]; h2 ^= ZC2[this.castle];
      if (this.ep >= 0) { h ^= ZEP[this.ep & 7]; h2 ^= ZEP2[this.ep & 7]; }
      this.h = h; this.h2 = h2;
    }

    fen() {
      let out = '';
      for (let r = 0; r < 8; r++) {
        let empty = 0;
        for (let f = 0; f < 8; f++) {
          const p = this.board[r * 8 + f];
          if (!p) { empty++; continue; }
          if (empty) { out += empty; empty = 0; }
          out += PIECE_CHARS[p];
        }
        if (empty) out += empty;
        if (r < 7) out += '/';
      }
      let c = '';
      if (this.castle & 1) c += 'K';
      if (this.castle & 2) c += 'Q';
      if (this.castle & 4) c += 'k';
      if (this.castle & 8) c += 'q';
      return `${out} ${this.turn ? 'b' : 'w'} ${c || '-'} ${this.ep >= 0 ? sqName(this.ep) : '-'} ${this.half} ${this.full}`;
    }

    isAttacked(sq, by) {
      const b = this.board, r = sq >> 3, f = sq & 7;
      if (by === WHITE) {
        if (r < 7) {
          if (f > 0 && b[sq + 7] === P) return true;
          if (f < 7 && b[sq + 9] === P) return true;
        }
      } else if (r > 0) {
        if (f > 0 && b[sq - 9] === (8 | P)) return true;
        if (f < 7 && b[sq - 7] === (8 | P)) return true;
      }
      const bc = by << 3;
      const kn = KNIGHT[sq];
      for (let i = 0; i < kn.length; i++) if (b[kn[i]] === (bc | N)) return true;
      const kg = KING[sq];
      for (let i = 0; i < kg.length; i++) if (b[kg[i]] === (bc | K)) return true;
      const rays = RAYS[sq];
      for (let d = 0; d < 8; d++) {
        const ray = rays[d];
        for (let i = 0; i < ray.length; i++) {
          const p = b[ray[i]];
          if (p) {
            if ((p >> 3) === by) {
              const t = p & 7;
              if (t === Q || (d < 4 ? t === R : t === B)) return true;
            }
            break;
          }
        }
      }
      return false;
    }

    inCheck() { return this.isAttacked(this.kingSq[this.turn], this.turn ^ 1); }

    // pseudo-legal moves (may leave own king in check)
    genMoves(out, capsOnly) {
      const b = this.board, us = this.turn, them = us ^ 1;
      for (let s = 0; s < 64; s++) {
        const p = b[s];
        if (!p || (p >> 3) !== us) continue;
        const t = p & 7;
        if (t === P) {
          const fwd = us === WHITE ? -8 : 8;
          const r = s >> 3, f = s & 7;
          const preRank = us === WHITE ? 1 : 6;
          const startRank = us === WHITE ? 6 : 1;
          const one = s + fwd;
          if (b[one] === 0) {
            if (r === preRank) this.addPromos(out, s, one, 0, capsOnly);
            else if (!capsOnly) {
              out.push(s | (one << 6));
              if (r === startRank && b[one + fwd] === 0) out.push(s | ((one + fwd) << 6) | (F_DOUBLE << 16));
            }
          }
          for (let k = 0; k < 2; k++) {
            if (k === 0 && f === 0) continue;
            if (k === 1 && f === 7) continue;
            const to = k === 0 ? one - 1 : one + 1;
            const q = b[to];
            if (q && (q >> 3) === them) {
              if (r === preRank) this.addPromos(out, s, to, F_CAP, capsOnly);
              else out.push(s | (to << 6) | (F_CAP << 16));
            } else if (to === this.ep && !q) {
              out.push(s | (to << 6) | ((F_CAP | F_EP) << 16));
            }
          }
        } else if (t === N || t === K) {
          const tbl = t === N ? KNIGHT[s] : KING[s];
          for (let i = 0; i < tbl.length; i++) {
            const to = tbl[i], q = b[to];
            if (!q) { if (!capsOnly) out.push(s | (to << 6)); }
            else if ((q >> 3) === them) out.push(s | (to << 6) | (F_CAP << 16));
          }
          if (t === K && !capsOnly) this.genCastles(out, s);
        } else {
          const d0 = t === B ? 4 : 0, d1 = t === R ? 4 : 8;
          const rays = RAYS[s];
          for (let d = d0; d < d1; d++) {
            const ray = rays[d];
            for (let i = 0; i < ray.length; i++) {
              const to = ray[i], q = b[to];
              if (!q) { if (!capsOnly) out.push(s | (to << 6)); continue; }
              if ((q >> 3) === them) out.push(s | (to << 6) | (F_CAP << 16));
              break;
            }
          }
        }
      }
      return out;
    }

    addPromos(out, from, to, flags, queenOnly) {
      const base = from | (to << 6) | (flags << 16);
      out.push(base | (Q << 12));
      if (queenOnly) return;
      out.push(base | (N << 12), base | (R << 12), base | (B << 12));
    }

    genCastles(out, s) {
      const b = this.board;
      if (this.turn === WHITE && s === 60) {
        if ((this.castle & 1) && !b[61] && !b[62] && b[63] === R &&
            !this.isAttacked(60, BLACK) && !this.isAttacked(61, BLACK) && !this.isAttacked(62, BLACK))
          out.push(60 | (62 << 6) | (F_CASTLE << 16));
        if ((this.castle & 2) && !b[59] && !b[58] && !b[57] && b[56] === R &&
            !this.isAttacked(60, BLACK) && !this.isAttacked(59, BLACK) && !this.isAttacked(58, BLACK))
          out.push(60 | (58 << 6) | (F_CASTLE << 16));
      } else if (this.turn === BLACK && s === 4) {
        if ((this.castle & 4) && !b[5] && !b[6] && b[7] === (8 | R) &&
            !this.isAttacked(4, WHITE) && !this.isAttacked(5, WHITE) && !this.isAttacked(6, WHITE))
          out.push(4 | (6 << 6) | (F_CASTLE << 16));
        if ((this.castle & 8) && !b[3] && !b[2] && !b[1] && b[0] === (8 | R) &&
            !this.isAttacked(4, WHITE) && !this.isAttacked(3, WHITE) && !this.isAttacked(2, WHITE))
          out.push(4 | (2 << 6) | (F_CASTLE << 16));
      }
    }

    toggle(p, s) { this.h ^= ZP[p][s]; this.h2 ^= ZP2[p][s]; }

    make(m) {
      const from = m & 63, to = (m >> 6) & 63, promo = (m >> 12) & 7, fl = m >>> 16;
      const b = this.board, us = this.turn;
      const piece = b[from];
      let capSq = to;
      if (fl & F_EP) capSq = to + (us === WHITE ? 8 : -8);
      const cap = b[capSq];
      this.stack.push({ m, cap, castle: this.castle, ep: this.ep, half: this.half, h: this.h, h2: this.h2 });

      this.toggle(piece, from); b[from] = 0;
      if (cap) { this.toggle(cap, capSq); b[capSq] = 0; }
      const placed = promo ? ((us << 3) | promo) : piece;
      b[to] = placed; this.toggle(placed, to);

      if (fl & F_CASTLE) {
        let rf, rt;
        if (to === 62) { rf = 63; rt = 61; } else if (to === 58) { rf = 56; rt = 59; }
        else if (to === 6) { rf = 7; rt = 5; } else { rf = 0; rt = 3; }
        const rk = b[rf];
        b[rf] = 0; b[rt] = rk;
        this.toggle(rk, rf); this.toggle(rk, rt);
      }
      if ((piece & 7) === K) this.kingSq[us] = to;

      this.h ^= ZC[this.castle]; this.h2 ^= ZC2[this.castle];
      this.castle &= CMASK[from] & CMASK[to];
      this.h ^= ZC[this.castle]; this.h2 ^= ZC2[this.castle];

      if (this.ep >= 0) { this.h ^= ZEP[this.ep & 7]; this.h2 ^= ZEP2[this.ep & 7]; }
      this.ep = (fl & F_DOUBLE) ? (from + to) >> 1 : -1;
      if (this.ep >= 0) { this.h ^= ZEP[this.ep & 7]; this.h2 ^= ZEP2[this.ep & 7]; }

      this.half = ((piece & 7) === P || cap) ? 0 : this.half + 1;
      if (us === BLACK) this.full++;
      this.turn ^= 1;
      this.h ^= ZSIDE; this.h2 ^= ZSIDE2;
      this.hist.push(this.h); this.hist2.push(this.h2);
    }

    unmake() {
      const u = this.stack.pop();
      this.hist.pop(); this.hist2.pop();
      const m = u.m;
      const from = m & 63, to = (m >> 6) & 63, promo = (m >> 12) & 7, fl = m >>> 16;
      this.turn ^= 1;
      const us = this.turn, b = this.board;
      const piece = promo ? ((us << 3) | P) : b[to];
      b[from] = piece;
      b[to] = 0;
      if (fl & F_EP) b[to + (us === WHITE ? 8 : -8)] = u.cap;
      else b[to] = u.cap;
      if (fl & F_CASTLE) {
        let rf, rt;
        if (to === 62) { rf = 63; rt = 61; } else if (to === 58) { rf = 56; rt = 59; }
        else if (to === 6) { rf = 7; rt = 5; } else { rf = 0; rt = 3; }
        b[rf] = b[rt]; b[rt] = 0;
      }
      if ((piece & 7) === K) this.kingSq[us] = from;
      this.castle = u.castle; this.ep = u.ep; this.half = u.half;
      this.h = u.h; this.h2 = u.h2;
      if (us === BLACK) this.full--;
    }

    makeNull() {
      this.stack.push({ m: 0, cap: 0, castle: this.castle, ep: this.ep, half: this.half, h: this.h, h2: this.h2 });
      if (this.ep >= 0) { this.h ^= ZEP[this.ep & 7]; this.h2 ^= ZEP2[this.ep & 7]; }
      this.ep = -1;
      this.half = 0;
      this.turn ^= 1;
      this.h ^= ZSIDE; this.h2 ^= ZSIDE2;
      this.hist.push(this.h); this.hist2.push(this.h2);
    }

    unmakeNull() {
      const u = this.stack.pop();
      this.hist.pop(); this.hist2.pop();
      this.turn ^= 1;
      this.ep = u.ep; this.half = u.half; this.h = u.h; this.h2 = u.h2;
    }

    legalMoves() {
      const pseudo = this.genMoves([], false), legal = [], us = this.turn;
      for (let i = 0; i < pseudo.length; i++) {
        this.make(pseudo[i]);
        if (!this.isAttacked(this.kingSq[us], us ^ 1)) legal.push(pseudo[i]);
        this.unmake();
      }
      return legal;
    }

    // how many times the current position has occurred (including now)
    repetitions() {
      const h = this.h, h2 = this.h2, H = this.hist, H2 = this.hist2, L = H.length;
      let n = 0;
      for (let i = L - 1; i >= 0 && i >= L - 1 - this.half; i -= 2) if (H[i] === h && H2[i] === h2) n++;
      return n;
    }

    insufficientMaterial() {
      const b = this.board, minors = [];
      for (let s = 0; s < 64; s++) {
        const p = b[s];
        if (!p) continue;
        const t = p & 7;
        if (t === K) continue;
        if (t === N || t === B) minors.push([t, s]);
        else return false;
      }
      if (minors.length <= 1) return true;
      if (minors.every(x => x[0] === B)) {
        const col = s => ((s >> 3) + (s & 7)) & 1;
        const c0 = col(minors[0][1]);
        return minors.every(x => col(x[1]) === c0);
      }
      return false;
    }

    hasNonPawn(color) {
      const b = this.board;
      for (let s = 0; s < 64; s++) {
        const p = b[s];
        if (p && (p >> 3) === color) { const t = p & 7; if (t !== P && t !== K) return true; }
      }
      return false;
    }

    uciToMove(u) {
      const from = sqIndex(u.slice(0, 2)), to = sqIndex(u.slice(2, 4));
      const promo = u.length > 4 ? ' pnbrqk'.indexOf(u[4].toLowerCase()) : 0;
      return this.legalMoves().find(m => mFrom(m) === from && mTo(m) === to && mPromo(m) === promo) || 0;
    }

    san(m, legal) {
      legal = legal || this.legalMoves();
      const from = mFrom(m), to = mTo(m), promo = mPromo(m), fl = mFlags(m);
      const t = this.board[from] & 7;
      let s;
      if (fl & F_CASTLE) s = (to & 7) === 6 ? 'O-O' : 'O-O-O';
      else if (t === P) {
        s = (fl & F_CAP) ? FILES[from & 7] + 'x' : '';
        s += sqName(to);
        if (promo) s += '=' + ' PNBRQK'[promo];
      } else {
        s = ' PNBRQK'[t];
        const others = legal.filter(o => mTo(o) === to && mFrom(o) !== from && (this.board[mFrom(o)] & 7) === t);
        if (others.length) {
          const sameFile = others.some(o => (mFrom(o) & 7) === (from & 7));
          const sameRank = others.some(o => (mFrom(o) >> 3) === (from >> 3));
          if (!sameFile) s += FILES[from & 7];
          else if (!sameRank) s += (8 - (from >> 3));
          else s += sqName(from);
        }
        if (fl & F_CAP) s += 'x';
        s += sqName(to);
      }
      this.make(m);
      if (this.inCheck()) s += this.legalMoves().length ? '+' : '#';
      this.unmake();
      return s;
    }
  }

  const moveToUci = m => m ? sqName(mFrom(m)) + sqName(mTo(m)) + (mPromo(m) ? ' pnbrqk'[mPromo(m)] : '') : '';

  // =====================================================================
  //  Game — a Position plus move history and result detection
  // =====================================================================
  class Game {
    constructor(fen) {
      this.startFen = fen || START_FEN;
      this.pos = new Position(this.startFen);
      this.moves = [];
    }
    legalMoves() { return this.pos.legalMoves(); }
    play(m) {
      const legal = this.pos.legalMoves();
      if (!legal.includes(m)) return null;
      const fl = mFlags(m);
      const captured = (fl & F_EP) ? (((this.pos.turn ^ 1) << 3) | P) : this.pos.board[mTo(m)];
      const rec = { m, san: this.pos.san(m, legal), uci: moveToUci(m), captured, color: this.pos.turn };
      this.pos.make(m);
      rec.fen = this.pos.fen();
      this.moves.push(rec);
      return rec;
    }
    undo() {
      if (!this.moves.length) return null;
      this.pos.unmake();
      return this.moves.pop();
    }
    uciList() { return this.moves.map(r => r.uci); }
    status() {
      const pos = this.pos;
      const check = pos.inCheck();
      if (!pos.legalMoves().length) {
        if (check) return { over: true, result: pos.turn === WHITE ? '0-1' : '1-0', winner: pos.turn ^ 1, reason: 'checkmate' };
        return { over: true, result: '1/2-1/2', winner: -1, reason: 'stalemate' };
      }
      if (pos.insufficientMaterial()) return { over: true, result: '1/2-1/2', winner: -1, reason: 'insufficient material' };
      if (pos.half >= 100) return { over: true, result: '1/2-1/2', winner: -1, reason: '50-move rule' };
      if (pos.repetitions() >= 3) return { over: true, result: '1/2-1/2', winner: -1, reason: 'threefold repetition' };
      return { over: false, check };
    }
    pgn(white, black, result) {
      let s = `[Event "Casual game"]\n[White "${white}"]\n[Black "${black}"]\n[Result "${result || '*'}"]\n`;
      if (this.startFen !== START_FEN) s += `[SetUp "1"]\n[FEN "${this.startFen}"]\n`;
      s += '\n';
      const startBlack = this.startFen.split(' ')[1] === 'b';
      let n = +this.startFen.split(' ')[5] || 1;
      this.moves.forEach((r, i) => {
        const blackMove = startBlack ? i % 2 === 0 : i % 2 === 1;
        if (!blackMove) s += `${n}. `;
        else if (i === 0) s += `${n}... `;
        s += r.san + ' ';
        if (blackMove) n++;
      });
      return s + (result || '*');
    }
  }

  // =====================================================================
  //  Evaluation
  // =====================================================================
  const VAL = [0, 100, 320, 330, 500, 900, 0];
  const PHASE = [0, 0, 1, 1, 2, 4, 0];
  const PST = [null,
    [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5,
      0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
    [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30,
      -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
    [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10,
      -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
    [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
    [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5,
      0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
  ];
  const KMID = [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10,
    20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20];
  const KEND = [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30,
    -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30,
    -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50];

  const centerDist = s => { const r = s >> 3, f = s & 7; return Math.max(3 - r, r - 4) + Math.max(3 - f, f - 4); };

  function evaluate(pos) {
    const b = pos.board;
    let base = 0, kmg = 0, keg = 0, phase = 0;
    const bishops = [0, 0], mat = [0, 0];
    for (let s = 0; s < 64; s++) {
      const p = b[s];
      if (!p) continue;
      const t = p & 7, c = p >> 3;
      const idx = c === WHITE ? s : s ^ 56;
      const sign = c === WHITE ? 1 : -1;
      if (t === K) { kmg += sign * KMID[idx]; keg += sign * KEND[idx]; continue; }
      base += sign * (VAL[t] + PST[t][idx]);
      phase += PHASE[t];
      mat[c] += VAL[t];
      if (t === B) bishops[c]++;
    }
    if (phase > 24) phase = 24;
    let score = base + (((kmg * phase) + keg * (24 - phase)) / 24 | 0);
    if (bishops[0] >= 2) score += 30;
    if (bishops[1] >= 2) score -= 30;
    // mop-up: when well ahead in a thin endgame, drive the enemy king to the edge
    if (phase <= 6) {
      const diff = mat[0] - mat[1];
      if (Math.abs(diff) >= 300) {
        const strong = diff > 0 ? WHITE : BLACK;
        const wk = pos.kingSq[strong ^ 1], sk = pos.kingSq[strong];
        const kd = Math.abs((wk >> 3) - (sk >> 3)) + Math.abs((wk & 7) - (sk & 7));
        const bonus = centerDist(wk) * 10 + (14 - kd) * 4;
        score += strong === WHITE ? bonus : -bonus;
      }
    }
    return pos.turn === WHITE ? score : -score;
  }

  // =====================================================================
  //  Engine — alpha-beta search with strength levels
  // =====================================================================
  const INF = 1000000, MATE = 100000, MAX_PLY = 100;
  const TT_BITS = 19, TT_SIZE = 1 << TT_BITS, TT_MASK = TT_SIZE - 1;
  const EXACT = 0, LOWER = 1, UPPER = 2;

  // [elo, search depth, think time ms]
  const LEVELS = [
    [400, 2, 400], [600, 2, 450], [800, 3, 500], [1000, 3, 600], [1200, 4, 700], [1400, 4, 800],
    [1600, 5, 900], [1800, 6, 1100], [2000, 7, 1500], [2200, 9, 2500], [2400, 64, 4000],
  ];

  // How often a player of a given rating makes each kind of error, per move:
  // [elo, good (small slip), inaccuracy, mistake, blunder]. Loosely based on typical
  // game-review statistics for online players at each level.
  const ERRORS = [
    [400, 0.20, 0.16, 0.12, 0.12],
    [800, 0.18, 0.14, 0.09, 0.07],
    [1200, 0.15, 0.11, 0.06, 0.04],
    [1600, 0.12, 0.08, 0.04, 0.02],
    [2000, 0.08, 0.05, 0.02, 0.008],
    [2400, 0.04, 0.02, 0.005, 0.002],
  ];

  function interp(table, elo) {
    elo = Math.max(table[0][0], Math.min(table[table.length - 1][0], elo));
    let i = 0;
    while (i < table.length - 2 && elo > table[i + 1][0]) i++;
    const a = table[i], z = table[i + 1], t = (elo - a[0]) / (z[0] - a[0]);
    return a.map((v, k) => v + (z[k] - v) * t);
  }

  function levelForElo(elo) {
    const r = interp(LEVELS, elo), e = interp(ERRORS, elo);
    return { elo, depth: Math.max(1, Math.round(r[1])), time: Math.round(r[2]), good: e[1], inacc: e[2], mistake: e[3], blunder: e[4] };
  }

  // ---------- Expected Points model ----------
  // Chance (0..1) that the side with evaluation `cp` (centipawns, mate scores allowed)
  // scores the point, for a player of rating `elo`. Stronger players convert an
  // advantage more reliably, so the curve is steeper for them.
  function winSlope(elo) { return 0.0024 + (Math.max(100, Math.min(3000, elo)) - 400) * 1.35e-6; }
  function expectedPoints(cp, elo) {
    if (Math.abs(cp) > MATE - 200) return cp > 0 ? 1 : 0;
    cp = Math.max(-2500, Math.min(2500, cp));
    return 1 / (1 + Math.exp(-winSlope(elo) * cp));
  }

  // move "naturalness" used when a bot makes a human error: people blunder with
  // captures, checks and active moves far more often than with random shuffles
  function plausibility(pos, m) {
    const from = m & 63, to = (m >> 6) & 63, fl = m >>> 16, b = pos.board;
    const t = b[from] & 7;
    let w = 1;
    if (fl & F_CAP) w += 2;
    if ((m >> 12) & 7) w += 2;
    pos.make(m);
    if (pos.inCheck()) w += 1.5;
    pos.unmake();
    const r = to >> 3, f = to & 7, center = 3.5 - Math.max(Math.abs(r - 3.5), Math.abs(f - 3.5));
    w += center * 0.25;
    if (t === K && !(fl & F_CASTLE)) w *= 0.3;
    if (t === R && pos.full < 12) w *= 0.6;
    if (t === P && (f === 0 || f === 7) && pos.full < 10) w *= 0.6;
    return w;
  }

  function gauss() {
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  class Engine {
    constructor() {
      this.ttKey = new Int32Array(TT_SIZE);
      this.ttMove = new Int32Array(TT_SIZE);
      this.ttScore = new Int32Array(TT_SIZE);
      this.ttDepth = new Int8Array(TT_SIZE);
      this.ttFlag = new Int8Array(TT_SIZE);
      this.killers = new Int32Array(MAX_PLY * 2 + 4);
      this.history = new Int32Array(4096);
    }

    clearTT() { this.ttKey.fill(0); this.ttMove.fill(0); }

    // Pick a move for `pos` at the given strength (see levelForElo).
    // 1. find the best move with a normal search;
    // 2. roll the dice for this move's quality using the rating's error rates;
    // 3. if it is an error, choose a natural-looking move whose expected-points
    //    loss falls in that error band.
    think(pos, lv) {
      this.pos = pos;
      this.nodes = 0;
      this.stop = false;
      this.killers.fill(0);
      this.history.fill(0);
      const legal = pos.legalMoves();
      if (!legal.length) return 0;
      if (legal.length === 1) return legal[0];

      const start = Date.now();
      this.deadline = start + lv.time;
      let best = legal[0], bestScore = 0;
      for (let d = 1; d <= lv.depth; d++) {
        this.rootBest = 0;
        const s = this.negamax(d, -INF, INF, 0, false);
        if (this.rootBest) best = this.rootBest;
        if (this.stop) break;
        bestScore = s;
        if (Math.abs(s) > MATE - 200) break;
        if (Date.now() - start > lv.time * 0.55) break;
      }

      const roll = Math.random();
      let band = null;
      if (roll < lv.blunder) band = [0.20, 1];
      else if (roll < lv.blunder + lv.mistake) band = [0.10, 0.20];
      else if (roll < lv.blunder + lv.mistake + lv.inacc) band = [0.05, 0.10];
      else if (roll < lv.blunder + lv.mistake + lv.inacc + lv.good) band = [0.02, 0.05];
      if (!band) return best;
      // a forced mate for us is rarely missed, even by weak players, unless it's a blunder roll
      if (bestScore > MATE - 200 && band[0] < 0.2) return best;

      // score every move at a modest depth to find candidates in the error band
      this.stop = false;
      this.deadline = Date.now() + Math.max(150, lv.time);
      const depth = Math.max(1, Math.min(3, lv.depth - 1));
      const scored = [];
      for (const m of legal) {
        pos.make(m);
        const s = -this.negamax(depth - 1, -INF, INF, 1, true);
        pos.unmake();
        if (this.stop) break;
        scored.push([m, s]);
      }
      if (scored.length < 2) return best;
      const top = Math.max(...scored.map(x => x[1]), bestScore);
      const epTop = expectedPoints(top, lv.elo);
      const pick = lo => {
        const cands = scored.filter(([m, s]) => m !== best && (epTop - expectedPoints(s, lv.elo)) >= lo[0] && (epTop - expectedPoints(s, lv.elo)) < lo[1]);
        if (!cands.length) return 0;
        const ws = cands.map(([m]) => plausibility(pos, m));
        let r = Math.random() * ws.reduce((a, b) => a + b, 0);
        for (let i = 0; i < cands.length; i++) { r -= ws[i]; if (r <= 0) return cands[i][0]; }
        return cands[cands.length - 1][0];
      };
      // try the rolled band, then milder bands; fall back to the best move
      const bands = [[0.20, 1], [0.10, 0.20], [0.05, 0.10], [0.02, 0.05]];
      for (let i = bands.findIndex(b => b[0] === band[0]); i < bands.length; i++) {
        const m = pick(bands[i]);
        if (m) return m;
      }
      return best;
    }

    // evaluate a position for the eval bar / move review.
    // returns { score (side-to-move view, centipawns or +-MATE), best, depth }
    analyze(pos, timeMs, maxDepth) {
      this.pos = pos;
      this.nodes = 0;
      this.stop = false;
      this.killers.fill(0);
      this.history.fill(0);
      const legal = pos.legalMoves();
      if (!legal.length) return { score: pos.inCheck() ? -MATE : 0, best: 0, depth: 0 };
      this.deadline = Date.now() + timeMs;
      let score = 0, best = legal[0], depth = 0;
      for (let d = 1; d <= (maxDepth || 64); d++) {
        this.rootBest = 0;
        const s = this.negamax(d, -INF, INF, 0, false);
        if (this.stop) break;
        if (this.rootBest) best = this.rootBest;
        score = s; depth = d;
        if (Math.abs(s) > MATE - 200) break;
      }
      // second-best move score (used to spot "only moves"), slightly shallower
      let second = null;
      if (legal.length > 1) {
        this.stop = false;
        this.deadline = Date.now() + Math.max(120, timeMs * 0.5);
        const d2 = Math.max(1, depth - 1);
        let s2 = -INF;
        for (const m of legal) {
          if (m === best) continue;
          pos.make(m);
          const s = -this.negamax(d2 - 1, -INF, s2 > -INF ? -s2 : INF, 1, true);
          pos.unmake();
          if (this.stop) break;
          if (s > s2) s2 = s;
        }
        if (s2 > -INF) second = s2;
      }
      return { score, best, depth, second };
    }

    negamax(depth, alpha, beta, ply, allowNull) {
      if ((++this.nodes & 2047) === 0 && Date.now() > this.deadline) this.stop = true;
      if (this.stop) return 0;
      const pos = this.pos;
      if (ply > 0) {
        if (pos.half >= 100 || pos.repetitions() >= 2) return 0;
        if (ply >= MAX_PLY) return evaluate(pos);
      }
      const inCheck = pos.inCheck();
      if (inCheck) depth++;
      if (depth <= 0) return this.qsearch(alpha, beta, ply);

      // transposition table
      const idx = pos.h & TT_MASK;
      let ttm = 0;
      if (this.ttKey[idx] === pos.h2) {
        ttm = this.ttMove[idx];
        if (ply > 0 && this.ttDepth[idx] >= depth) {
          let s = this.ttScore[idx];
          if (s > MATE - 200) s -= ply; else if (s < -MATE + 200) s += ply;
          const fl = this.ttFlag[idx];
          if (fl === EXACT || (fl === LOWER && s >= beta) || (fl === UPPER && s <= alpha)) return s;
        }
      }

      // null-move pruning
      if (allowNull && !inCheck && depth >= 3 && ply > 0 && beta < MATE - 200 && pos.hasNonPawn(pos.turn)) {
        pos.makeNull();
        const s = -this.negamax(depth - 3, -beta, -beta + 1, ply + 1, false);
        pos.unmakeNull();
        if (this.stop) return 0;
        if (s >= beta) return beta;
      }

      const moves = pos.genMoves([], false);
      const scores = this.scoreMoves(moves, ttm, ply);
      const origAlpha = alpha;
      let best = -INF, bestMove = 0, legal = 0;
      const us = pos.turn;

      for (let i = 0; i < moves.length; i++) {
        // selection sort: bring best-scored move forward
        let bi = i;
        for (let j = i + 1; j < moves.length; j++) if (scores[j] > scores[bi]) bi = j;
        if (bi !== i) {
          const tm = moves[i]; moves[i] = moves[bi]; moves[bi] = tm;
          const ts = scores[i]; scores[i] = scores[bi]; scores[bi] = ts;
        }
        const m = moves[i];
        pos.make(m);
        if (pos.isAttacked(pos.kingSq[us], us ^ 1)) { pos.unmake(); continue; }
        legal++;
        const quiet = !((m >>> 16) & F_CAP) && !((m >> 12) & 7);
        let s;
        if (legal === 1) {
          s = -this.negamax(depth - 1, -beta, -alpha, ply + 1, true);
        } else {
          let red = 0;
          if (depth >= 3 && legal > 4 && quiet && !inCheck && !pos.inCheck()) red = legal > 10 ? 2 : 1;
          s = -this.negamax(depth - 1 - red, -alpha - 1, -alpha, ply + 1, true);
          if (s > alpha && (red > 0 || s < beta)) s = -this.negamax(depth - 1, -beta, -alpha, ply + 1, true);
        }
        pos.unmake();
        if (this.stop) return 0;
        if (s > best) {
          best = s; bestMove = m;
          if (ply === 0) this.rootBest = m;
        }
        if (s > alpha) {
          alpha = s;
          if (alpha >= beta) {
            if (quiet) {
              const k = ply * 2;
              if (this.killers[k] !== m) { this.killers[k + 1] = this.killers[k]; this.killers[k] = m; }
              const hi = ((m & 63) << 6) | ((m >> 6) & 63);
              this.history[hi] += depth * depth;
              if (this.history[hi] > 500000) for (let x = 0; x < 4096; x++) this.history[x] >>= 1;
            }
            break;
          }
        }
      }

      if (!legal) return inCheck ? -MATE + ply : 0;

      let st = best;
      if (st > MATE - 200) st += ply; else if (st < -MATE + 200) st -= ply;
      this.ttKey[idx] = pos.h2;
      this.ttMove[idx] = bestMove;
      this.ttScore[idx] = st;
      this.ttDepth[idx] = Math.min(depth, 127);
      this.ttFlag[idx] = best <= origAlpha ? UPPER : best >= beta ? LOWER : EXACT;
      return best;
    }

    qsearch(alpha, beta, ply) {
      if ((++this.nodes & 2047) === 0 && Date.now() > this.deadline) this.stop = true;
      if (this.stop) return 0;
      const pos = this.pos;
      const stand = evaluate(pos);
      if (stand >= beta) return stand;
      if (stand > alpha) alpha = stand;
      if (ply >= MAX_PLY) return stand;
      const moves = pos.genMoves([], true);
      const scores = this.scoreMoves(moves, 0, ply);
      const us = pos.turn;
      for (let i = 0; i < moves.length; i++) {
        let bi = i;
        for (let j = i + 1; j < moves.length; j++) if (scores[j] > scores[bi]) bi = j;
        if (bi !== i) {
          const tm = moves[i]; moves[i] = moves[bi]; moves[bi] = tm;
          const ts = scores[i]; scores[i] = scores[bi]; scores[bi] = ts;
        }
        const m = moves[i];
        pos.make(m);
        if (pos.isAttacked(pos.kingSq[us], us ^ 1)) { pos.unmake(); continue; }
        const s = -this.qsearch(-beta, -alpha, ply + 1);
        pos.unmake();
        if (this.stop) return 0;
        if (s >= beta) return s;
        if (s > alpha) alpha = s;
      }
      return alpha;
    }

    scoreMoves(moves, ttm, ply) {
      const b = this.pos.board, sc = new Int32Array(moves.length);
      const k0 = this.killers[ply * 2], k1 = this.killers[ply * 2 + 1];
      for (let i = 0; i < moves.length; i++) {
        const m = moves[i];
        if (m === ttm) { sc[i] = 10000000; continue; }
        const fl = m >>> 16, from = m & 63, to = (m >> 6) & 63, promo = (m >> 12) & 7;
        if (fl & F_CAP) {
          const victim = (fl & F_EP) ? P : (b[to] & 7);
          sc[i] = 1000000 + VAL[victim] * 10 - (b[from] & 7) + (promo ? 5000 : 0);
        } else if (promo) sc[i] = 900000 + promo;
        else if (m === k0) sc[i] = 800000;
        else if (m === k1) sc[i] = 700000;
        else sc[i] = this.history[(from << 6) | to];
      }
      return sc;
    }
  }

  // Opponent captures that win material against the side to move:
  // undefended pieces, or pieces attacked by something cheaper. Returns [[from, to], ...]
  function threats(pos) {
    if (pos.inCheck()) return [];
    const us = pos.turn, out = [], seen = new Set();
    pos.makeNull();
    const caps = pos.genMoves([], true);
    for (const m of caps) {
      if (!((m >>> 16) & F_CAP)) continue;
      const from = m & 63, to = (m >> 6) & 63;
      const victim = ((m >>> 16) & F_EP) ? P : pos.board[to] & 7;
      const attacker = pos.board[from] & 7;
      pos.make(m);
      const legal = !pos.isAttacked(pos.kingSq[us ^ 1], us);
      pos.unmake();
      if (!legal) continue;
      const defended = pos.isAttacked(to, us);
      if ((!defended || VAL[victim] > VAL[attacker]) && !seen.has(from * 64 + to)) {
        seen.add(from * 64 + to);
        out.push([from, to]);
      }
    }
    pos.unmakeNull();
    return out;
  }

  function perft(pos, depth) {
    if (depth === 0) return 1;
    const moves = pos.genMoves([], false), us = pos.turn;
    let n = 0;
    for (const m of moves) {
      pos.make(m);
      if (!pos.isAttacked(pos.kingSq[us], us ^ 1)) n += perft(pos, depth - 1);
      pos.unmake();
    }
    return n;
  }

  const api = {
    Position, Game, Engine, levelForElo, expectedPoints, moveToUci, sqName, sqIndex, perft, evaluate, threats,
    START_FEN, MATE, WHITE, BLACK, P, N, B, R, Q, K,
    F_CAP, F_EP, F_CASTLE, F_DOUBLE, mFrom, mTo, mPromo, mFlags, PIECE_VALUES: VAL,
  };
  if (scope) scope.Chess = api;
  return api;
}

if (typeof module !== 'undefined' && module.exports) module.exports = ChessCore;
