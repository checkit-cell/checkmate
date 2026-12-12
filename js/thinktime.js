/*
 * thinktime.js — "realistic thinking time" for bots.
 * Decides how long a bot should appear to think before playing, like a human of its rating would.
 * It only adds waiting time on top of the engine's own search: it never changes which move is chosen.
 *
 *   ThinkTime.plan({
 *     elo,          bot rating
 *     clock,        bot's remaining time in ms (null for an untimed game)
 *     inc,          increment in ms
 *     base,         starting time in ms (null for untimed)
 *     moveNo,       how many moves the bot has already played
 *     legal,        number of legal moves in the position
 *     inCheck, onlyMove, recapture, book   (booleans about the move it is about to play)
 *   }) -> milliseconds
 */
(function (global) {
  'use strict';
  const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

  // random factor with a long tail: most moves near the average, a few long thinks
  function wobble() {
    const u = Math.max(1e-6, Math.random()), v = Math.random();
    const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    return Math.exp(z * 0.45);
  }

  function plan(o) {
    const elo = o.elo || 1200;
    const strength = (elo - 400) / 2000; // 0 at 400, 1 at 2400
    const timed = o.clock != null && o.base;
    let t;

    if (!timed) {
      // untimed: stronger bots take a little longer, but never make you wait long
      t = lerp(1400, 4800, strength);
    } else {
      // timed: share the clock over the moves still to come, plus most of the increment
      const movesLeft = Math.max(16, 40 - o.moveNo * 0.5);
      t = o.clock / movesLeft + 0.75 * (o.inc || 0);
      // weaker players tend to move faster and use less of their clock
      t *= lerp(0.55, 1.0, strength);
      // long games: stay realistic but keep things moving
      if (o.base > 600000) t *= 0.75;
    }

    // the kind of move
    if (o.onlyMove) t = Math.min(t, 600);
    if (o.book) t *= 0.25;
    else if (o.moveNo < 4) t *= 0.4;
    else if (o.moveNo < 10) t *= 0.7;
    if (o.recapture) t *= 0.35;
    if (o.inCheck) t *= 0.75;
    if (o.legal) t *= clamp(o.legal / 30, 0.65, 1.35);
    t *= wobble();

    // limits: quick enough to stay fun, and never flag on time
    if (timed) {
      t = Math.min(t, o.clock * 0.1, lerp(4000, 18000, Math.min(1, o.base / 900000)));
      if (o.clock < 20000) t = Math.min(t, Math.max(250, o.clock / 25)); // time trouble: move fast
    } else {
      t = Math.min(t, 9000);
    }
    return Math.round(Math.max(t, o.onlyMove ? 250 : 400));
  }

  global.ThinkTime = { plan };
})(typeof window !== 'undefined' ? window : globalThis);
