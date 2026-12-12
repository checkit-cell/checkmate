/*
 * vcore.js — rules engine and bots for chess VARIANTS.
 * Completely separate from the regular chess engine (core.js): nothing here is shared with it,
 * and regular chess never loads or calls this file.
 *
 * Board: W x H squares (up to 10 x 10), index = rank * W + file, rank 0 = White's back rank.
 * Piece code (one byte): type (1-63) | color << 6 | promoted << 7
 * Pieces are described with a small movement notation (a subset of "Betza" notation):
 *   W wazir step, F diagonal step, D/A two-square jumps, N knight, K = WF, R/B/Q riders
 *   modifiers: m move only, c capture only, p hop over one piece, f/b/s/v directions,
 *   ff (forward-most), fh (forward half), i (first move only), digits limit a rider (Q2).
 * Move number: from | to << 7 | type << 14 | flags << 20, plus extra * 2^28 (duck square or gated piece)
 * The whole function is stringified into a Web Worker, so it must not use outside variables.
 */
function VariantCore() {
  'use strict';
  const WHITE = 0, BLACK = 1;
  const PROM = 128, TYPE = 63;
  const F_CAP = 1, F_EP = 2, F_CASTLE = 4, F_DOUBLE = 8, F_DROP = 16, F_NOEP = 32, F_GATE = 64, F_PROMO = 128;
  const DROP = 127;
  const MATE = 100000;
  const X28 = 268435456;

  // ------------------------------------------------------------------ piece types
  const DEFS = [null];
  const T = {};
  function def(key, betza, value, extra) {
    const id = DEFS.length;
    DEFS.push(Object.assign({ id, key, betza, value }, extra || {}));
    T[key] = id;
    return id;
  }
  def('P', null, 100, { pawn: true });
  def('N', 'N', 310);
  def('B', 'B', 325);
  def('R', 'R', 500);
  def('Q', 'Q', 900);
  def('K', 'K', 0, { king: true });
  def('DUCK', '', 0, { duck: true });
  def('ARCH', 'BN', 825);          // archbishop / cardinal / hawk / warlord / ninja
  def('CHAN', 'RN', 875);          // chancellor / marshal / elephant (S-chess) / mortar
  def('AMAZON', 'QN', 1250);
  def('CENTAUR', 'KN', 600);       // kheshig / jaguar / general (Shogun)
  def('COMMONER', 'K', 280);       // captain / advisor / mayor
  def('FERS', 'F', 150);           // monk / duchess / shatranj queen
  def('ALFIL', 'A', 120);          // shatranj bishop
  def('FA', 'FA', 260);            // elephant (Shako, Synochess)
  def('CANNON', 'mRcpR', 430);     // xiangqi-style cannon
  def('JCANNON', 'pR', 360, { janggi: true }); // janggi-style cannon (Synochess)
  def('SOLDIER', 'fsW', 140);
  def('LANCE', 'fR', 240);
  def('SKNIGHT', 'ffN', 200);      // shogi knight / wooden horse
  def('SPAWN', 'fW', 90);          // shogi pawn
  def('BERS', 'RF', 720);          // dragon / general (Spartan)
  def('DHORSE', 'BW', 620);        // fox / dragon horse
  def('SILVER', 'FfW', 270);       // yurt
  def('KNIBIS', 'mNcB', 330);      // horse archer: moves as knight, takes as bishop
  def('BISKNI', 'mBcN', 320);      // Hoppel-Poppel bishop: moves as bishop, takes as knight
  def('KNIROO', 'mNcR', 380);      // lancer
  def('EAGLE', 'mQcN', 480);       // eagle / falcon
  def('ECARD', 'mQcB', 520);       // Empire cardinal
  def('TOWER', 'mQcR', 650);       // siege tower
  def('DUKE', 'mQcK', 420);
  def('KHATUN', 'mNcK', 300);
  def('SCOUT', 'mfhNcfW', 110, { pawnlike: true });
  def('HOPLITE', 'fmFfcWimA', 100, { pawnlike: true });
  def('LIEUT', 'FAsmW', 300);
  def('SCAPT', 'WD', 300);         // Spartan captain
  def('SHAMAN', 'FvW', 240);
  def('QUETZAL', 'pQ', 560);
  def('DIVINE', 'mQ2cQ2', 0, { king: true });
  def('CPAWN', 'fsmWfceF', 100, { pawnlike: true }); // Chak pawn
  def('WARRIOR', 'FvW', 200);
  def('OFFERING', '', 50, { immobile: true });
  def('NPAWN', 'fmWfceF', 100, { pawnlike: true });  // Chennis pawn (no double step)
  def('BNW', 'BNW', 950);
  def('RNF', 'RNF', 1000);

  // ------------------------------------------------------------------ movement notation parser
  const ATOMS = {
    W: [[0, 1], [0, -1], [1, 0], [-1, 0]], F: [[1, 1], [1, -1], [-1, 1], [-1, -1]],
    D: [[0, 2], [0, -2], [2, 0], [-2, 0]], A: [[2, 2], [2, -2], [-2, 2], [-2, -2]],
    N: [[1, 2], [-1, 2], [1, -2], [-1, -2], [2, 1], [-2, 1], [2, -1], [-2, -1]],
  };
  function parseBetza(str) {
    const out = [];
    if (!str) return out;
    const re = /([a-z]*)([WFDANKRBQ])(\d*)/g;
    let mt;
    while ((mt = re.exec(str))) {
      const mods = mt[1], atom = mt[2], lim = mt[3] ? +mt[3] : 0;
      let base, ride = false;
      if (atom === 'K') base = ATOMS.W.concat(ATOMS.F);
      else if (atom === 'R') { base = ATOMS.W; ride = true; }
      else if (atom === 'B') { base = ATOMS.F; ride = true; }
      else if (atom === 'Q') { base = ATOMS.W.concat(ATOMS.F); ride = true; }
      else base = ATOMS[atom];
      const hasM = mods.includes('m'), hasC = mods.includes('c');
      const mode = hasM && !hasC ? 1 : hasC && !hasM ? 2 : 3;
      const fcount = (mods.match(/f/g) || []).length;
      const dirs = mods.replace(/[mcpie]/g, '');
      let vecs = base;
      if (dirs) {
        const maxDy = Math.max(...base.map(b => b[1]));
        vecs = base.filter(([dx, dy]) => {
          if (fcount >= 2) return dy === maxDy;
          if (dirs.includes('h') && dirs.includes('f')) return dy > 0;
          let ok = false;
          if (dirs.includes('f') && dy > 0) ok = true;
          if (dirs.includes('b') && dy < 0) ok = true;
          if (dirs.includes('s') && dy === 0) ok = true;
          if (dirs.includes('v') && dx === 0) ok = true;
          return ok;
        });
      }
      out.push({ vecs, ride, lim, mode, hop: mods.includes('p'), initial: mods.includes('i') });
    }
    return out;
  }
  DEFS.forEach(d => { if (d) { d.comps = parseBetza(d.betza); d.hop = d.comps.some(c => c.hop); } });

  // ------------------------------------------------------------------ variant rule sets
  const STD = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
  const QRBN = ['Q', 'R', 'B', 'N'];
  const CAPA = ['Q', 'CHAN', 'ARCH', 'R', 'B', 'N'];
  const VARIANTS = {
    // ---- step 1: normal pieces, normal board
    chess: { start: STD + ' w KQkq - 0 1' },
    chess960: { is960: true, insufficient: true },
    crazyhouse: { drops: true, toHand: true, can960: true, start: STD + '[] w KQkq - 0 1' },
    atomic: { atomic: true, can960: true, extinction: true },
    kingofthehill: { hill: true, can960: true },
    threecheck: { checksToWin: 3, can960: true },
    antichess: { anti: true, noCheck: true, noCastle: true, royal: [], promo: ['Q', 'R', 'B', 'N', 'K'], can960: true, start: STD + ' w - - 0 1' },
    racingkings: { race: true, noCastle: true, start: '8/8/8/8/8/8/krbnNBRK/qrbnNBRQ w - - 0 1' },
    horde: { horde: true, can960: true, doubleRanks: [[0, 1], [1]], start: 'rnbqkbnr/pppppppp/8/1PP2PP1/PPPPPPPP/PPPPPPPP/PPPPPPPP/PPPPPPPP w kq - 0 1' },
    placement: { drops: true, placement: true, start: '8/pppppppp/8/8/8/8/PPPPPPPP/8[KQRRBBNNkqrrbbnn] w - - 0 1' },
    duck: { duck: true, noCheck: true, extinction: true },

    // ---- step 2: new pieces and bigger boards
    capablanca: { W: 10, letters: { a: 'ARCH', c: 'CHAN' }, promo: CAPA, can960: true, alt: 'rnbqckabnr/pppppppppp/10/10/10/10/PPPPPPPPPP/RNBQCKABNR w KQkq - 0 1', start: 'rnabqkbcnr/pppppppppp/10/10/10/10/PPPPPPPPPP/RNABQKBCNR w KQkq - 0 1' },
    capahouse: { W: 10, letters: { a: 'ARCH', c: 'CHAN' }, promo: CAPA, drops: true, toHand: true, can960: true, start: 'rnabqkbcnr/pppppppppp/10/10/10/10/PPPPPPPPPP/RNABQKBCNR[] w KQkq - 0 1' },
    seirawan: { letters: { h: 'ARCH', e: 'CHAN' }, promo: CAPA, gating: ['ARCH', 'CHAN'], can960: true, start: STD + '[HEhe] w KQBCDFGkqbcdfg - 0 1' },
    shouse: { letters: { h: 'ARCH', e: 'CHAN' }, promo: CAPA, gating: ['ARCH', 'CHAN'], drops: true, toHand: true, start: STD + '[HEhe] w KQBCDFGkqbcdfg - 0 1' },
    dragon: { letters: { d: 'ARCH' }, art: { ARCH: 'dragon' }, promo: ['ARCH', 'Q', 'R', 'B', 'N'], drops: true, dropRanks: [0], start: STD + '[Dd] w KQkq - 0 1' },
    grand: { W: 10, H: 10, letters: { a: 'ARCH', c: 'CHAN' }, promo: CAPA, promoRanks: [7, 8, 9], limits: { Q: 1, CHAN: 1, ARCH: 1, R: 2, B: 2, N: 2 }, doubleRanks: [[2], [2]], noCastle: true, start: 'r8r/1nbqkcabn1/pppppppppp/10/10/10/10/PPPPPPPPPP/1NBQKCABN1/R8R w - - 0 1' },
    grandhouse: { W: 10, H: 10, letters: { a: 'ARCH', c: 'CHAN' }, promo: CAPA, promoRanks: [7, 8, 9], limits: { Q: 1, CHAN: 1, ARCH: 1, R: 2, B: 2, N: 2 }, doubleRanks: [[2], [2]], noCastle: true, drops: true, toHand: true, start: 'r8r/1nbqkcabn1/pppppppppp/10/10/10/10/PPPPPPPPPP/1NBQKCABN1/R8R[] w - - 0 1' },
    shako: { W: 10, H: 10, letters: { e: 'FA', c: 'CANNON' }, promo: ['Q', 'R', 'B', 'N', 'CANNON', 'FA'], doubleRanks: [[2], [2]], castle: { rank: 1, kingTo: [7, 3], rookTo: [6, 4] }, start: 'c8c/ernbqkbnre/pppppppppp/10/10/10/10/PPPPPPPPPP/ERNBQKBNRE/C8C w KQkq - 0 1' },
    shogun: { letters: { c: 'COMMONER', g: 'CENTAUR', a: 'ARCH', m: 'CHAN', f: 'FERS' }, art: { COMMONER: 'captain', CENTAUR: 'general', CHAN: 'mortar', FERS: 'duchess' }, promo: [], pmap: { P: 'COMMONER', N: 'CENTAUR', B: 'ARCH', R: 'CHAN', FERS: 'Q' }, zone: [5, 6, 7], limits: { CENTAUR: 1, ARCH: 1, CHAN: 1, Q: 1 }, drops: true, toHand: true, dropRanks: [0, 1, 2, 3, 4], firstRankPawns: true, doubleRanks: [[0, 1], [0, 1]], start: 'rnb+fkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB+FKBNR[] w KQkq - 0 1' },
    hoppelpoppel: { letters: { n: 'KNIBIS', b: 'BISKNI' }, art: { KNIBIS: 'N', BISKNI: 'B' }, promo: ['Q', 'R', 'BISKNI', 'KNIBIS'] },
    mansindam: { W: 9, H: 9, letters: { p: 'SPAWN', c: 'ARCH', m: 'CHAN', a: 'AMAZON', g: 'COMMONER', e: 'CENTAUR', h: 'DHORSE', t: 'BERS', i: 'BNW', s: 'RNF' }, art: { SPAWN: 'P' }, promo: [], pmap: { SPAWN: 'COMMONER', N: 'CENTAUR', B: 'DHORSE', R: 'BERS', ARCH: 'BNW', CHAN: 'RNF' }, zone: [6, 7, 8], pmandatory: true, drops: true, toHand: true, noDoubled: 'SPAWN', noCastle: true, campmate: true, stalemate: 'loss', nMove: 0, repetition: 'loss', start: 'rnbakqcnm/9/ppppppppp/9/9/9/PPPPPPPPP/9/MNCQKABNR[] w - - 0 1' },
    shatranj: { letters: { b: 'ALFIL', q: 'FERS' }, promo: ['FERS'], noCastle: true, doubleRanks: [[], []], stalemate: 'loss', bareKing: true, nMove: 140, start: 'rnbkqbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBKQBNR w - - 0 1' },
    // ---- army variants
    orda: { letters: { h: 'CENTAUR', a: 'KNIBIS', l: 'KNIROO', y: 'SILVER' }, promo: ['Q', 'CENTAUR'], campmate: true, start: 'lhaykahl/8/pppppppp/8/8/8/PPPPPPPP/RNBQKBNR w KQ - 0 1' },
    khans: { letters: { h: 'CENTAUR', a: 'KNIBIS', l: 'KNIROO', t: 'KHATUN', s: 'SCOUT' }, promo: QRBN, promoBlack: ['KHATUN'], pawnsBlack: ['SCOUT'], campmate: true, stalemate: 'loss', start: 'lhatkahl/ssssssss/8/8/8/8/PPPPPPPP/RNBQKBNR w KQ - 0 1' },
    synochess: { letters: { e: 'FA', a: 'COMMONER', c: 'JCANNON', s: 'SOLDIER' }, art: { COMMONER: 'advisor', R: 'chariot' }, promo: QRBN, drops: true, dropRanksBlack: [3], campmate: true, flying: true, stalemate: 'loss', start: 'rneakenr/8/1c4c1/1ss2ss1/8/8/PPPPPPPP/RNBQKBNR[ss] w KQ - 0 1' },
    shinobiplus: { letters: { c: 'COMMONER', d: 'BERS', f: 'DHORSE', j: 'ARCH', m: 'FERS', h: 'SKNIGHT', l: 'LANCE' }, art: { COMMONER: 'captain', ARCH: 'ninja', FERS: 'monk' }, promo: [], pmap: { P: 'COMMONER', FERS: 'B', SKNIGHT: 'N', LANCE: 'R' }, zone: [6, 7], zoneBlack: [5, 6, 7], pmandatory: true, drops: true, dropRanks: [0, 1, 2, 3], campmate: true, stalemate: 'loss', start: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/4K3[JDFCLHM] w kq - 0 1' },
    empire: { letters: { e: 'EAGLE', c: 'ECARD', t: 'TOWER', d: 'DUKE', s: 'SOLDIER' }, promo: ['Q'], campmate: true, flying: true, stalemate: 'loss', repetition: 'loss', start: 'rnbqkbnr/pppppppp/8/8/8/PPPSSPPP/8/TECDKCET w kq - 0 1' },
    ordamirror: { letters: { h: 'CENTAUR', a: 'KNIBIS', l: 'KNIROO', f: 'EAGLE' }, art: { EAGLE: 'falcon' }, promo: ['KNIROO', 'CENTAUR', 'KNIBIS', 'EAGLE'], campmate: true, start: 'lhafkahl/8/pppppppp/8/8/PPPPPPPP/8/LHAFKAHL w - - 0 1' },
    spartan: { letters: { l: 'LIEUT', g: 'BERS', c: 'SCAPT', w: 'ARCH', h: 'HOPLITE' }, art: { BERS: 'general', ARCH: 'warlord' }, promo: QRBN, promoBlack: ['K', 'BERS', 'ARCH', 'LIEUT', 'SCAPT'], pawnsBlack: ['HOPLITE'], limitsBlack: { K: 2 }, extinction: true, start: 'lgkcckwl/hhhhhhhh/8/8/8/8/PPPPPPPP/RNBQKBNR w KQ - 0 1' },
    chak: { W: 9, H: 9, letters: { v: 'N', j: 'CENTAUR', o: 'OFFERING', s: 'SHAMAN', q: 'QUETZAL', d: 'DIVINE', p: 'CPAWN', w: 'WARRIOR' }, art: { R: 'serpent', N: 'vulture', CENTAUR: 'jaguar', CPAWN: 'P' }, royal: ['K', 'DIVINE'], promo: [], pmap: { CPAWN: 'WARRIOR', K: 'DIVINE' }, zone: [4, 5, 6, 7, 8], pmandatory: true, region: { WARRIOR: [4, 5, 6, 7, 8], DIVINE: [4, 5, 6, 7, 8] }, altar: ['e8', 'e2'], extinction: true, noCastle: true, stalemate: 'loss', start: 'rvsqkjsvr/4o4/p1p1p1p1p/9/9/9/P1P1P1P1P/4O4/RVSJKQSVR w - - 0 1' },
    chennis: { W: 7, H: 7, letters: { p: 'NPAWN', c: 'CANNON', m: 'COMMONER', f: 'FERS', s: 'SOLDIER' }, art: { NPAWN: 'P', COMMONER: 'mayor' }, flip: { NPAWN: 'R', FERS: 'CANNON', SOLDIER: 'B', COMMONER: 'N' }, promo: [], drops: true, toHand: true, dropPromoted: true, noCastle: true, stalemate: 'loss', kingZone: [['b1', 'f4'], ['b4', 'f7']], start: '1fkm3/1p1s3/7/7/7/3S1P1/3MKF1[] w - - 0 1' },
  };
  const DEFAULT_LETTERS = { p: 'P', n: 'N', b: 'B', r: 'R', q: 'Q', k: 'K' };
  Object.keys(VARIANTS).forEach(id => {
    const v = VARIANTS[id];
    v.id = id;
    v.W = v.W || 8; v.H = v.H || 8;
    const L = Object.assign({}, DEFAULT_LETTERS, v.letters || {});
    v.charToType = {}; v.typeToChar = {};
    Object.keys(L).forEach(ch => { v.charToType[ch] = T[L[ch]]; v.typeToChar[T[L[ch]]] = ch; });
    v.royalTypes = (v.royal || ['K']).map(k => T[k]);
    const ids = a => (a || []).map(k => T[k]);
    v.promoTypes = [ids(v.promo || QRBN), ids(v.promoBlack || v.promo || QRBN)];
    v.pawnTypes = [ids(v.pawns || ['P']), ids(v.pawnsBlack || v.pawns || ['P'])];
    const lim = o => { const r = {}; Object.keys(o || {}).forEach(k => { r[T[k]] = o[k]; }); return r; };
    v.limitsBy = [lim(v.limits), lim(v.limitsBlack || v.limits)];
    v.pmapIds = null; v.flipIds = null; v.demote = null;
    if (v.pmap) { v.pmapIds = {}; v.demote = {}; Object.keys(v.pmap).forEach(k => { v.pmapIds[T[k]] = T[v.pmap[k]]; v.demote[T[v.pmap[k]]] = T[k]; }); }
    if (v.flip) { v.flipIds = {}; v.demote = {}; Object.keys(v.flip).forEach(k => { v.flipIds[T[k]] = T[v.flip[k]]; v.flipIds[T[v.flip[k]]] = T[k]; v.demote[T[v.flip[k]]] = T[k]; }); }
    v.gateIds = v.gating ? v.gating.map(k => T[k]) : null;
    v.regionIds = {};
    Object.keys(v.region || {}).forEach(k => { v.regionIds[T[k]] = v.region[k]; });
    v.doubleRanks = v.doubleRanks || [[1], [1]];
    v.dropRanksBy = [v.dropRanks || null, v.dropRanksBlack || v.dropRanks || null];
    if (v.dropRanksBlack && !v.dropRanks) v.dropRanksBy[0] = [];
    v.promoRanks = v.promoRanks || [v.H - 1];
    v.zoneBy = v.zone ? [v.zone, v.zoneBlack || v.zone] : null;
    v.nMove = v.nMove === undefined ? 100 : v.nMove;
    v.drawRepetition = v.repetition !== 'loss';
    v.artOf = {};
    Object.keys(v.art || {}).forEach(k => { v.artOf[T[k]] = v.art[k]; });
  });

  // ------------------------------------------------------------------ geometry and compiled moves (cached)
  const GEO = {};
  function geom(W, H) {
    const key = W + 'x' + H;
    if (GEO[key]) return GEO[key];
    const n = W * H, king = [];
    for (let s = 0; s < n; s++) {
      const f = s % W, r = (s / W) | 0, k = [];
      for (const [a, b] of ATOMS.W.concat(ATOMS.F)) if (f + a >= 0 && f + a < W && r + b >= 0 && r + b < H) k.push((r + b) * W + f + a);
      king.push(k);
    }
    return (GEO[key] = { W, H, n, king, moves: {} });
  }
  function compiled(g, type, color) {
    const key = type * 2 + color;
    if (g.moves[key]) return g.moves[key];
    const d = DEFS[type], W = g.W, H = g.H, out = [];
    for (let s = 0; s < g.n; s++) {
      const f = s % W, r = (s / W) | 0, leaps = [], rays = [];
      for (const c of d.comps) {
        for (const [dx, dy0] of c.vecs) {
          const dy = color === WHITE ? dy0 : -dy0;
          if (c.ride) {
            const sq = [];
            let x = f + dx, y = r + dy;
            while (x >= 0 && x < W && y >= 0 && y < H && (!c.lim || sq.length < c.lim)) { sq.push(y * W + x); x += dx; y += dy; }
            if (sq.length) rays.push({ sq, mode: c.mode, hop: c.hop, initial: c.initial });
          } else {
            const x = f + dx, y = r + dy;
            if (x >= 0 && x < W && y >= 0 && y < H) leaps.push({ to: y * W + x, mode: c.mode, initial: c.initial });
          }
        }
      }
      out.push({ leaps, rays });
    }
    return (g.moves[key] = out);
  }

  // ------------------------------------------------------------------ hashing (seeded, deterministic)
  let seed = 0x2545F491;
  const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed >>> 0; };
  const MAXSQ = 128;
  const ZP = []; for (let i = 0; i < 256 * MAXSQ; i++) ZP.push(rnd());
  const ZSIDE = rnd();
  const ZEP = []; for (let i = 0; i < MAXSQ; i++) ZEP.push(rnd());
  const ZCASTLE = []; for (let i = 0; i < 4 * (MAXSQ + 1); i++) ZCASTLE.push(rnd());
  const ZHAND = []; for (let i = 0; i < 2 * 64 * 24; i++) ZHAND.push(rnd());
  const ZCHECK = []; for (let i = 0; i < 2 * 8; i++) ZCHECK.push(rnd());
  const ZGATE = []; for (let i = 0; i < 2 * MAXSQ; i++) ZGATE.push(rnd());

  const mk = (from, to, type, flags, extra) => (from | (to << 7) | ((type || 0) << 14) | ((flags || 0) << 20)) + (extra ? extra * X28 : 0);
  const lo = m => m % X28;
  const mFrom = m => lo(m) & 127;
  const mTo = m => (lo(m) >> 7) & 127;
  const mType = m => (lo(m) >> 14) & 63;
  const mFlags = m => (lo(m) >> 20) & 255;
  const mExtra = m => Math.floor(m / X28);
  const baseMove = m => lo(m);
  const mPromo = m => ((mFlags(m) & (F_PROMO | F_DROP)) && !(mFlags(m) & F_CASTLE) ? mType(m) : 0);
  const pType = p => p & TYPE;
  const pColor = p => (p >> 6) & 1;
  const piece = (t, c, promoted) => t | (c << 6) | (promoted ? PROM : 0);
  // the duck is only used in Duck Chess, where nothing is gated, so it shares the "extra" field
  const mDuck = m => mExtra(m) - 1;
  const withDuck = (m, d) => lo(m) + (d + 1) * X28;

  // ------------------------------------------------------------------ 960 start positions
  function pawnsProtected(row) {
    const W = row.length;
    for (let f = 0; f < W; f++) {
      let ok = false;
      for (let g = 0; g < W && !ok; g++) {
        const p = row[g], d = Math.abs(f - g);
        if ((p === 'q' || p === 'r' || p === 'c' || p === 'k') && d === 0) ok = true;
        if ((p === 'q' || p === 'b' || p === 'a' || p === 'k') && d === 1) ok = true;
        if ((p === 'n' || p === 'a' || p === 'c') && d === 2) ok = true;
      }
      if (!ok) return false;
    }
    return true;
  }
  function random960(rand, W) {
    rand = rand || Math.random;
    W = W || 8;
    for (let tries = 0; tries < 500; tries++) {
      const row = new Array(W).fill('');
      const free = () => row.map((x, i) => (x ? -1 : i)).filter(i => i >= 0);
      const pick = list => list[Math.floor(rand() * list.length)];
      const evens = [], odds = [];
      for (let i = 0; i < W; i++) (i % 2 ? odds : evens).push(i);
      row[pick(evens)] = 'b'; row[pick(odds)] = 'b';
      row[pick(free())] = 'q';
      if (W === 10) { row[pick(free())] = 'a'; row[pick(free())] = 'c'; }
      row[pick(free())] = 'n'; row[pick(free())] = 'n';
      const rest = free();
      row[rest[0]] = 'r'; row[rest[1]] = 'k'; row[rest[2]] = 'r';
      if (W !== 10 || pawnsProtected(row)) return row.join('');
    }
    return W === 10 ? 'rnabqkbcnr' : 'rnbqkbnr';
  }

  function startFen(id, opts) {
    const v = VARIANTS[id];
    opts = opts || {};
    if (opts.alt && v.alt) return v.alt;
    const use960 = v.is960 || (opts.c960 && v.can960);
    if (!use960) return v.start || VARIANTS.chess.start;
    const W = v.W;
    const back = opts.backRank || random960(opts.rand, W);
    const files = 'ABCDEFGHIJ';
    const rooks = [back.indexOf('r'), back.lastIndexOf('r')];
    let wc = files[rooks[1]] + files[rooks[0]];
    if (id === 'antichess') wc = '';
    if (id === 'seirawan') {
      const ki = back.indexOf('k');
      wc = files[rooks[1]] + files[rooks[0]] + [...back].map((p, i) => (p === 'r' || i === ki ? '' : files[i])).join('');
    }
    const bc = wc.toLowerCase();
    const pocket = id === 'seirawan' ? '[HEhe]' : v.drops && !v.placement ? '[]' : '';
    if (id === 'horde') return `${back}/pppppppp/8/1PP2PP1/PPPPPPPP/PPPPPPPP/PPPPPPPP/PPPPPPPP w ${bc || '-'} - 0 1`;
    const pawns = 'p'.repeat(W), empty = String(W);
    const ranks = [back, pawns, empty, empty, empty, empty, pawns.toUpperCase(), back.toUpperCase()];
    return `${ranks.join('/')}${pocket} w ${(wc + bc) || '-'} - 0 1`;
  }

  // ------------------------------------------------------------------ position
  class Position {
    constructor(id, fen) {
      this.id = id;
      this.v = VARIANTS[id];
      this.W = this.v.W; this.H = this.v.H;
      this.g = geom(this.W, this.H);
      this.n = this.g.n;
      this.stack = [];
      this.hist = [];
      this.load(fen || startFen(id));
    }

    // ---------- FEN
    letterOf(p) {
      const t = pType(p), ch = this.v.typeToChar[t] || (t === T.DUCK ? '*' : '?');
      return pColor(p) === WHITE ? ch.toUpperCase() : ch;
    }
    load(fen) {
      const v = this.v;
      const parts = fen.trim().split(/\s+/);
      let boardPart = parts[0], handPart = null;
      const br = boardPart.indexOf('[');
      if (br >= 0) { handPart = boardPart.slice(br + 1, boardPart.indexOf(']')); boardPart = boardPart.slice(0, br); }
      const rows = boardPart.split('/');
      this.board = new Uint8Array(this.n);
      this.duck = -1;
      for (let i = 0; i < this.H; i++) {
        const r = this.H - 1 - i;
        let f = 0, promoNext = false;
        const s = rows[i] || '';
        for (let k = 0; k < s.length; k++) {
          const ch = s[k];
          if (/\d/.test(ch)) { let num = ch; while (/\d/.test(s[k + 1])) num += s[++k]; f += +num; continue; }
          if (ch === '~') { this.board[r * this.W + f - 1] |= PROM; continue; }
          if (ch === '+') { promoNext = true; continue; }
          if (ch === '*') { this.board[r * this.W + f] = T.DUCK; this.duck = r * this.W + f; f++; continue; }
          let t = v.charToType[ch.toLowerCase()];
          if (t) {
            let prom = false;
            if (promoNext) { const pt = (v.pmapIds && v.pmapIds[t]) || (v.flipIds && v.flipIds[t]); if (pt) { t = pt; prom = true; } }
            this.board[r * this.W + f] = piece(t, ch === ch.toLowerCase() ? BLACK : WHITE, prom);
          }
          promoNext = false;
          f++;
        }
      }
      this.hand = [new Int8Array(64), new Int8Array(64)];
      this.handOrder = this.handOrder || [];
      if (handPart) for (const ch of handPart) { let t = v.charToType[ch.toLowerCase()]; if (t && v.flipIds && v.demote[t]) t = v.demote[t]; if (t) { this.hand[ch === ch.toLowerCase() ? 1 : 0][t]++; if (!this.handOrder.includes(t)) this.handOrder.push(t); } }
      this.turn = parts[1] === 'b' ? BLACK : WHITE;
      this.castle = new Int16Array([-1, -1, -1, -1]);
      this.gates = [new Uint8Array(this.n), new Uint8Array(this.n)];
      const cs = parts[2] || '-';
      if (cs !== '-') for (const ch of cs) this.addRight(ch);
      this.ep = parts[3] && parts[3] !== '-' && /^[a-j]\d+$/.test(parts[3]) ? this.sqIndex(parts[3]) : -1;
      this.half = +(parts[4] || 0) || 0; this.full = +(parts[5] || 1) || 1;
      const ck = parts.find(p => /^\+\d\+\d$/.test(p));
      this.checks = ck ? [+ck[1], +ck[3]] : [0, 0];
      this.stack = [];
      this.rehash();
      this.hist = [this.h1];
    }
    castleRank(c) { const rr = (this.v.castle && this.v.castle.rank) || 0; return c === WHITE ? rr : this.H - 1 - rr; }
    addRight(ch) {
      const c = ch === ch.toUpperCase() ? WHITE : BLACK;
      const up = ch.toUpperCase();
      const rank = this.castleRank(c), W = this.W;
      const ks = this.findKing(c);
      const gating = !!this.v.gateIds;
      const isRook = f => (this.board[rank * W + f] & ~PROM) === piece(T.R, c);
      if (gating && up !== 'K' && up !== 'Q') {
        // S-chess: a file letter marks a back-rank piece that may still gate (a rook letter also means castling)
        const f = up.charCodeAt(0) - 65;
        if (f < 0 || f >= W) return;
        this.gates[c][rank * W + f] = 1;
        if (!isRook(f) || ks < 0) return;
      }
      if (this.v.noCastle || ks < 0 || ((ks / W) | 0) !== rank) return;
      const kf = ks % W;
      let f = -1;
      if (up === 'K') { for (let x = W - 1; x > kf; x--) if (isRook(x)) { f = x; break; } }
      else if (up === 'Q') { for (let x = 0; x < kf; x++) if (isRook(x)) { f = x; break; } }
      else { f = up.charCodeAt(0) - 65; if (f < 0 || f >= W || !isRook(f)) f = -1; }
      if (f < 0) return;
      this.castle[c * 2 + (f > kf ? 0 : 1)] = rank * W + f;
      if (gating) { this.gates[c][rank * W + f] = 1; this.gates[c][ks] = 1; }
    }
    fen() {
      const v = this.v, rows = [];
      for (let r = this.H - 1; r >= 0; r--) {
        let s = '', e = 0;
        for (let f = 0; f < this.W; f++) {
          const p = this.board[r * this.W + f];
          if (!p) { e++; continue; }
          if (e) { s += e; e = 0; }
          if (pType(p) === T.DUCK) { s += '*'; continue; }
          if ((p & PROM) && v.demote && v.demote[pType(p)]) s += '+' + this.letterOf(piece(v.demote[pType(p)], pColor(p)));
          else { s += this.letterOf(p); if (p & PROM) s += '~'; }
        }
        if (e) s += e;
        rows.push(s);
      }
      let out = rows.join('/');
      if (v.drops || v.gateIds) {
        let hs = '';
        const order = this.handOrder || [];
        for (const c of [WHITE, BLACK]) {
          const ts = [];
          for (let t = 1; t < 64; t++) if (this.hand[c][t]) ts.push(t);
          ts.sort((x, y) => (order.indexOf(x) < 0 ? 99 : order.indexOf(x)) - (order.indexOf(y) < 0 ? 99 : order.indexOf(y)) || DEFS[y].value - DEFS[x].value);
          for (const t of ts) hs += this.letterOf(piece(t, c)).repeat(this.hand[c][t]);
        }
        out += `[${hs}]`;
      }
      let cs = '';
      const files = 'ABCDEFGHIJ';
      [WHITE, BLACK].forEach(c => {
        let part = '';
        const std = !(v.is960 || this.c960Like());
        [0, 1].forEach(side => {
          const sq = this.castle[c * 2 + side];
          if (sq < 0) return;
          part += std ? (side === 0 ? 'K' : 'Q') : files[sq % this.W];
        });
        if (v.gateIds) {
          const rank = this.castleRank(c), ks = this.findKing(c);
          const kingCovered = this.castle[c * 2] >= 0 || this.castle[c * 2 + 1] >= 0;
          for (let f = 0; f < this.W; f++) {
            const sq = rank * this.W + f;
            if (!this.gates[c][sq] || this.castle.includes(sq) || (sq === ks && kingCovered)) continue;
            part += files[f];
          }
        }
        cs += c ? part.toLowerCase() : part;
      });
      out += ` ${this.turn ? 'b' : 'w'} ${cs || '-'} ${this.ep >= 0 ? this.sqName(this.ep) : '-'} ${this.half} ${this.full}`;
      if (v.checksToWin) out += ` +${this.checks[0]}+${this.checks[1]}`;
      return out;
    }
    c960Like() {
      for (let i = 0; i < 4; i++) { const sq = this.castle[i]; if (sq >= 0 && sq % this.W !== (i % 2 === 0 ? this.W - 1 : 0) && !(this.v.castle && this.v.castle.rank)) return true; }
      return false;
    }
    sqName(s) { return 'abcdefghij'[s % this.W] + (((s / this.W) | 0) + 1); }
    sqIndex(n) { return (+n.slice(1) - 1) * this.W + (n.charCodeAt(0) - 97); }

    rehash() {
      let h = 0;
      for (let s = 0; s < this.n; s++) if (this.board[s]) h ^= ZP[this.board[s] * MAXSQ + s];
      if (this.turn) h ^= ZSIDE;
      if (this.ep >= 0) h ^= ZEP[this.ep];
      for (let i = 0; i < 4; i++) h ^= ZCASTLE[i * (MAXSQ + 1) + this.castle[i] + 1];
      for (let c = 0; c < 2; c++) for (let t = 1; t < 64; t++) if (this.hand[c][t]) h ^= ZHAND[(c * 64 + t) * 24 + Math.min(23, this.hand[c][t])];
      for (let c = 0; c < 2; c++) h ^= ZCHECK[c * 8 + Math.min(7, this.checks[c])];
      for (let c = 0; c < 2; c++) for (let s = 0; s < this.n; s++) if (this.gates[c][s]) h ^= ZGATE[c * MAXSQ + s];
      this.h1 = h >>> 0;
    }

    // ---------- logged mutations (undo replays the log backwards)
    setSq(s, p, log) {
      const old = this.board[s];
      if (old === p) return;
      log.push(0, s, old);
      if (old) this.h1 ^= ZP[old * MAXSQ + s];
      if (p) this.h1 ^= ZP[p * MAXSQ + s];
      this.board[s] = p;
      this.h1 >>>= 0;
    }
    setHand(c, t, n, log) {
      const old = this.hand[c][t];
      log.push(1, c * 64 + t, old);
      if (old) this.h1 ^= ZHAND[(c * 64 + t) * 24 + Math.min(23, old)];
      if (n) this.h1 ^= ZHAND[(c * 64 + t) * 24 + Math.min(23, n)];
      this.h1 >>>= 0;
      this.hand[c][t] = n;
    }
    setCastle(i, sq, log) {
      const old = this.castle[i];
      if (old === sq) return;
      log.push(2, i, old);
      this.h1 = (this.h1 ^ ZCASTLE[i * (MAXSQ + 1) + old + 1] ^ ZCASTLE[i * (MAXSQ + 1) + sq + 1]) >>> 0;
      this.castle[i] = sq;
    }
    setChecks(c, n, log) {
      const old = this.checks[c];
      log.push(3, c, old);
      this.h1 = (this.h1 ^ ZCHECK[c * 8 + Math.min(7, old)] ^ ZCHECK[c * 8 + Math.min(7, n)]) >>> 0;
      this.checks[c] = n;
    }
    clearGate(c, s, log) {
      if (!this.gates[c][s]) return;
      log.push(4, c * MAXSQ + s, 1);
      this.gates[c][s] = 0;
      this.h1 = (this.h1 ^ ZGATE[c * MAXSQ + s]) >>> 0;
    }

    // ---------- queries
    isRoyal(t) { return this.v.royalTypes.includes(t); }
    royals(c) {
      const out = [];
      for (let s = 0; s < this.n; s++) { const p = this.board[s]; if (p && pColor(p) === c && pType(p) !== T.DUCK && this.isRoyal(pType(p))) out.push(s); }
      return out;
    }
    findKing(c) {
      for (let s = 0; s < this.n; s++) { const p = this.board[s]; if (p && pType(p) !== T.DUCK && pColor(p) === c && DEFS[pType(p)].king) return s; }
      return -1;
    }
    hasPieces(c) {
      for (let s = 0; s < this.n; s++) { const p = this.board[s]; if (p && pType(p) !== T.DUCK && pColor(p) === c) return true; }
      return false;
    }
    count(c) {
      let k = 0;
      for (let s = 0; s < this.n; s++) { const p = this.board[s]; if (p && pType(p) !== T.DUCK && pColor(p) === c) k++; }
      return k;
    }
    countType(c, t) {
      let k = 0;
      for (let s = 0; s < this.n; s++) { const p = this.board[s]; if (p && pType(p) === t && pColor(p) === c) k++; }
      return k;
    }
    rankOf(s) { return (s / this.W) | 0; }
    fileOf(s) { return s % this.W; }
    relRank(s, c) { const r = this.rankOf(s); return c === WHITE ? r : this.H - 1 - r; }
    isEnemy(q, c) { return q && pType(q) !== T.DUCK && pColor(q) !== c; }

    // can the piece on s capture on t? (attack test, ignores pins)
    canCapture(s, t, kingsAttack) {
      const p = this.board[s], c = pColor(p), ty = pType(p), d = DEFS[ty];
      if (d.duck || d.immobile) return false;
      if (d.pawn) {
        const fwd = c === WHITE ? 1 : -1;
        return this.rankOf(t) - this.rankOf(s) === fwd && Math.abs(this.fileOf(t) - this.fileOf(s)) === 1;
      }
      if (d.king && kingsAttack === false) return false;
      const cm = compiled(this.g, ty, c)[s];
      for (const l of cm.leaps) {
        if (l.to !== t || !(l.mode & 2)) continue;
        if (l.initial && this.relRank(s, c) !== 1) continue;
        return true;
      }
      for (const ray of cm.rays) {
        if (!(ray.mode & 2)) continue;
        const idx = ray.sq.indexOf(t);
        if (idx < 0) continue;
        let screens = 0, ok = true;
        for (let i = 0; i < idx; i++) {
          const q = this.board[ray.sq[i]];
          if (!q) continue;
          if (!ray.hop) { ok = false; break; }
          screens++;
          if (d.janggi && pType(q) === T.JCANNON) { ok = false; break; }
        }
        if (!ok) continue;
        if (ray.hop && screens !== 1) continue;
        if (d.janggi && pType(this.board[t]) === T.JCANNON) continue;
        return true;
      }
      return false;
    }

    attacked(s, c, kingsAttack) {
      for (let q = 0; q < this.n; q++) {
        const p = this.board[q];
        if (!p || pColor(p) !== c || pType(p) === T.DUCK) continue;
        if (this.canCapture(q, s, kingsAttack)) return true;
      }
      return false;
    }

    kingsTouch() {
      const a = this.findKing(WHITE), b = this.findKing(BLACK);
      if (a < 0 || b < 0) return false;
      return this.g.king[a].includes(b);
    }
    kingsFace() {
      const a = this.findKing(WHITE), b = this.findKing(BLACK);
      if (a < 0 || b < 0) return false;
      const fa = this.fileOf(a), fb = this.fileOf(b), ra = this.rankOf(a), rb = this.rankOf(b);
      if (fa !== fb && ra !== rb) return false;
      const step = fa === fb ? this.W * Math.sign(b - a) : Math.sign(b - a);
      for (let s = a + step; s !== b; s += step) if (this.board[s]) return false;
      return true;
    }

    // check, by the rules of this variant (with two kings: both must be attacked)
    inCheck(c) {
      if (c === undefined) c = this.turn;
      const v = this.v;
      if (v.noCheck) return false;
      const rs = this.royals(c);
      if (!rs.length) return false;
      if (v.atomic) {
        if (this.kingsTouch()) return false;
        return this.attacked(rs[0], c ^ 1, false);
      }
      return rs.every(s => this.attacked(s, c ^ 1));
    }
    checkedRoyals(c) {
      if (this.v.noCheck) return [];
      if (this.v.atomic) return this.inCheck(c) ? this.royals(c) : [];
      return this.royals(c).filter(s => this.attacked(s, c ^ 1));
    }

    inPlacement(c) {
      if (!this.v.placement) return false;
      const hd = this.hand[c === undefined ? this.turn : c];
      for (let t = 1; t < 64; t++) if (hd[t]) return true;
      return false;
    }

    // ---------- promotion
    zoneOf(c) { const z = this.v.zoneBy; return z ? z[c] : null; }
    // a piece may not stop where it could never move again (shogi rule)
    canStand(type, c, s) {
      const d = DEFS[type];
      if (d.pawn) return this.relRank(s, c) !== this.H - 1;
      if (d.king || d.immobile || d.duck) return true;
      const cm = compiled(this.g, type, c)[s];
      return cm.leaps.some(l => !l.initial) || cm.rays.length > 0;
    }
    inRegion(type, c, s) {
      const kz = this.v.kingZone;
      if (kz && DEFS[type].king) {
        const a = this.sqIndex(kz[c][0]), b = this.sqIndex(kz[c][1]);
        const f = this.fileOf(s), r = this.rankOf(s);
        return f >= this.fileOf(a) && f <= this.fileOf(b) && r >= this.rankOf(a) && r <= this.rankOf(b);
      }
      const reg = this.v.regionIds[type];
      return !reg || reg.includes(this.relRank(s, c));
    }
    // what a piece can become after moving from -> to: list of [type, promoted?]
    promoOptions(type, prom, c, from, to, isEp) {
      const v = this.v;
      if (v.flipIds) return v.flipIds[type] ? [[v.flipIds[type], !prom]] : [[type, prom]];
      if (v.pmapIds) {
        const pt = v.pmapIds[type];
        const z = this.zoneOf(c);
        if (pt && !prom && z && !isEp && (z.includes(this.relRank(to, c)) || z.includes(this.relRank(from, c)))) {
          const lim = v.limitsBy[c][pt];
          const can = lim === undefined || this.countType(c, pt) < lim;
          const stand = this.canStand(type, c, to);
          if (!can) return stand ? [[type, prom]] : [];
          return v.pmandatory || !stand ? [[pt, true]] : [[pt, true], [type, prom]];
        }
        return this.canStand(type, c, to) ? [[type, prom]] : [];
      }
      if (v.pawnTypes[c].includes(type) && v.promoTypes[c].length) {
        const rr = this.relRank(to, c);
        if (!v.promoRanks.includes(rr)) return [[type, prom]];
        const lims = v.limitsBy[c];
        const opts = v.promoTypes[c].filter(t => lims[t] === undefined || this.countType(c, t) < lims[t]).map(t => [t, true]);
        return rr === this.H - 1 ? opts : opts.concat([[type, prom]]);
      }
      return [[type, prom]];
    }

    // ---------- move generation
    pseudo(capturesOnly) {
      const out = [], us = this.turn, bd = this.board, W = this.W, v = this.v;
      if (v.placement && this.inPlacement(us)) { this.placementDrops(out); return out; }
      const add = (from, to, ty, prom, flags) => {
        const opts = this.promoOptions(ty, prom, us, from, to, flags & F_EP);
        const gate = v.gateIds && this.gates[us][from];
        for (const [t, pr] of opts) {
          if (!this.inRegion(t, us, to)) continue;
          const changed = t !== ty || pr !== prom;
          const f = flags | (changed ? F_PROMO : 0);
          out.push(mk(from, to, changed ? t : 0, f));
          if (gate) for (const gt of v.gateIds) if (this.hand[us][gt]) out.push(mk(from, to, changed ? t : 0, f | F_GATE, gt));
        }
      };
      for (let s = 0; s < this.n; s++) {
        const p = bd[s];
        if (!p || pColor(p) !== us) continue;
        const ty = pType(p), d = DEFS[ty], prom = !!(p & PROM);
        if (d.duck || d.immobile) continue;
        if (d.pawn) {
          const fwd = us === WHITE ? W : -W, f = this.fileOf(s), one = s + fwd, rr = this.relRank(s, us);
          if (!capturesOnly && one >= 0 && one < this.n && !bd[one]) {
            add(s, one, ty, prom, 0);
            const two = one + fwd;
            if (v.doubleRanks[us].includes(rr) && two >= 0 && two < this.n && !bd[two]) add(s, two, ty, prom, F_DOUBLE | (v.horde && rr === 0 ? F_NOEP : 0));
          }
          for (const df of [-1, 1]) {
            if (f + df < 0 || f + df >= W) continue;
            const to = one + df;
            if (to < 0 || to >= this.n) continue;
            const q = bd[to];
            if (this.isEnemy(q, us)) add(s, to, ty, prom, F_CAP);
            else if (to === this.ep && !q) add(s, to, ty, prom, F_CAP | F_EP);
          }
          continue;
        }
        const cm = compiled(this.g, ty, us)[s];
        const rr = this.relRank(s, us);
        for (const l of cm.leaps) {
          if (l.initial && rr !== 1) continue;
          const q = bd[l.to];
          if (!q) { if (!capturesOnly && (l.mode & 1)) add(s, l.to, ty, prom, 0); }
          else if ((l.mode & 2) && this.isEnemy(q, us)) {
            if (d.king && v.atomic) continue; // kings cannot capture in atomic
            add(s, l.to, ty, prom, F_CAP);
          }
        }
        for (const ray of cm.rays) {
          if (ray.initial && rr !== 1) continue;
          const sq = ray.sq;
          if (!ray.hop) {
            for (let i = 0; i < sq.length; i++) {
              const to = sq[i], q = bd[to];
              if (!q) { if (!capturesOnly && (ray.mode & 1)) add(s, to, ty, prom, 0); continue; }
              if ((ray.mode & 2) && this.isEnemy(q, us)) add(s, to, ty, prom, F_CAP);
              break;
            }
          } else {
            let i = 0;
            while (i < sq.length && !bd[sq[i]]) i++;
            if (i >= sq.length) continue;
            if (d.janggi && pType(bd[sq[i]]) === T.JCANNON) continue;
            for (i++; i < sq.length; i++) {
              const to = sq[i], q = bd[to];
              if (!q) { if (!capturesOnly && (ray.mode & 1)) add(s, to, ty, prom, 0); continue; }
              if ((ray.mode & 2) && this.isEnemy(q, us) && !(d.janggi && pType(q) === T.JCANNON)) add(s, to, ty, prom, F_CAP);
              break;
            }
          }
        }
      }
      if (!capturesOnly) {
        this.castleMoves(out);
        if (v.drops && !v.placement) this.drops(out);
      }
      return out;
    }

    // would the two kings face each other if our king stood on s?
    faceoffAt(ks, s) {
      const kp = this.board[ks], was = this.board[s];
      this.board[ks] = 0; this.board[s] = kp;
      const r = this.kingsFace();
      this.board[s] = was; this.board[ks] = kp;
      return r;
    }

    castleMoves(out) {
      const v = this.v;
      if (v.noCastle) return;
      const us = this.turn, W = this.W, rank = this.castleRank(us);
      const cfg = v.castle || {};
      for (let side = 0; side < 2; side++) {
        const rs = this.castle[us * 2 + side];
        if (rs < 0) continue;
        const ks = this.findKing(us);
        if (ks < 0 || this.rankOf(ks) !== rank) continue;
        if ((this.board[rs] & ~PROM) !== piece(T.R, us)) continue;
        const kf = cfg.kingTo ? cfg.kingTo[side] : (side === 0 ? W - 2 : 2);
        const rf = cfg.rookTo ? cfg.rookTo[side] : (side === 0 ? W - 3 : 3);
        const kTo = rank * W + kf, rTo = rank * W + rf;
        const lo2 = Math.min(ks, rs, kTo, rTo), hi = Math.max(ks, rs, kTo, rTo);
        let ok = true;
        for (let s = lo2; s <= hi && ok; s++) if (s !== ks && s !== rs && this.board[s]) ok = false;
        if (!ok) continue;
        if (!v.noCheck) {
          const step = kTo > ks ? 1 : -1;
          if (v.atomic) { if (this.inCheck(us)) continue; }
          else if (this.attacked(ks, us ^ 1)) continue;
          for (let s = ks; s !== kTo + step && ok; s += step) {
            if (s === ks) continue;
            if (v.atomic) {
              const ek = this.findKing(us ^ 1);
              if (!(ek >= 0 && this.g.king[s].includes(ek)) && this.attacked(s, us ^ 1, false)) ok = false;
            } else if (this.attacked(s, us ^ 1)) ok = false;
            if (ok && v.flying && this.faceoffAt(ks, s)) ok = false;
          }
          if (!ok) continue;
        }
        out.push(mk(ks, rs, 0, F_CASTLE));
        if (v.gateIds) for (const gt of v.gateIds) if (this.hand[us][gt]) {
          if (this.gates[us][ks]) out.push(mk(ks, rs, 0, F_CASTLE | F_GATE, gt));
          if (this.gates[us][rs]) out.push(mk(ks, rs, 0, F_CASTLE | F_GATE | F_PROMO, gt)); // F_PROMO here = "gate on the rook's square"
        }
      }
    }

    drops(out) {
      const us = this.turn, hd = this.hand[us], H = this.H, v = this.v;
      const ranks = v.dropRanksBy[us];
      for (let t = 1; t < 64; t++) {
        if (!hd[t]) continue;
        const d = DEFS[t];
        const forms = [[t, false]];
        if (v.dropPromoted && v.flipIds && v.flipIds[t]) forms.push([v.flipIds[t], true]);
        for (let s = 0; s < this.n; s++) {
          if (this.board[s]) continue;
          const rr = this.relRank(s, us);
          if (ranks && !ranks.includes(rr)) continue;
          if (d.pawn && !v.firstRankPawns && rr === 0) continue;
          if (v.noDoubled === d.key) {
            const f = this.fileOf(s);
            let dbl = false;
            for (let r = 0; r < H && !dbl; r++) { const q = this.board[r * this.W + f]; if (q && pColor(q) === us && pType(q) === t && !(q & PROM)) dbl = true; }
            if (dbl) continue;
          }
          for (const [ft, pr] of forms) {
            if (!this.canStand(ft, us, s) || !this.inRegion(ft, us, s)) continue;
            out.push(mk(DROP, s, ft, F_DROP | (pr ? F_PROMO : 0)));
          }
        }
      }
    }

    placementDrops(out) {
      const us = this.turn, hd = this.hand[us], W = this.W, rank = us === WHITE ? 0 : this.H - 1;
      const empty = [];
      for (let f = 0; f < W; f++) if (!this.board[rank * W + f]) empty.push(rank * W + f);
      const shade = s => (this.rankOf(s) + this.fileOf(s)) & 1;
      const bishopsOn = [];
      for (let f = 0; f < W; f++) { const p = this.board[rank * W + f]; if (p && pType(p) === T.B && pColor(p) === us) bishopsOn.push(shade(rank * W + f)); }
      const okAfter = (s, t) => {
        const bLeft = hd[T.B] - (t === T.B ? 1 : 0);
        const shades = bishopsOn.slice();
        if (t === T.B) { if (shades.includes(shade(s))) return false; shades.push(shade(s)); }
        if (!bLeft) return true;
        const rest = empty.filter(x => x !== s).map(shade);
        if (bLeft === 2) return rest.includes(0) && rest.includes(1);
        const need = shades.length ? 1 - shades[0] : null;
        return need == null ? rest.length > 0 : rest.includes(need);
      };
      for (let t = 1; t < 64; t++) {
        if (!hd[t]) continue;
        for (const s of empty) if (okAfter(s, t)) out.push(mk(DROP, s, t, F_DROP));
      }
    }

    // ---------- make / unmake
    make(m) {
      const log = [];
      const st = { m, log, ep: this.ep, half: this.half, full: this.full, turn: this.turn, h1: this.h1, duck: this.duck, cap: 0 };
      this.stack.push(st);
      const us = this.turn, them = us ^ 1, v = this.v, W = this.W;
      const from = mFrom(m), to = mTo(m), fl = mFlags(m), mt = mType(m), extra = mExtra(m);
      if (this.ep >= 0) this.h1 = (this.h1 ^ ZEP[this.ep]) >>> 0;
      this.ep = -1;
      this.half++;
      if (fl & F_DROP) {
        const handType = (fl & F_PROMO) && v.demote && v.demote[mt] ? v.demote[mt] : mt;
        this.setSq(to, piece(mt, us, fl & F_PROMO), log);
        this.setHand(us, handType, this.hand[us][handType] - 1, log);
        if (v.placement) this.placementCastle(us, log);
        if (DEFS[mt].pawn) this.half = 0;
      } else if (fl & F_CASTLE) {
        const rank = this.rankOf(from), kingSide = this.fileOf(to) > this.fileOf(from);
        const cfg = v.castle || {};
        const kf = cfg.kingTo ? cfg.kingTo[kingSide ? 0 : 1] : (kingSide ? W - 2 : 2);
        const rf = cfg.rookTo ? cfg.rookTo[kingSide ? 0 : 1] : (kingSide ? W - 3 : 3);
        const kTo = rank * W + kf, rTo = rank * W + rf;
        const kp = this.board[from], rp = this.board[to];
        this.setSq(from, 0, log); this.setSq(to, 0, log);
        this.setSq(kTo, kp, log); this.setSq(rTo, rp, log);
        this.setCastle(us * 2, -1, log); this.setCastle(us * 2 + 1, -1, log);
        if (fl & F_GATE) {
          const gsq = (fl & F_PROMO) ? to : from;
          this.setSq(gsq, piece(extra, us), log);
          this.setHand(us, extra, this.hand[us][extra] - 1, log);
        }
        if (v.gateIds) { this.clearGate(us, from, log); this.clearGate(us, to, log); }
      } else {
        const p = this.board[from], t = pType(p);
        const capSq = (fl & F_EP) ? to - (us === WHITE ? W : -W) : to;
        const cap = (fl & F_CAP) ? this.board[capSq] : 0;
        st.cap = cap;
        if (cap) {
          this.setSq(capSq, 0, log);
          if (v.toHand) {
            const ct = (cap & PROM) ? ((v.demote && v.demote[pType(cap)]) || T.P) : pType(cap);
            this.setHand(us, ct, this.hand[us][ct] + 1, log);
          }
          this.half = 0;
          if (v.gateIds) this.clearGate(them, capSq, log);
        }
        this.setSq(from, 0, log);
        let np = p;
        if (fl & F_PROMO) np = piece(mt, us, v.flipIds ? !(p & PROM) : true);
        this.setSq(to, np, log);
        if (DEFS[t].pawn || DEFS[t].pawnlike) {
          this.half = 0;
          if ((fl & F_DOUBLE) && !(fl & F_NOEP)) { this.ep = (from + to) >> 1; this.h1 = (this.h1 ^ ZEP[this.ep]) >>> 0; }
        }
        if (DEFS[t].king) { this.setCastle(us * 2, -1, log); this.setCastle(us * 2 + 1, -1, log); }
        for (let i = 0; i < 4; i++) if (this.castle[i] >= 0 && (this.castle[i] === from || this.castle[i] === to || this.castle[i] === capSq)) this.setCastle(i, -1, log);
        if (v.gateIds) {
          if ((fl & F_GATE) && this.gates[us][from]) {
            this.setSq(from, piece(extra, us), log);
            this.setHand(us, extra, this.hand[us][extra] - 1, log);
          }
          this.clearGate(us, from, log);
        }
        if (v.atomic && cap) {
          // explosion: the capturing piece and every non-pawn next to the target are removed
          this.setSq(to, 0, log);
          for (const s of this.g.king[to]) {
            const q = this.board[s];
            if (q && pType(q) !== T.P) {
              this.setSq(s, 0, log);
              for (let i = 0; i < 4; i++) if (this.castle[i] === s) this.setCastle(i, -1, log);
              if (DEFS[pType(q)].king) { const c = pColor(q); this.setCastle(c * 2, -1, log); this.setCastle(c * 2 + 1, -1, log); }
            }
          }
        }
      }
      if (v.duck) {
        const d = mDuck(m);
        if (d >= 0) {
          if (this.duck >= 0) this.setSq(this.duck, 0, log);
          this.setSq(d, T.DUCK, log);
          this.duck = d;
        }
      }
      if (v.checksToWin && this.inCheck(them)) this.setChecks(us, this.checks[us] + 1, log);
      this.turn = them;
      this.h1 = (this.h1 ^ ZSIDE) >>> 0;
      if (us === BLACK) this.full++;
      this.hist.push(this.h1);
    }

    placeDuck(d) {
      const st = this.stack[this.stack.length - 1];
      this.hist.pop();
      if (this.duck >= 0) this.setSq(this.duck, 0, st.log);
      this.setSq(d, T.DUCK, st.log);
      this.duck = d;
      st.m = withDuck(st.m, d);
      this.hist.push(this.h1);
    }

    unmake() {
      const st = this.stack.pop();
      this.hist.pop();
      const log = st.log;
      for (let i = log.length - 3; i >= 0; i -= 3) {
        const kind = log[i], a = log[i + 1], old = log[i + 2];
        if (kind === 0) this.board[a] = old;
        else if (kind === 1) this.hand[a >> 6][a & 63] = old;
        else if (kind === 2) this.castle[a] = old;
        else if (kind === 3) this.checks[a] = old;
        else this.gates[(a / MAXSQ) | 0][a % MAXSQ] = old;
      }
      this.ep = st.ep; this.half = st.half; this.full = st.full; this.turn = st.turn; this.h1 = st.h1; this.duck = st.duck;
      return st.m;
    }

    placementCastle(c, log) {
      const rank = c === WHITE ? 0 : this.H - 1, W = this.W;
      const kOk = this.board[rank * W + 4] === piece(T.K, c);
      if (kOk && this.board[rank * W + 7] === piece(T.R, c)) this.setCastle(c * 2, rank * W + 7, log);
      if (kOk && this.board[rank * W + 0] === piece(T.R, c)) this.setCastle(c * 2 + 1, rank * W, log);
    }

    // ---------- legality
    legalAfter(us) {
      const v = this.v, them = us ^ 1;
      if (v.noCheck) return true;
      if (v.atomic) {
        if (this.findKing(us) < 0) return false;
        if (this.findKing(them) < 0) return true;
        return !this.inCheck(us);
      }
      if (v.flying && this.kingsFace()) return false;
      const rs = this.royals(us);
      if (rs.length && rs.every(s => this.attacked(s, them))) return false;
      if (v.race) { const ek = this.findKing(them); if (ek >= 0 && this.attacked(ek, us)) return false; }
      return true;
    }

    // pieces of colour c that stand between their king k and an enemy line piece
    pinnedSet(k, c) {
      const pinned = new Set(), W = this.W, H = this.H, kf = k % W, kr = (k / W) | 0;
      for (const [dx, dy] of ATOMS.W.concat(ATOMS.F)) {
        let x = kf + dx, y = kr + dy;
        while (x >= 0 && x < W && y >= 0 && y < H) {
          const s = y * W + x, p = this.board[s];
          if (p) {
            if (pColor(p) === c && pType(p) !== T.DUCK) {
              this.board[s] = 0;
              if (this.attacked(k, c ^ 1)) pinned.add(s);
              this.board[s] = p;
            }
            break;
          }
          x += dx; y += dy;
        }
      }
      return pinned;
    }
    // is an enemy hopping piece (cannon, quetzal) lined up with square k? Then any move could make a screen.
    enemyHopperAligned(c, k) {
      const kf = this.fileOf(k), kr = this.rankOf(k);
      for (let s = 0; s < this.n; s++) {
        const p = this.board[s];
        if (!p || pColor(p) === c || pType(p) === T.DUCK || !DEFS[pType(p)].hop) continue;
        const f = this.fileOf(s), r = this.rankOf(s);
        if (f === kf || r === kr) return true;
        if (pType(p) === T.QUETZAL && Math.abs(f - kf) === Math.abs(r - kr)) return true;
      }
      return false;
    }
    // legal moves; with capturesOnly, only captures (used by the search)
    legalMoves(capturesOnly) {
      const us = this.turn, v = this.v, out = [];
      const pseudo = this.pseudo(!!capturesOnly);
      if (v.noCheck) return this.antiFilter(pseudo, capturesOnly);
      const rs = this.royals(us);
      if (!rs.length && !v.race && !v.atomic && !v.flying) return this.antiFilter(pseudo, capturesOnly);
      const fast = rs.length === 1 && !v.atomic && !v.race && !v.flying && !this.attacked(rs[0], us ^ 1) && !this.enemyHopperAligned(us, rs[0]);
      const k = fast ? rs[0] : -1;
      const pinned = fast ? this.pinnedSet(k, us) : null;
      for (const m of pseudo) {
        const fl = mFlags(m), from = mFrom(m);
        if (fast && ((fl & F_DROP) || (from !== k && !pinned.has(from) && !(fl & (F_EP | F_CASTLE))))) { out.push(m); continue; }
        this.make(m);
        if (this.legalAfter(us)) out.push(m);
        this.unmake();
      }
      return this.antiFilter(out, capturesOnly);
    }
    antiFilter(list, capturesOnly) {
      if (this.v.anti && !capturesOnly) { const caps = list.filter(m => mFlags(m) & F_CAP); if (caps.length) return caps; }
      return list;
    }

    duckSquares() {
      const out = [];
      for (let s = 0; s < this.n; s++) if (!this.board[s] && s !== this.duck) out.push(s);
      return out;
    }

    repetitions() {
      let k = 0;
      const h = this.h1, hs = this.hist;
      for (let i = hs.length - 1; i >= 0 && i >= hs.length - 1 - this.half - 1; i--) if (hs[i] === h) k++;
      return k;
    }

    // ---------- game end, by the rules of this variant. legal = legalMoves() (optional)
    outcome(legal) {
      const v = this.v, us = this.turn, them = us ^ 1;
      if (v.extinction) {
        const has = c => (v.atomic || v.duck ? this.findKing(c) >= 0 : this.royals(c).length > 0);
        const why = v.atomic ? 'king exploded' : 'king captured';
        if (!has(us)) return { winner: them, reason: why };
        if (!has(them)) return { winner: us, reason: why };
      }
      if (v.horde && !this.hasPieces(WHITE)) return { winner: BLACK, reason: 'the horde was destroyed' };
      if (v.anti && !this.hasPieces(us)) return { winner: us, reason: 'lost all pieces' };
      if (v.hill) {
        const k = this.findKing(them);
        if (k >= 0 && this.onHill(k)) return { winner: them, reason: 'king reached the hill' };
      }
      if (v.campmate) {
        for (const s of this.royals(them)) if (DEFS[pType(this.board[s])].king && this.relRank(s, them) === this.H - 1) return { winner: them, reason: 'king reached the last rank' };
      }
      if (v.altar) {
        const p = this.board[this.sqIndex(v.altar[them])];
        if (p && pColor(p) === them && pType(p) === T.DIVINE) return { winner: them, reason: 'divine king reached the altar' };
      }
      if (v.checksToWin && this.checks[them] >= v.checksToWin) return { winner: them, reason: 'three checks' };
      if (!legal) legal = this.legalMoves();
      if (v.race) {
        const top = this.H - 1;
        const wk = this.findKing(WHITE), bk = this.findKing(BLACK);
        const wR = wk >= 0 && this.rankOf(wk) === top, bR = bk >= 0 && this.rankOf(bk) === top;
        if (us === WHITE) {
          if (wR && bR) return { winner: -1, reason: 'both kings reached the goal' };
          if (wR) return { winner: WHITE, reason: 'king reached the goal' };
          if (bR) return { winner: BLACK, reason: 'king reached the goal' };
        } else if (wR) {
          const reach = legal.some(m => mFrom(m) === bk && this.rankOf(mTo(m)) === top);
          if (!reach) return { winner: WHITE, reason: 'king reached the goal' };
        }
      }
      if (v.bareKing) {
        const mine = this.count(us), theirs = this.count(them);
        if (theirs === 1 && mine >= 2) return { winner: us, reason: 'bare king' };
        if (mine === 1 && theirs >= 2) {
          const canBare = theirs === 2 && legal.some(m => mFlags(m) & F_CAP);
          if (!canBare) return { winner: them, reason: 'bare king' };
        }
      }
      if (!legal.length) {
        if (v.anti) return { winner: us, reason: 'no moves left' };
        if (v.duck) return { winner: us, reason: 'fowled (no legal moves)' };
        if (this.inCheck(us)) return { winner: them, reason: 'checkmate' };
        if (v.stalemate === 'loss') return { winner: them, reason: 'stalemate (a loss in this variant)' };
        return { winner: -1, reason: 'stalemate' };
      }
      if (this.inPlacement(WHITE) || this.inPlacement(BLACK)) return null;
      if (v.nMove && this.half >= v.nMove) return { winner: -1, reason: `${v.nMove / 2}-move rule` };
      if (this.repetitions() >= 3) {
        if (!v.drawRepetition) return { winner: us, reason: 'repetition (the repeating player loses)' };
        return { winner: -1, reason: 'repetition' };
      }
      if (v.insufficient && this.insufficient()) return { winner: -1, reason: 'insufficient material' };
      return null;
    }
    onHill(s) {
      const f = this.fileOf(s), r = this.rankOf(s), cf = this.W / 2, cr = this.H / 2;
      return (f === cf - 1 || f === cf) && (r === cr - 1 || r === cr);
    }
    insufficient() {
      let minors = 0;
      for (let s = 0; s < this.n; s++) {
        const p = this.board[s];
        if (!p) continue;
        const t = pType(p);
        if (DEFS[t].king) continue;
        if (t === T.N || t === T.B) { minors++; continue; }
        return false;
      }
      return minors <= 1;
    }

    // ---------- notation
    pieceLetter(t) { return (this.v.typeToChar[t] || '?').toUpperCase(); }
    san(m, legal) {
      const fl = mFlags(m), to = mTo(m), from = mFrom(m), v = this.v;
      let s;
      if (fl & F_DROP) s = ((fl & F_PROMO) && v.demote && v.demote[mType(m)] ? this.pieceLetter(mType(m)) : this.pieceLetter(mType(m))) + '@' + this.sqName(to);
      else if (fl & F_CASTLE) {
        s = this.fileOf(to) > this.fileOf(from) ? 'O-O' : 'O-O-O';
        if (fl & F_GATE) s += '/' + this.pieceLetter(mExtra(m)) + this.sqName((fl & F_PROMO) ? to : from);
      } else {
        const p = this.board[from], t = pType(p), d = DEFS[t];
        legal = legal || this.legalMoves();
        const shown = (p & PROM) && v.pmapIds && v.demote && v.demote[t] ? '+' + this.pieceLetter(v.demote[t]) : this.pieceLetter(t);
        if (d.pawn) {
          s = (fl & F_CAP) ? this.sqName(from)[0] + 'x' + this.sqName(to) : this.sqName(to);
        } else {
          s = shown;
          const others = legal.filter(x => baseMove(x) !== baseMove(m) && mTo(x) === to && !(mFlags(x) & (F_DROP | F_CASTLE)) && pType(this.board[mFrom(x)]) === t && mFrom(x) !== from);
          if (others.length) {
            const sameFile = others.some(x => this.fileOf(mFrom(x)) === this.fileOf(from));
            const sameRank = others.some(x => this.rankOf(mFrom(x)) === this.rankOf(from));
            if (!sameFile) s += this.sqName(from)[0];
            else if (!sameRank) s += this.sqName(from).slice(1);
            else s += this.sqName(from);
          }
          if (fl & F_CAP) s += 'x';
          s += this.sqName(to);
        }
        if (fl & F_PROMO) {
          if (v.pmapIds) s += '+';
          else s += '=' + this.pieceLetter(mType(m));
        } else if (v.pmapIds && v.pmapIds[t] && !(p & PROM)) {
          const z = this.zoneOf(this.turn);
          if (z && (z.includes(this.relRank(to, this.turn)) || z.includes(this.relRank(from, this.turn)))) s += '=';
        }
        if (fl & F_GATE) s += '/' + this.pieceLetter(mExtra(m));
      }
      this.make(m);
      const end = this.outcome();
      if (end && end.reason === 'checkmate') s += '#';
      else if (this.inCheck(this.turn)) s += '+';
      this.unmake();
      if (this.v.duck && mDuck(m) >= 0) s += ',' + this.sqName(mDuck(m));
      return s;
    }
    uci(m) {
      const fl = mFlags(m), v = this.v;
      let s;
      if (fl & F_DROP) s = ((fl & F_PROMO) ? '+' : '') + this.pieceLetter(mType(m)) + '@' + this.sqName(mTo(m));
      else {
        s = this.sqName(mFrom(m)) + this.sqName(mTo(m));
        if ((fl & F_PROMO) && !(fl & F_CASTLE)) s += (v.pmapIds || v.flipIds ? '+' : '') + (v.typeToChar[mType(m)] || '');
        if (fl & F_GATE) s += '/' + (v.typeToChar[mExtra(m)] || '') + ((fl & F_CASTLE) && (fl & F_PROMO) ? 'r' : '');
      }
      if (v.duck && mDuck(m) >= 0) s += ',' + this.sqName(mDuck(m));
      return s;
    }
    fromUci(u) {
      const [main, dk] = u.split(',');
      const m = this.legalMoves().find(x => this.uci(this.v.duck ? baseMove(x) : x) === main);
      if (!m) return 0;
      return dk ? withDuck(m, this.sqIndex(dk)) : m;
    }
  }

  // ------------------------------------------------------------------ evaluation
  const ATOMIC_VAL = { 1: 100, 2: 250, 3: 300, 4: 480, 5: 850 };
  function centerBonus(pos, s) {
    const f = pos.fileOf(s), r = pos.rankOf(s);
    const df = Math.abs(f - (pos.W - 1) / 2), dr = Math.abs(r - (pos.H - 1) / 2);
    return (Math.max(pos.W, pos.H) / 2) - Math.max(df, dr);
  }

  // score from the side to move's point of view
  function evaluate(pos) {
    const v = pos.v, us = pos.turn, bd = pos.board;
    const sc = [0, 0], cnt = [0, 0];
    const kings = [pos.findKing(WHITE), pos.findKing(BLACK)];
    for (let s = 0; s < pos.n; s++) {
      const p = bd[s];
      if (!p) continue;
      const t = pType(p), d = DEFS[t];
      if (d.duck) continue;
      const c = pColor(p);
      cnt[c]++;
      sc[c] += v.atomic && ATOMIC_VAL[t] ? ATOMIC_VAL[t] : d.value;
      if (d.pawn || d.pawnlike || t === T.SPAWN || t === T.SOLDIER) {
        const adv = pos.relRank(s, c);
        sc[c] += adv * (v.horde && c === WHITE ? 9 : 4) + (centerBonus(pos, s) > pos.W / 2 - 1.5 ? 8 : 0);
      } else if (!d.king && !d.immobile) sc[c] += centerBonus(pos, s) * (d.value > 700 ? 2 : 5);
    }
    if (v.drops || v.gateIds) for (const c of [WHITE, BLACK]) for (let t = 1; t < 64; t++) if (pos.hand[c][t]) sc[c] += pos.hand[c][t] * DEFS[t].value * (v.toHand ? 1.1 : 0.9);
    let score = sc[us] - sc[us ^ 1];

    if (v.anti) return Math.round((cnt[us ^ 1] - cnt[us]) * 120 + (sc[us ^ 1] - sc[us]) * 0.05);
    if (v.race) {
      const rk = c => (kings[c] >= 0 ? pos.rankOf(kings[c]) : 0);
      return Math.round((rk(us) - rk(us ^ 1)) * 160 + (sc[us] - sc[us ^ 1]) * 0.35);
    }
    if (v.hill) {
      for (const c of [WHITE, BLACK]) if (kings[c] >= 0) {
        const d = 4 - centerBonus(pos, kings[c]);
        const b = (3 - Math.min(3, d)) * 45;
        score += c === us ? b : -b;
      }
    }
    if (v.campmate) {
      for (const c of [WHITE, BLACK]) if (kings[c] >= 0) {
        const rr = pos.relRank(kings[c], c);
        const b = rr * rr * (sc[c ^ 1] < 2500 ? 9 : 3);
        score += c === us ? b : -b;
      }
    }
    if (v.altar) {
      for (const c of [WHITE, BLACK]) {
        const rs = pos.royals(c);
        if (!rs.length) continue;
        const alt = pos.sqIndex(v.altar[c]), s = rs[0];
        const dist = Math.max(Math.abs(pos.fileOf(s) - pos.fileOf(alt)), Math.abs(pos.rankOf(s) - pos.rankOf(alt)));
        const b = pType(bd[s]) === T.DIVINE ? (9 - dist) * 22 + 60 : 0;
        score += c === us ? b : -b;
      }
    }
    if (v.checksToWin) {
      const bonus = [0, 220, 650, 2000];
      score += bonus[Math.min(3, pos.checks[us])] - bonus[Math.min(3, pos.checks[us ^ 1])];
    }
    if (v.atomic && pos.kingsTouch()) score += 25;
    if (v.toHand) {
      for (const c of [WHITE, BLACK]) if (kings[c] >= 0) {
        let open = 0;
        for (const s of pos.g.king[kings[c]]) if (!bd[s]) open++;
        let theirHand = 0;
        for (let t = 1; t < 64; t++) theirHand += pos.hand[c ^ 1][t] * (t === T.P ? 1 : 2);
        const pen = open * (6 + theirHand * 4);
        score += c === us ? -pen : pen;
      }
    }
    if (!v.noCheck && !v.race && !v.hill && !v.campmate && !v.altar) {
      for (const c of [WHITE, BLACK]) if (kings[c] >= 0 && cnt[c ^ 1] > 6) {
        const pen = pos.relRank(kings[c], c) * 12;
        score += c === us ? -pen : pen;
      }
    }
    return Math.round(score);
  }

  // ------------------------------------------------------------------ duck choice (bot)
  function chooseDuck(pos) {
    const us = pos.turn ^ 1, them = pos.turn;
    const bd = pos.board;
    const empties = pos.duckSquares();
    if (!empties.length) return -1;
    const ourKing = pos.findKing(us);
    let best = null, bestVal = 0;
    for (let s = 0; s < pos.n; s++) {
      const p = bd[s];
      if (!p || pType(p) === T.DUCK || pColor(p) !== them) continue;
      const t = pType(p);
      if (t !== T.B && t !== T.R && t !== T.Q) continue;
      for (const ray of compiled(pos.g, t, them)[s].rays) {
        const between = [];
        for (const x of ray.sq) {
          const q = bd[x];
          if (!q) { between.push(x); continue; }
          if (pType(q) !== T.DUCK && pColor(q) === us) {
            const val = x === ourKing ? 100000 : DEFS[pType(q)].value - (pos.attacked(x, us) ? DEFS[t].value : 0);
            const cand = between.filter(y => y !== pos.duck);
            if (val > bestVal && cand.length) { bestVal = val; best = cand[cand.length - 1]; }
          }
          break;
        }
      }
    }
    if (best != null && bestVal > 50) return best;
    const ek = pos.findKing(them);
    if (ek >= 0) {
      const near = pos.g.king[ek].filter(s => !bd[s] && s !== pos.duck);
      if (near.length) return near[(pos.h1 >>> 3) % near.length];
    }
    return empties[(pos.h1 >>> 5) % empties.length];
  }

  // ------------------------------------------------------------------ search
  const INF = 1e9;
  class Engine {
    constructor() {
      this.size = 1 << 18;
      this.tk = new Uint32Array(this.size);
      this.tm = new Float64Array(this.size);
      this.ts = new Int32Array(this.size);
      this.td = new Int8Array(this.size);
      this.tf = new Int8Array(this.size);
      this.killers = new Float64Array(128 * 2);
      this.nodes = 0;
    }
    victimValue(pos, m) {
      const fl = mFlags(m);
      if (!(fl & F_CAP)) return 0;
      const sq = (fl & F_EP) ? mTo(m) - (pos.turn === WHITE ? pos.W : -pos.W) : mTo(m);
      const q = pos.board[sq];
      return q ? (DEFS[pType(q)].value || 2000) : 100;
    }
    order(pos, moves, ttm, ply) {
      const sc = moves.map(m => {
        if (ttm && baseMove(m) === baseMove(ttm)) return 1e7;
        const fl = mFlags(m);
        let s = 0;
        if (fl & F_CAP) s = 1e6 + this.victimValue(pos, m) * 10 - (mFrom(m) < pos.n && pos.board[mFrom(m)] ? DEFS[pType(pos.board[mFrom(m)])].value : 0) / 10;
        if ((fl & F_PROMO) && !(fl & (F_DROP | F_CASTLE))) s += 5e5 + DEFS[mType(m)].value;
        if (m === this.killers[ply * 2] || m === this.killers[ply * 2 + 1]) s += 4e5;
        if (fl & F_DROP) s += DEFS[mType(m)].value / 20;
        if (fl & F_GATE) s += 3e5;
        return s;
      });
      const idx = moves.map((_, i) => i).sort((a, b) => sc[b] - sc[a]);
      return idx.map(i => moves[i]);
    }
    terminalScore(end, ply) {
      if (!end) return null;
      if (end.winner === -1) return 0;
      return end.winner === this.pos.turn ? MATE - ply : -MATE + ply;
    }
    makeFull(pos, m) {
      pos.make(m);
      if (pos.v.duck && mDuck(m) < 0) { const d = chooseDuck(pos); if (d >= 0) pos.placeDuck(d); }
    }
    quiesce(alpha, beta, ply, qd) {
      const pos = this.pos;
      this.nodes++;
      if ((this.nodes & 1023) === 0 && Date.now() > this.deadline) this.stop = true;
      const quick = this.quickEnd(ply);
      if (quick !== null) return quick;
      const stand = evaluate(pos);
      if (qd <= 0) return stand;
      if (!pos.v.anti) {
        if (stand >= beta) return stand;
        if (stand > alpha) alpha = stand;
      }
      const moves = pos.legalMoves(true);
      if (!moves.length) return stand;
      let best = pos.v.anti ? -INF : stand;
      for (const m of this.order(pos, moves, 0, ply)) {
        this.makeFull(pos, m);
        const s = -this.quiesce(-beta, -alpha, ply + 1, qd - 1);
        pos.unmake();
        if (this.stop) return 0;
        if (s > best) best = s;
        if (s > alpha) alpha = s;
        if (alpha >= beta) break;
      }
      return best;
    }
    // wins that do not depend on the list of legal moves
    quickEnd(ply) {
      const pos = this.pos, v = pos.v, us = pos.turn, them = us ^ 1;
      if (v.extinction) {
        const has = c => (v.atomic || v.duck ? pos.findKing(c) >= 0 : pos.royals(c).length > 0);
        if (!has(us)) return -MATE + ply;
        if (!has(them)) return MATE - ply;
      }
      if (v.horde && !pos.hasPieces(WHITE)) return us === BLACK ? MATE - ply : -MATE + ply;
      if (v.anti && !pos.hasPieces(us)) return MATE - ply;
      if (v.hill) { const k = pos.findKing(them); if (k >= 0 && pos.onHill(k)) return -MATE + ply; }
      if (v.campmate) for (const s of pos.royals(them)) if (DEFS[pType(pos.board[s])].king && pos.relRank(s, them) === pos.H - 1) return -MATE + ply;
      if (v.altar) { const p = pos.board[pos.sqIndex(v.altar[them])]; if (p && pColor(p) === them && pType(p) === T.DIVINE) return -MATE + ply; }
      if (v.checksToWin && pos.checks[them] >= v.checksToWin) return -MATE + ply;
      return null;
    }
    negamax(depth, alpha, beta, ply) {
      const pos = this.pos;
      this.nodes++;
      if ((this.nodes & 1023) === 0 && Date.now() > this.deadline) this.stop = true;
      if (this.stop) return 0;
      const quick = this.quickEnd(ply);
      if (quick !== null) return quick;
      if (ply > 0 && ((pos.v.nMove && pos.half >= pos.v.nMove) || pos.repetitions() >= 2)) return pos.v.drawRepetition ? 0 : MATE - ply - 50;
      const legal = pos.legalMoves();
      const end = pos.outcome(legal);
      if (end) return this.terminalScore(end, ply);
      if (depth <= 0) return this.quiesce(alpha, beta, ply, 6);
      const slot = pos.h1 & (this.size - 1);
      let ttm = 0;
      if (this.tk[slot] === pos.h1) {
        ttm = this.tm[slot];
        if (this.td[slot] >= depth && ply > 0) {
          const s = this.ts[slot], f = this.tf[slot];
          if (f === 0) return s;
          if (f === 1 && s >= beta) return s;
          if (f === 2 && s <= alpha) return s;
        }
      }
      const a0 = alpha;
      let best = -INF, bestM = 0;
      const ext = !pos.v.noCheck && pos.inCheck(pos.turn) ? 1 : 0;
      for (const m of this.order(pos, legal, ttm, ply)) {
        this.makeFull(pos, m);
        const s = -this.negamax(depth - 1 + ext, -beta, -alpha, ply + 1);
        const played = pos.unmake();
        if (this.stop) return 0;
        if (s > best) { best = s; bestM = played; if (ply === 0) this.rootBest = played; }
        if (s > alpha) alpha = s;
        if (alpha >= beta) {
          if (!(mFlags(m) & F_CAP)) { this.killers[ply * 2 + 1] = this.killers[ply * 2]; this.killers[ply * 2] = m; }
          break;
        }
      }
      this.tk[slot] = pos.h1; this.tm[slot] = bestM; this.ts[slot] = best; this.td[slot] = depth;
      this.tf[slot] = best <= a0 ? 2 : best >= beta ? 1 : 0;
      return best;
    }
    analyze(pos, timeMs, maxDepth) {
      this.pos = pos; this.stop = false; this.nodes = 0;
      this.deadline = Date.now() + timeMs;
      const legal = pos.legalMoves();
      if (!legal.length) return { score: 0, best: 0, depth: 0 };
      let best = legal[0], score = 0, depth = 0;
      for (let d = 1; d <= (maxDepth || 30); d++) {
        this.rootBest = 0;
        const s = this.negamax(d, -INF, INF, 0);
        if (this.stop) break;
        if (this.rootBest) best = this.rootBest;
        score = s; depth = d;
        if (Math.abs(s) > MATE - 500) break;
      }
      return { score, best, depth, nodes: this.nodes };
    }
    rootScores(pos, depth, timeMs) {
      this.pos = pos; this.stop = false; this.nodes = 0;
      this.deadline = Date.now() + timeMs;
      const legal = pos.legalMoves();
      let results = legal.map(m => ({ m, s: 0 }));
      for (let d = 1; d <= depth; d++) {
        const cur = [];
        for (const r of results) {
          this.makeFull(pos, r.m);
          const s = -this.negamax(d - 1, -INF, INF, 1);
          const played = pos.unmake();
          if (this.stop) break;
          cur.push({ m: played, s });
        }
        if (this.stop && cur.length < results.length) break;
        results = cur.sort((a, b) => b.s - a.s);
        if (Math.abs(results[0].s) > MATE - 500) break;
      }
      return results;
    }
  }

  function botLevel(elo) {
    const TT = [[400, 1, 260, 0.30], [800, 2, 150, 0.16], [1200, 2, 85, 0.08], [1600, 3, 45, 0.04], [2000, 3, 22, 0.015], [2400, 4, 8, 0.004]];
    let a = TT[0], b = TT[TT.length - 1];
    for (let i = 0; i < TT.length - 1; i++) if (elo >= TT[i][0] && elo <= TT[i + 1][0]) { a = TT[i]; b = TT[i + 1]; break; }
    if (elo <= TT[0][0]) b = a; if (elo >= b[0]) a = b;
    const k = b[0] === a[0] ? 0 : (elo - a[0]) / (b[0] - a[0]);
    const lerp = i => a[i] + (b[i] - a[i]) * k;
    return { depth: Math.round(k < 0.5 ? a[1] : b[1]), temp: lerp(2), blunder: lerp(3) };
  }

  function think(pos, elo, timeMs, rand) {
    rand = rand || Math.random;
    const lv = botLevel(elo);
    if (pos.v.anti) lv.depth += 2;
    const eng = new Engine();
    const res = eng.rootScores(pos, lv.depth, timeMs);
    if (!res.length) return 0;
    const best = res[0].s;
    let pick;
    if (best > MATE - 500 && rand() > lv.blunder * 2) pick = res[0];
    else if (rand() < lv.blunder && res.length > 2) {
      const pool = res.slice(1, Math.max(2, Math.ceil(res.length * 0.6)));
      pick = pool[Math.floor(rand() * pool.length)];
    } else {
      const cand = res.filter(r => r.s >= best - lv.temp * 4);
      const w = cand.map(r => Math.exp((r.s - best) / lv.temp));
      let x = rand() * w.reduce((p, q) => p + q, 0);
      pick = cand[cand.length - 1];
      for (let i = 0; i < cand.length; i++) { x -= w[i]; if (x <= 0) { pick = cand[i]; break; } }
    }
    let m = pick.m;
    if (pos.v.duck && mDuck(m) < 0) {
      pos.make(m);
      const d = chooseDuck(pos);
      pos.unmake();
      m = withDuck(m, d);
    }
    return m;
  }

  function perft(pos, depth) {
    if (depth === 0) return 1;
    const legal = pos.legalMoves();
    const v = pos.v;
    if (v.atomic || v.race || v.hill || v.checksToWin || v.horde || v.anti || v.campmate || v.altar || v.extinction || v.bareKing) {
      const end = pos.outcome(legal);
      if (end && !/repetition|move rule/.test(end.reason)) return 0;
    }
    if (depth === 1) return legal.length;
    let n = 0;
    for (const m of legal) { pos.make(m); n += perft(pos, depth - 1); pos.unmake(); }
    return n;
  }

  return {
    WHITE, BLACK, PROM, F_CAP, F_EP, F_CASTLE, F_DROP, F_GATE, F_PROMO, DROP, MATE, T, DEFS,
    VARIANTS, Position, Engine, evaluate, think, botLevel, perft, startFen, random960, chooseDuck, compiled, geom,
    mFrom, mTo, mType, mPromo, mFlags, mExtra, mDuck, withDuck, baseMove, pType, pColor, piece,
    DUCK: T.DUCK, P: T.P, N: T.N, B: T.B, R: T.R, Q: T.Q, K: T.K,
  };
}
if (typeof window !== 'undefined') window.VariantCore = VariantCore;
if (typeof module !== 'undefined') module.exports = VariantCore;
