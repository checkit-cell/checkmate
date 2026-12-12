/*
 * thinking.js — "Think Before You Move", a course on the Learn page for players who blunder pieces,
 * miss their chances, and get lost after the opening.
 *
 * The habit it trains, before every move:
 *   1. What did their move do?        (threats)
 *   2. What of mine is loose?         (undefended / under-defended pieces)
 *   3. Is my move safe?               (blunder check)
 *   then: checks, captures, threats for me, and a plan when nothing is happening.
 *
 * Positions come from the puzzle set (real games). The engine judges the answers, so any good
 * answer counts, not just the one in the puzzle.
 */
(function () {
  'use strict';
  const C = window.Chess;
  const { h } = VGUI;
  const FILES = 'abcdefgh';
  const sqName = s => FILES[s & 7] + (8 - (s >> 3));
  const rnd = n => Math.floor(Math.random() * n);
  const pick = a => a[rnd(a.length)];
  const now = () => performance.now();
  const PNAME = { 1: 'pawn', 2: 'knight', 3: 'bishop', 4: 'rook', 5: 'queen', 6: 'king' };
  const MAXMOB = { 2: 8, 3: 13, 4: 14, 5: 27 };
  const MATE = 100000;

  const LEVELS = [
    { id: 'habit', n: 1, title: 'The blunder check', kind: 'lesson', blurb: 'Three questions to ask before every move. This is the habit the whole course trains.' },
    { id: 'loose', n: 2, title: "What's loose?", kind: 'loose', rounds: 12, fast: 9000, blurb: 'Tap every piece of yours that could be taken for free, or that a cheaper piece attacks.' },
    { id: 'threat', n: 3, title: "What's the threat?", kind: 'threat', rounds: 10, fast: 12000, blurb: 'Your opponent wants to do something nasty. See it, then play a move that stops it.' },
    { id: 'safe', n: 4, title: 'Safe or blunder?', kind: 'safe', rounds: 12, fast: 9000, blurb: 'A move is shown with an arrow. Is it safe? The blunders are real mistakes from real games.' },
    { id: 'spot', n: 5, title: 'Spot the chance', kind: 'spot', rounds: 10, fast: 20000, blurb: 'Scan your checks, captures and threats, and find the move that wins.' },
    { id: 'plan', n: 6, title: 'After the opening', kind: 'lesson', blurb: 'What to do when the pieces are out and you don\'t know what comes next.' },
    { id: 'worst', n: 7, title: 'Your worst piece', kind: 'worst', rounds: 10, fast: 15000, blurb: 'Find your least active piece, then improve it: a better square, or a move that frees it. The simplest plan in chess.' },
  ];
  const LEVEL = Object.fromEntries(LEVELS.map(l => [l.id, l]));

  let ctx = null;   // { bv, panel, boardEl, store, back }
  let V = null;     // running drill
  let eng = null;
  const engine = () => eng || (eng = new C.Engine());

  // ---------------------------------------------------------------- engine helpers
  const clampScore = s => Math.max(-3000, Math.min(3000, s));
  // score from the side to move's point of view (centipawns, mates clamped)
  function evalFor(pos, ms) {
    const r = engine().analyze(new C.Position(pos.fen()), ms || 120, 12);
    return { score: clampScore(r.score), best: r.best };
  }
  // how much a move loses compared with the best move (centipawns, >= 0)
  function moveLoss(pos, m, base) {
    base = base || evalFor(pos, 140);
    const after = new C.Position(pos.fen()); after.make(m);
    const r = evalFor(after, 120);
    return { loss: Math.max(0, base.score - (-r.score)), reply: r.best, mine: -r.score, base };
  }
  const san = (pos, m) => pos.san(m, pos.legalMoves());

  // ---------------------------------------------------------------- positions (real games)
  // P0: position before the blunder (blunderer to move); P1: after it (punisher to move); T: punishing move
  function puzzlePositions(filter) {
    const list = (window.PUZZLES || []).filter(z => z.noSetup !== true && z.moves && z.moves.length >= 2);
    for (let t = 0; t < 60; t++) {
      const z = pick(list);
      try {
        const p0 = new C.Position(z.fen);
        const m0 = p0.uciToMove(z.moves[0]);
        if (!m0) continue;
        const p1 = new C.Position(z.fen); p1.make(m0);
        const t1 = p1.uciToMove(z.moves[1]);
        if (!t1) continue;
        const out = { z, p0, m0, p1, t1 };
        if (!filter || filter(out)) return out;
      } catch (e) { /* try another */ }
    }
    return null;
  }
  // the same position with the other side to move (to show what the opponent "threatens")
  function passMove(pos) {
    if (pos.inCheck()) return null;
    const f = pos.fen().split(' ');
    f[1] = f[1] === 'w' ? 'b' : 'w'; f[3] = '-';
    try {
      const q = new C.Position(f.join(' '));
      if (q.isAttacked(q.kingSq[q.turn ^ 1], q.turn)) return null; // would leave a king in check
      return q;
    } catch (e) { return null; }
  }

  // ---------------------------------------------------------------- progress
  const rec = id => (ctx && ctx.store.get('tk:' + id)) || null;
  const starsFor = (lv, acc, avg) => acc >= 0.9 && avg <= lv.fast ? 3 : acc >= 0.75 ? 2 : acc >= 0.5 ? 1 : 0;
  const starRow = n => h('span', { class: 'vz-stars' }, ...[0, 1, 2].map(i => h('i', { class: i < n ? 'on' : '' }, '★')));

  // ---------------------------------------------------------------- hub
  function renderHub(page, api) {
    const store = api.store;
    const earned = LEVELS.reduce((n, l) => n + (l.kind === 'lesson' ? (store.get('tk:' + l.id) ? 3 : 0) : ((store.get('tk:' + l.id) || {}).stars || 0)), 0);
    const max = LEVELS.length * 3;
    page.append(h('div', { class: 'vz-hub-head' },
      h('div', {},
        h('p', { class: 'vz-lead' }, 'For players who ', h('b', {}, 'lose pieces they didn\'t need to'), ', ', h('b', {}, 'miss chances'), ' their opponent leaves them, or ',
          h('b', {}, 'get lost after the opening'), '. Strong players don\'t see more because they are smarter: they ask the same few questions before every move. This course builds that habit, one question at a time.'),
        h('div', { class: 'v-desc' }, 'Every position comes from a real game. The engine checks your answers, so any good answer counts.')),
      h('div', { class: 'learn-progress v-panel vz-prog' }, h('b', {}, `${earned} / ${max}`), h('span', {}, 'stars earned'),
        h('div', { class: 'bar' }, h('i', { style: { width: (earned / max * 100) + '%' } })))));
    const grid = h('div', { class: 'vz-levels' });
    LEVELS.forEach(lv => {
      const r = store.get('tk:' + lv.id);
      const done = lv.kind === 'lesson' ? !!r : r && r.stars > 0;
      const stats = lv.kind === 'lesson' ? (r ? 'Read' : 'Short lesson')
        : r ? `Best: ${Math.round(r.acc * 100)}% correct` : `${lv.rounds} positions`;
      grid.append(h('div', { class: 'vz-level v-inset' + (done ? ' done' : '') },
        h('div', { class: 'vz-num' }, String(lv.n).padStart(2, '0')),
        h('div', { class: 'vz-body' },
          h('div', { class: 'vz-title' }, lv.title, lv.kind === 'lesson' ? (r ? h('span', { class: 'chip done' }, '✓') : null) : starRow(r ? r.stars : 0)),
          h('div', { class: 'v-desc' }, lv.blurb),
          h('div', { class: 'vz-stat' }, stats)),
        VGUI.button(r ? 'Again' : 'Start', () => api.start(lv.id), r ? '' : 'primary')));
    });
    grid.append(h('div', { class: 'vz-level v-inset vz-final' },
      h('div', { class: 'vz-num' }, '08'),
      h('div', { class: 'vz-body' },
        h('div', { class: 'vz-title' }, 'Blunder guard games'),
        h('div', { class: 'v-desc' }, 'Play a bot with a safety net: if your move would lose material, the game stops and shows you why before you commit. Use it until you rarely see it.'),
        h('div', { class: 'vz-stat' }, 'Guard games are unrated.')),
      VGUI.button('Set up a game', () => { if (window.App && App.playGuard) App.playGuard(); }, 'primary')));
    page.append(grid);
  }

  // ---------------------------------------------------------------- running a drill
  function start(id, c) {
    stop();
    ctx = c;
    V = { lv: LEVEL[id], i: 0, ok: 0, results: [], times: [], locked: false };
    installHooks();
    ctx.boardEl.classList.add('vz');
    ctx.boardEl.classList.remove('vz-nocoords', 'vz-dimcoords', 'vz-mono', 'vz-hide');
    if (V.lv.kind === 'lesson') lesson(id, 0);
    else next();
  }
  function stop() {
    if (V && V.timer) clearTimeout(V.timer);
    if (ctx) { ctx.boardEl.classList.remove('vz'); ctx.bv.arrows([]); ctx.bv.marks({}); }
    V = null;
  }
  let hooked = false;
  function installHooks() {
    if (hooked) return;
    hooked = true;
    ctx.boardEl.addEventListener('pointerdown', e => {
      if (!V || !V.onTap || V.locked) return;
      const s = ctx.bv.sqFromPoint(e.clientX, e.clientY);
      if (s < 0) return;
      e.stopPropagation(); e.preventDefault();
      V.onTap(s);
    }, true);
  }
  function quit() { stop(); if (ctx) ctx.back(); }
  function show(pos, o) {
    o = o || {};
    ctx.bv.set(pos, { flipped: !!o.flipped, interactive: o.interactive == null ? null : o.interactive, lastMove: o.lastMove || null, animate: o.animate || null, animMs: 480 });
    ctx.bv.arrows(o.arrows || []);
    ctx.bv.marks(o.marks || {});
  }
  function label(s, text, cls) {
    const cell = ctx.bv.sqEls[ctx.bv.disp(s)];
    if (cell) cell.append(h('div', { class: 'vz-label ' + (cls || '') }, text || sqName(s)));
  }

  function panelTop(title, sub) {
    const p = ctx.panel;
    p.innerHTML = '';
    const lv = V.lv;
    p.append(h('div', { class: 'crumb' }, h('button', { class: 'link', onclick: () => { VGUI.UI.click(); quit(); } }, '‹ Think before you move')));
    const top = h('div', { class: 'pz-top' }, h('div', {}, h('div', { class: 'ln-title' }, lv.title), h('div', { class: 'elo' }, lv.rounds ? `Position ${Math.min(V.i + 1, lv.rounds)} of ${lv.rounds}` : '')));
    if (lv.rounds) top.append(h('div', { class: 'pz-streak' }, h('b', {}, String(V.ok)), h('span', {}, 'correct')));
    p.append(top);
    if (lv.rounds) p.append(h('div', { class: 'pz-dots' }, ...V.results.map(r => h('i', { class: r ? 'ok' : 'no' }))));
    if (title) p.append(h('div', { class: 'tk-q v-inset' }, h('b', {}, title), sub ? h('div', { class: 'vz-sub' }, sub) : ''));
    V.fb = h('div', { class: 'vz-feedback' });
    p.append(V.fb);
    return p;
  }
  function feedback(ok, html) { V.fb.className = 'vz-feedback ' + (ok == null ? '' : ok ? 'good' : 'bad'); V.fb.innerHTML = html; }
  function busy(text) { feedback(null, `<span class="tk-busy">${text || 'Checking...'}</span>`); }
  function nextBtn(label) {
    const b = VGUI.button(label || 'Next position', () => { VGUI.UI.click(); if (V.i >= V.lv.rounds) finish(); else next(); }, 'primary');
    ctx.panel.append(b);
    return b;
  }
  // record one answer (several per position are allowed: results feed the accuracy)
  function score(ok) {
    V.results.push(ok); V.times.push(now() - V.t0);
    if (ok) V.ok++;
  }
  function endPosition() { V.i++; V.onTap = null; V.onMove = null; }
  // run slow engine work after the panel has painted
  const later = fn => setTimeout(() => { if (V) fn(); }, 30);

  function next() {
    V.onTap = null; V.onMove = null;
    ({ loose: looseQ, threat: threatQ, safe: safeQ, spot: spotQ, worst: worstQ })[V.lv.kind]();
  }

  function finish() {
    const lv = V.lv, n = V.results.length || 1;
    const acc = V.ok / n, avg = V.times.reduce((a, b) => a + b, 0) / n;
    const stars = starsFor(lv, acc, avg);
    const prev = rec(lv.id);
    ctx.store.set('tk:' + lv.id, { stars: Math.max(stars, prev ? prev.stars : 0), acc: Math.max(acc, prev ? prev.acc : 0) });
    const p = panelTop(null);
    const nextLv = LEVELS[LEVELS.indexOf(lv) + 1];
    const tip = stars === 3 ? 'Excellent. Now use it in your games: the Blunder guard games are the next step.'
      : acc < 0.75 ? 'Go slowly. The point is to build the habit of looking, not to be fast.'
        : 'Good. Do it once more on another day and it will start to feel automatic.';
    p.append(h('div', { class: 'vz-end v-inset' }, h('div', { class: 'vz-end-stars' }, starRow(stars)),
      h('div', { class: 'vz-end-row' }, h('b', {}, `${Math.round(acc * 100)}%`), h('span', {}, 'correct')), h('p', {}, tip)));
    const g = h('div', { class: 'btn-grid' }); g.style.gridTemplateColumns = '1fr 1fr';
    g.append(VGUI.button('Try again', () => start(lv.id, ctx), stars < 3 ? 'primary' : ''),
      nextLv ? VGUI.button(`Next: ${nextLv.title}`, () => start(nextLv.id, ctx), stars >= 1 ? 'primary' : '') : VGUI.button('Back to the course', quit, 'primary'));
    p.append(g);
  }

  // ---------------------------------------------------------------- lessons
  const LESSONS = {
    habit: [
      { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', moves: 'e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#', arrows: [['c4', 'f7', 'red']], marks: { f7: 'bad' }, tags: { f7: ['mate', 'bad'], f6: ['?', 'bad'] }, cap: 'Black played ...Nf6 to attack the queen, and missed that Qh5 also threatened f7. Qxf7 is mate.', h: 'Why pieces get lost', p: ['Most lost games below 1500 are not lost to brilliant moves. They are lost to <b>one move that leaves a piece hanging</b>, or to <b>missing what the opponent just threatened</b>.',
        'You already know enough chess to stop most of these. What is missing is a <b>routine</b>: a few questions you ask every single move, until you do it without thinking.'] },
      { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5', arrows: [['c5', 'f2', 'red']], tags: { f2: ['target', 'bad'] }, cap: 'Black just played ...Bc5 (highlighted). Follow the piece that moved: it now aims at f2, next to your king.', h: 'Question 1: What did their move do?', p: ['Before thinking about your own plans, look at the piece that just moved. <b>What does it attack now? What did it uncover behind it?</b> Is there a check, a capture or a fork coming?',
        'This single question stops most surprises. Drill 3 trains it.'] },
      { fen: 'rnbqkb1r/ppp2pp1/4pn1p/3p2B1/3P4/2N5/PPP1PPPP/R2QKBNR w KQkq - 0 5', arrows: [['h6', 'g5', 'red']], marks: { g5: 'bad' }, tags: { g5: ['loose', 'bad'] }, cap: 'The g5 bishop is attacked by a pawn and defended by nothing: loose. Move it, or defend it, before anything else.', h: 'Question 2: What of mine is loose?', p: ['A <b>loose</b> piece is one that is attacked and not defended enough: nothing protects it, or a cheaper piece attacks it (a pawn attacking your knight, a knight attacking your rook).',
        'Scan your pieces quickly: each one, "who attacks it, who defends it?". Drill 2 trains this until it is fast.'] },
      { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', moves: 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5 Bxd1 Bxf7+ Ke7 Nd5#', arrows: [['d5', 'e7', 'red'], ['f7', 'e8', 'orange'], ['f7', 'e6', 'orange'], ['e5', 'd7', 'orange']], marks: { e7: 'bad' }, tags: { e7: ['mate', 'bad'], d1: ['bait', 'bad'] }, cap: 'The Légal trap (red: the check, orange: escape squares that are covered): Black grabbed the free queen with ...Bxd1 without checking White\'s checks. Bxf7+ Ke7 Nd5 is mate.', h: 'Question 3: Is my move safe?', p: ['Before you let go of the piece, imagine the position <b>after</b> your move and look at it from your opponent\'s side: <b>what are their checks, captures and threats now?</b>',
        'Moving a piece can leave something behind undefended, or step into an attack. This is the blunder check. Drill 4 trains it.'] },
      { fen: 'r3k2r/pp1b1ppp/4p3/1N6/8/8/PPP2PPP/3RK2R w Kkq - 0 1', arrows: [['b5', 'c7', 'green'], ['b5', 'd6', 'green'], ['d1', 'd7', 'orange']], tags: { c7: ['check', 'good'], d6: ['check', 'good'], d7: ['capture', 'info'] }, cap: 'Forcing moves first: two knight checks and a capture. Nc7+ forks the king and the a8 rook.', h: 'Then: your checks, captures, threats', p: ['Only now look for your own chances, in order: <b>checks</b> first, then <b>captures</b>, then <b>threats</b>. Forcing moves are where tactics hide, and opponents leave chances all the time.',
        'If nothing forcing works, make a plan: lesson 6 shows how. And if you are short on time, at least ask question 3.'] },
    ],
    plan: [
      { fen: 'r1bq1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R1BQK2R w KQ - 0 1', cap: 'A typical position after the opening. No tactics, nothing hanging. What now? Go through the checklist.', h: 'Feeling lost is normal', p: ['After the opening, the position stops telling you what to do. That is when players drift, move pieces back and forth, and lose material. The fix is a <b>short checklist</b> to go through when nothing is happening.'] },
      { fen: 'r1bq1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R1BQK2R w KQ - 0 1', arrows: [['e1', 'g1', 'green']], tags: { g1: ['castle', 'good'] }, cap: 'White\'s king is still in the center. Step 1: castle.', h: '1. Safety first', p: ['Is your king safe? <b>Castle</b> if you have not. Run the blunder check: is anything loose? Fix that before anything else. A plan is worthless if you hang a piece on the way.'] },
      { fen: 'r1bq1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R1BQK2R w KQ - 0 1', moves: 'O-O b6', arrows: [['c1', 'd2', 'green'], ['d1', 'e2', 'green']], marks: { a1: 'hint', f1: 'hint' }, tags: { a1: ['rook', 'info'], f1: ['rook', 'info'] }, cap: 'The c1 bishop and the queen stand between the rooks. Move them and the rooks connect.', h: '2. Finish developing, connect the rooks', p: ['Are all your pieces off the back rank? Are your rooks connected (nothing between them)? Bring out the last minor piece and the queen a step forward so the rooks see each other.'] },
      { fen: 'r1bq1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R1BQK2R w KQ - 0 1', moves: 'O-O b6', arrows: [['b2', 'b3', 'green'], ['c1', 'b2', 'green']], marks: { c1: 'bad' }, tags: { c1: ['worst', 'bad'] }, cap: 'The c1 bishop is White\'s worst piece: blocked by its own e3 pawn. b3 and Bb2 put it on the long diagonal.', h: '3. Improve your worst piece', p: ['Find the piece doing the least: a bishop blocked by its own pawns, a knight on the edge, a rook still in the corner. <b>Give it a better square</b>, or if it can\'t move yet, <b>free it</b>: push the pawn that blocks it, castle, or move the piece in its way. This is the simplest plan in chess and it is almost never wrong. Drill 7 trains it.'] },
      { fen: 'r1bq1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R1BQK2R w KQ - 0 1', moves: 'O-O b6 b3 Bb7 Bb2 Rc8', arrows: [['a1', 'c1', 'green'], ['c8', 'c3', 'orange']], tags: { c4: ['half-open', 'info'] }, cap: 'The c-file has no white pawn: it is half-open. Black already put a rook there; White answers with Rc1.', h: '4. Rooks on open files', p: ['A file with no pawns on it is a highway for rooks. Put a rook on an open file (or a half-open one, with only an enemy pawn) and later invade on the 7th rank.'] },
      { fen: 'r1bq1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R1BQK2R w KQ - 0 1', moves: 'O-O b6 b3 Bb7 Bb2 Rc8', arrows: [['e3', 'e4', 'green'], ['d3', 'h7', 'green']], tags: { e4: ['break', 'good'], h7: ['target', 'bad'] }, cap: 'Target: h7, next to Black\'s king (the d3 bishop aims there). Pawn break: e3–e4 hits d5 and opens lines for the pieces.', h: '5. Find a target, and a pawn break', p: ['What in the enemy camp is weak? A loose piece, a pawn that can\'t be defended by other pawns, a king with few defenders. Aim pieces at it.',
        'A <b>pawn break</b> is a pawn move that attacks the enemy pawn chain and opens lines for your pieces. Typically on the side where you have more space.'] },
      { fen: 'r1bq1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R1BQK2R w KQ - 0 1', moves: 'O-O b6 b3 Bb7 Bb2 Rc8', arrows: [['c6', 'b4', 'red'], ['b4', 'd3', 'red']], tags: { b4: ['wants', 'bad'] }, cap: 'Black\'s idea: ...Nb4 to trade off your strong d3 bishop. A quiet a3 would stop it.', h: '6. Ask what they want', p: ['Every few moves, ask the question from drill 3 for the whole position: <b>what is my opponent trying to do?</b> Stopping their plan is often the best plan you have.',
        'When you finish this course, play the Blunder guard games and run the checklist on every move. It is slow at first and becomes quick.'] },
    ],
  };
  function lesson(id, k) {
    const pages = LESSONS[id];
    const pg = pages[k];
    ctx.boardEl.querySelectorAll('.vz-label').forEach(x => x.remove());
    // every page has its own illustration: a position, the moves that lead to it, arrows and square tags
    const sq = n => (8 - +n[1]) * 8 + FILES.indexOf(n[0]);
    const list = (pg.moves || '').split(/\s+/).filter(Boolean);
    const pos = new C.Position(pg.fen || undefined);
    const toMove = sn => { const l = pos.legalMoves(); return l.find(x => pos.san(x, l).replace(/[+#]/g, '') === sn.replace(/[+#]/g, '')); };
    // play the opening moves instantly, then animate the last few (up to 8) one at a time
    const prevPg = pages[k - 1], prevList = prevPg && prevPg.fen === pg.fen ? (prevPg.moves || '').split(/\s+/).filter(Boolean) : null;
    const isPrefix = prevList && prevList.length <= list.length && prevList.every((m, i) => m === list[i]);
    const from = isPrefix ? prevList.length : Math.max(0, list.length - 8);
    for (let i = 0; i < from; i++) { const m = toMove(list[i]); if (m) pos.make(m); }
    const annotate = last => {
      show(pos, { arrows: (pg.arrows || []).map(([a, b, c]) => [sq(a), sq(b), c]), marks: Object.fromEntries(Object.entries(pg.marks || {}).map(([a, b]) => [sq(a), b])),
        lastMove: last ? [C.mFrom(last), C.mTo(last)] : null });
      ctx.boardEl.querySelectorAll('.vz-label').forEach(x => x.remove());
      Object.entries(pg.tags || {}).forEach(([a, [t, kind]]) => label(sq(a), t, 'gm-tag ' + (kind || 'info')));
    };
    const tok = V.anim = {};
    show(pos, {});
    let i = from, last = 0;
    const step = () => {
      if (!V || V.anim !== tok) return;
      if (i >= list.length) return annotate(last);
      const m = toMove(list[i]); i++;
      if (!m) return annotate(last);
      pos.make(m); last = m;
      show(pos, { lastMove: [C.mFrom(m), C.mTo(m)], animate: [C.mFrom(m), C.mTo(m)] });
      setTimeout(step, i >= list.length ? 600 : 850);
    };
    if (list.length) setTimeout(step, 250); else annotate(0);
    const p = panelTop(null);
    p.append(h('div', { class: 'elo' }, `Page ${k + 1} of ${pages.length}`));
    if (pg.cap) p.append(h('div', { class: 'gm-callout look' }, h('b', {}, 'On the board'), h('div', { html: pg.cap })));
    p.append(h('div', { class: 'ln-text v-inset', html: `<h3>${pg.h}</h3>` + pg.p.map(t => `<p>${t}</p>`).join('') }));
    const g = h('div', { class: 'btn-grid' }); g.style.gridTemplateColumns = '1fr 1fr';
    g.append(VGUI.button('Back', () => { if (k > 0) lesson(id, k - 1); }),
      k < pages.length - 1 ? VGUI.button('Next', () => lesson(id, k + 1), 'primary')
        : VGUI.button('Done', () => { ctx.store.set('tk:' + id, true); const n = LEVELS[LEVELS.indexOf(V.lv) + 1]; if (n) start(n.id, ctx); else quit(); }, 'primary'));
    p.append(g);
  }

  // ---------------------------------------------------------------- 2. what's loose?
  function looseQ() {
    // about two thirds of positions have something loose
    const want = Math.random() < 0.68;
    const x = puzzlePositions(o => (C.threats(o.p1).length > 0) === want) || puzzlePositions();
    const pos = x.p1, me = pos.turn;
    const thr = C.threats(pos);
    const loose = [...new Set(thr.map(t => t[1]))];
    show(pos, { flipped: me === C.BLACK });
    const p = panelTop('Which of your pieces are loose?', `You are ${me ? 'Black' : 'White'}. Tap each piece of yours that could be taken for free or by a cheaper piece, then press Done.`);
    const picked = new Set();
    const mark = () => { const m = {}; picked.forEach(s => { m[s] = 'hint'; }); ctx.bv.marks(m); };
    V.t0 = now();
    V.onTap = s => {
      const pc = pos.board[s];
      if (!pc || ((pc >> 3) & 1) !== me) return;
      if (picked.has(s)) picked.delete(s); else picked.add(s);
      mark();
    };
    const done = () => {
      V.onTap = null;
      const ok = picked.size === loose.length && loose.every(s => picked.has(s));
      score(ok);
      const m = {};
      loose.forEach(s => { m[s] = picked.has(s) ? 'good' : 'bad'; });
      picked.forEach(s => { if (!loose.includes(s)) m[s] = 'bad'; });
      ctx.bv.marks(m);
      ctx.bv.arrows(thr.map(([a, b]) => [a, b, 'red']));
      const names = loose.map(s => `${PNAME[pos.board[s] & 7]} on ${sqName(s)}`);
      feedback(ok, (ok ? '<b>Correct.</b> ' : '<b>Not quite.</b> ') + (loose.length ? `Loose: ${names.join(', ')}. The red arrows show how they can be taken.` : 'Nothing was loose here: every piece was defended well enough.'));
      endPosition();
      btns.remove(); nextBtn();
    };
    const btns = h('div', { class: 'btn-grid' }); btns.style.gridTemplateColumns = '1fr 1fr';
    btns.append(VGUI.button('Done', done, 'primary'), VGUI.button('Nothing is loose', () => { picked.clear(); mark(); done(); }));
    p.append(btns);
  }

  // ---------------------------------------------------------------- 3. what's the threat? then stop it
  function threatQ() {
    let x, q;
    for (let t = 0; t < 30; t++) { x = puzzlePositions(); if (x && (q = passMove(x.p1))) break; }
    if (!q) return finish();
    // in x.p1 the opponent (punisher) has the winning idea x.t1; we hand the move to the other side
    const me = q.turn, idea = x.t1;
    show(q, { flipped: me === C.BLACK });
    const p = panelTop('What is your opponent threatening?', `You are ${me ? 'Black' : 'White'}, to move. If you do nothing, your opponent has a strong move. Tap the square their piece wants to go to.`);
    V.t0 = now();
    V.onTap = s => {
      V.onTap = null;
      const ok = s === C.mTo(idea);
      score(ok);
      const ideaSan = san(x.p1, idea);
      ctx.bv.arrows([[C.mFrom(idea), C.mTo(idea), 'red']]);
      ctx.bv.marks({ [C.mTo(idea)]: ok ? 'good' : 'bad' });
      if (!ok) label(s, sqName(s), 'bad');
      const qb = p.querySelector('.tk-q');
      if (qb) qb.innerHTML = `<b>Now stop ${ideaSan}.</b><div class="vz-sub">Play a move that deals with the threat: move the piece away, defend it, block, or create a bigger threat of your own.</div>`;
      feedback(ok, (ok ? '<b>Yes.</b> ' : '<b>Not that.</b> ') + `They want to play <b>${ideaSan}</b> (red arrow).`);
      // part 2: defend
      V.t0 = now();
      later(() => {
        show(q, { flipped: me === C.BLACK, interactive: me, arrows: [[C.mFrom(idea), C.mTo(idea), 'red']] });
        V.onMove = m => {
          V.onMove = null;
          const after = new C.Position(q.fen()); after.make(m);
          show(after, { flipped: me === C.BLACK, lastMove: [C.mFrom(m), C.mTo(m)] });
          busy('Checking your move...');
          later(() => {
            const base = evalFor(q, 160);
            const r = moveLoss(q, m, base);
            const okDef = r.loss <= 150 || r.mine >= -60;
            score(okDef);
            const bestSan = base.best ? san(q, base.best) : '';
            let txt = okDef ? `<b>Good defence.</b> ${san(q, m)} holds the position.` : `<b>That doesn't stop it.</b> After ${san(q, m)}${r.reply ? `, they play <b>${san(after, r.reply)}</b>` : ''}.`;
            if (!okDef && bestSan) txt += ` A good answer was <b>${bestSan}</b> (blue arrow).`;
            feedback(okDef, `${ok ? 'Threat spotted.' : 'Threat missed.'} ` + txt);
            const arrows = [];
            if (!okDef && r.reply) arrows.push([C.mFrom(r.reply), C.mTo(r.reply), 'red']);
            if (!okDef && base.best) arrows.push([C.mFrom(base.best), C.mTo(base.best), 'blue']);
            ctx.bv.arrows(arrows);
            endPosition(); nextBtn();
          });
        };
      });
    };
  }

  // ---------------------------------------------------------------- 4. safe or blunder?
  function safeQ() {
    const x = puzzlePositions();
    const pos = x.p0, me = pos.turn;
    const showBlunder = Math.random() < 0.5;
    show(pos, { flipped: me === C.BLACK });
    const p = panelTop('Thinking...', '');
    V.locked = true;
    later(() => {
      let m = x.m0, safe = false, base = null;
      if (!showBlunder) {
        // a safe alternative: the engine's choice, or another move that loses almost nothing
        base = evalFor(pos, 180);
        const legal = pos.legalMoves().filter(mv => mv !== x.m0);
        const cands = [base.best].concat(legal.sort(() => Math.random() - 0.5).slice(0, 5)).filter(Boolean);
        for (const c of cands) { if (c === x.m0) continue; const r = moveLoss(pos, c, base); if (r.loss <= 60) { m = c; safe = true; break; } }
      }
      const mSan = san(pos, m);
      show(pos, { flipped: me === C.BLACK, arrows: [[C.mFrom(m), C.mTo(m), 'blue']] });
      p.querySelector('.tk-q').innerHTML = `<b>Is ${mSan} safe?</b><div class="vz-sub">You are ${me ? 'Black' : 'White'}. Run the blunder check on the blue arrow: after this move, what can your opponent do?</div>`;
      V.locked = false; V.t0 = now();
      const answer = saysSafe => {
        btns.remove();
        const ok = saysSafe === safe;
        score(ok);
        const after = new C.Position(pos.fen()); after.make(m);
        if (safe) {
          feedback(ok, (ok ? '<b>Right, it\'s safe.</b> ' : '<b>Actually it\'s fine.</b> ') + `${mSan} doesn't give anything away.`);
          show(after, { flipped: me === C.BLACK, lastMove: [C.mFrom(m), C.mTo(m)], animate: [C.mFrom(m), C.mTo(m)] });
        } else {
          const punish = x.t1;
          feedback(ok, (ok ? '<b>Right, it\'s a blunder.</b> ' : '<b>It\'s a blunder.</b> ') + `After ${mSan}, the opponent plays <b>${san(after, punish)}</b> (red arrow)` +
            ((x.z.themes || []).includes('mate') ? ' and mates.' : ' and wins material.') + ' This really happened in a game.');
          show(after, { flipped: me === C.BLACK, lastMove: [C.mFrom(m), C.mTo(m)], animate: [C.mFrom(m), C.mTo(m)], arrows: [[C.mFrom(punish), C.mTo(punish), 'red']] });
        }
        endPosition(); nextBtn();
      };
      const btns = h('div', { class: 'btn-grid vz-lightdark' }); btns.style.gridTemplateColumns = '1fr 1fr';
      btns.append(h('button', { class: 'v-btn big tk-safe', onclick: () => { VGUI.UI.click(); answer(true); } }, 'Safe'),
        h('button', { class: 'v-btn big tk-blunder', onclick: () => { VGUI.UI.click(); answer(false); } }, 'Blunder'));
      p.append(btns);
    });
  }

  // ---------------------------------------------------------------- 5. spot the chance (checks, captures, threats)
  function forcingArrows(pos) {
    const legal = pos.legalMoves(), out = [];
    for (const m of legal) {
      const a = new C.Position(pos.fen()); a.make(m);
      if (a.inCheck()) out.push([C.mFrom(m), C.mTo(m), 'red']);
      else if (pos.board[C.mTo(m)]) out.push([C.mFrom(m), C.mTo(m), 'orange']);
    }
    return out;
  }
  function spotQ() {
    const x = puzzlePositions();
    const pos = x.p1, me = pos.turn;
    show(pos, { flipped: me === C.BLACK, interactive: me, lastMove: [C.mFrom(x.m0), C.mTo(x.m0)] });
    const p = panelTop('Your opponent just made a mistake. Punish it.', `You are ${me ? 'Black' : 'White'}. Their last move is highlighted. Look at your checks, then captures, then threats.`);
    let scanned = false;
    const scanBtn = VGUI.button('Show my checks and captures', () => {
      scanned = true;
      ctx.bv.arrows(forcingArrows(pos));
      feedback(null, 'Red: checks. Orange: captures. One of these, or a threat, wins.');
    });
    p.append(scanBtn, h('div', { class: 'v-desc' }, 'Try to find it yourself first; the scan is there if you are stuck.'));
    V.t0 = now();
    V.onMove = m => {
      V.onMove = null; scanBtn.remove();
      const after = new C.Position(pos.fen()); after.make(m);
      show(after, { flipped: me === C.BLACK, lastMove: [C.mFrom(m), C.mTo(m)] });
      busy('Checking your move...');
      later(() => {
        let ok = m === x.t1;
        if (!ok) { const base = evalFor(pos, 180); const r = moveLoss(pos, m, base); ok = r.loss <= 60 && r.mine >= 200; }
        score(ok);
        const best = san(pos, x.t1);
        feedback(ok, ok ? `<b>Well spotted.</b> ${san(pos, m)} wins${scanned ? ' (next time, try before scanning)' : ''}.`
          : `<b>Missed it.</b> The winning move was <b>${best}</b> (green arrow).`);
        if (!ok) ctx.bv.arrows([[C.mFrom(x.t1), C.mTo(x.t1), 'green']]);
        endPosition(); nextBtn();
      });
    };
  }

  // Explain a losing move accurately: is the moved piece itself lost, was something else already
  // under attack, or did the player skip a tactic of their own?
  function whyBad(pos, mv, after, r, base) {
    const reply = r.reply, me = pos.turn;
    const replySan = reply ? san(after, reply) : '';
    const pieceAt = (p, q) => PNAME[p.board[q] & 7] || 'piece';
    if (base.best && base.score > 200 && r.mine < base.score - 200 && C.mTo(base.best) !== C.mTo(mv))
      return `<b>You had something much better:</b> <b>${san(pos, base.best)}</b>. Before improving a piece, always check for your own checks, captures and threats.`;
    if (reply && C.mTo(reply) === C.mTo(mv))
      return `<b>That square isn't safe.</b> Your ${pieceAt(after, C.mTo(mv))} on ${sqName(C.mTo(mv))} can be taken: <b>${replySan}</b>. Check what attacks a square before you move there.`;
    if (reply && after.board[C.mTo(reply)] && ((after.board[C.mTo(reply)] >> 3) & 1) === me) {
      const tq = C.mTo(reply), what = `${pieceAt(after, tq)} on ${sqName(tq)}`;
      // was it already attacked before this move?
      // was it really losable before the move? (opponent with a free move wins material by taking there)
      const q = passMove(pos);
      let already = false;
      if (q) { const t = evalFor(q, 150); already = t.best && C.mTo(t.best) === tq && -t.score < base.score - 80; }
      if (already) return `<b>Your ${what} was already hanging</b>, and this move doesn't help it. They answer <b>${replySan}</b>. Before improving a piece, check what of yours is loose.`;
      const movedWasDefender = C.mFrom(mv) !== tq && pos.board[tq];
      return movedWasDefender
        ? `<b>This move takes away the protection of your ${what}.</b> They answer <b>${replySan}</b>. Before moving a piece or pawn, check what it was defending.`
        : `<b>This move leaves your ${what} unprotected.</b> They answer <b>${replySan}</b>.`;
    }
    return `<b>This move allows ${replySan || 'a strong reply'}.</b> Run the blunder check before moving.`;
  }

  // ---------------------------------------------------------------- 7. your worst piece
  // Round flow: (1) tap your least active piece, (2) improve it, either by moving it to a better square
  // or by a move that frees it (a pawn push that opens its diagonal, castling, moving a piece out of
  // its way). Positions are real-game middlegame positions that are quiet (nothing hanging, no tactic)
  // and where the worst piece CAN be improved by a safe move. That is checked before the position is shown.
  const squaresOf = (pos, s) => pos.legalMoves().filter(m => C.mFrom(m) === s).length;
  function myPieces(pos) {
    return Array.from(pos.board).map((p, s) => (p && ((p >> 3) & 1) === pos.turn && MAXMOB[p & 7] ? s : -1)).filter(s => s >= 0);
  }
  // how many squares the piece on `sq` can reach after move m (counted with us to move again)
  function squaresAfter(pos, m, sq) {
    const after = new C.Position(pos.fen()); after.make(m);
    const q = passMove(after);
    if (!q) return null;
    const at = C.mFrom(m) === sq ? C.mTo(m) : sq;
    if (!q.board[at]) return null;                 // the piece was captured or moved away
    return squaresOf(q, at);
  }
  // all moves that give the piece on `sq` at least 2 more squares, best first
  function improvingMoves(pos, sq) {
    const now0 = squaresOf(pos, sq);
    const out = [];
    for (const m of pos.legalMoves()) {
      const n = squaresAfter(pos, m, sq);
      if (n != null && n - now0 >= 2) out.push({ m, from: now0, to: n, gain: n - now0, self: C.mFrom(m) === sq });
    }
    return out.sort((a, b) => b.gain - a.gain);
  }
  function quietPosition() {
    for (let t = 0; t < 24; t++) {
      const x = puzzlePositions(o => {
        const pos = o.p0;
        const moveNo = +(pos.fen().split(' ')[5] || 1);
        return moveNo >= 10 && !pos.inCheck() && pos.board.filter(Boolean).length >= 16 && myPieces(pos).length >= 3;
      });
      if (!x) continue;
      const pos = x.p0;
      const pieces = myPieces(pos);
      const mob = Object.fromEntries(pieces.map(q => [q, squaresOf(pos, q) / MAXMOB[pos.board[q] & 7]]));
      const low = Math.min(...pieces.map(q => mob[q]));
      const worst = pieces.filter(q => mob[q] <= low + 0.001);
      // cheap test first: some move must free one of the worst pieces
      const cands = worst.map(q => ({ q, list: improvingMoves(pos, q) })).filter(c => c.list.length);
      if (!cands.length) continue;
      // then the engine: quiet position, and at least one improving move that is safe
      const base = evalFor(pos, 130);
      if (Math.abs(base.score) > 250) continue;
      if (base.best && pos.board[C.mTo(base.best)] && base.score > 120) continue;
      const pq = passMove(pos);
      if (!pq || -evalFor(pq, 140).score < base.score - 70) continue;          // nothing of ours may be hanging
      for (const c of cands) {
        const safe = [];
        for (const im of c.list.slice(0, 6)) {
          const r = moveLoss(pos, im.m, base);
          if (r.loss <= 90) safe.push(im);
          if (safe.length >= 3) break;
        }
        if (safe.length) return { pos, pieces, mob, low, worst, target: c.q, good: safe, base };
      }
    }
    return null;
  }

  function worstQ() {
    panelTop('Which is your least active piece?', 'Finding a middlegame position from a real game...');
    later(() => {
      const w = quietPosition();
      if (!w) { feedback(null, 'Could not find a suitable position. Try again.'); return nextBtn('Try again'); }
      worstStart(w);
    });
  }
  function worstStart(w) {
    if (!V) return;
    const { pos, pieces, mob, low, base } = w, me = pos.turn;
    V.w = w;
    const cnt = q => squaresOf(pos, q);
    const nameOf = q => `${PNAME[pos.board[q] & 7]} on ${sqName(q)}`;
    show(pos, { flipped: me === C.BLACK });
    panelTop('Which is your least active piece?', `You are ${me ? 'Black' : 'White'}. Not counting pawns and the king, which piece is doing the least? Count the squares each one can move to.`);
    V.t0 = now();
    V.onTap = s => {
      if (!pieces.includes(s)) return;
      V.onTap = null;
      const ok = mob[s] <= low + 0.12;
      score(ok);
      // which piece do we improve? the player's pick if it is one of the worst and can be improved
      let target = w.target, good = w.good;
      if (ok && s !== target) {
        const mine = improvingMoves(pos, s);
        if (mine.length) { target = s; good = mine.slice(0, 3); }
      }
      V.target = target; V.good = good;
      const marks = {}; w.worst.forEach(q => { marks[q] = 'good'; }); if (!ok) marks[s] = 'bad';
      ctx.bv.marks(marks);
      feedback(ok, (ok ? `<b>Yes.</b> The ${nameOf(s)} can only move to ${cnt(s)} square${cnt(s) === 1 ? '' : 's'}.`
        : `<b>Not quite.</b> The ${nameOf(target)} is doing less: it can only move to ${cnt(target)} square${cnt(target) === 1 ? '' : 's'}.`) +
        ` <br><br><b>Now improve the ${nameOf(target)}.</b> Move it to a better square, <i>or</i> make a move that frees it: push a pawn out of its way, castle, or move a piece that blocks it.`);
      // part 2: improve it (any of our moves is allowed)
      show(pos, { flipped: me === C.BLACK, interactive: me, marks: { [target]: 'hint' } });
      const hintBtn = VGUI.button('Hint', () => {
        const im = good[0];
        feedback(null, im.self ? `Hint: the ${nameOf(target)} itself has a better square.` : `Hint: something is in the ${PNAME[pos.board[target] & 7]}'s way. Which pawn or piece could move?`);
      });
      ctx.panel.append(hintBtn);
      V.t0 = now();
      V.onMove = mv => {
        V.onMove = null; hintBtn.remove();
        const after = new C.Position(pos.fen()); after.make(mv);
        show(after, { flipped: me === C.BLACK, lastMove: [C.mFrom(mv), C.mTo(mv)] });
        busy('Checking...');
        later(() => {
          const before = cnt(target);
          const n = squaresAfter(pos, mv, target);
          const r = moveLoss(pos, mv, base);
          const gain = n == null ? 0 : n - before;
          const okMove = gain >= 1 && r.loss <= 120;
          const small = okMove && gain === 1 && good[0].gain > 1;
          score(okMove);
          const pname = PNAME[pos.board[target] & 7];
          const explain = im => {
            const sanM = san(pos, im.m);
            if (im.self) return `<b>${sanM}</b>: the ${pname} goes from ${sqName(target)} to ${sqName(C.mTo(im.m))} and reaches ${im.to} squares instead of ${im.from}.`;
            if (C.mFlags(im.m) & C.F_CASTLE) return `<b>${sanM}</b>: castling brings the ${pname} towards the center (${im.from} → ${im.to} squares).`;
            return `<b>${sanM}</b>: moves the ${PNAME[pos.board[C.mFrom(im.m)] & 7]} on ${sqName(C.mFrom(im.m))} out of the way, so your ${pname} on ${sqName(target)} goes from ${im.from} to ${im.to} squares.`;
          };
          let txt;
          if (small) {
            txt = `<b>That helps a little</b> (${before} → ${n} squares), but you can do more.`;
          } else if (okMove) {
            txt = C.mFrom(mv) === target
              ? `<b>Better.</b> On ${sqName(C.mTo(mv))} the ${pname} reaches ${n} squares instead of ${before}.`
              : `<b>Nice, that frees it.</b> The ${pname} on ${sqName(target)} now reaches ${n} squares instead of ${before}.`;
          } else if (r.loss > 120) {
            txt = whyBad(pos, mv, after, r, base);
          } else {
            txt = `<b>That doesn't help the ${pname} much</b> (${before} → ${n == null ? before : n} squares).`;
          }
          if (!okMove || C.mFrom(mv) !== C.mFrom(good[0].m) || C.mTo(mv) !== C.mTo(good[0].m)) {
            const show3 = good.filter(im => im.m !== mv).slice(0, okMove && !small ? 1 : 3);
            if (show3.length) txt += `<br><br>${okMove && !small ? 'Another good option' : 'Moves that do more'}:<br>` + show3.map(explain).join('<br>');
            ctx.bv.arrows(show3.map(im => [C.mFrom(im.m), C.mTo(im.m), 'green']).concat(!okMove && r.loss > 120 && r.reply ? [[C.mFrom(r.reply), C.mTo(r.reply), 'red']] : []));
            if (show3.length) ctx.bv.marks({ [C.mFrom(mv) === target ? C.mTo(mv) : target]: 'hint' });
          }
          feedback(okMove, txt);
          endPosition(); nextBtn();
        });
      };
    };
  }

  function onMove(m) { if (V && V.onMove && !V.locked) V.onMove(m); }

  window.ThinkCourse = { LEVELS, renderHub, helpers: { puzzlePositions, passMove, evalFor, moveLoss }, start: (id, c) => start(id, c), stop, onMove, active: () => !!V,
    _tap: q => { if (V && V.onTap) V.onTap(q); }, _target: () => (V ? V.target : -1),
    _worst: () => (V && V.w ? { worst: V.w.worst, fen: V.w.pos.fen(), good: (V.good || V.w.good).map(x => C.moveToUci(x.m)) } : null),
    debug: () => (V ? { fen: ctx.bv.pos && ctx.bv.pos.fen ? ctx.bv.pos.fen() : null, kind: V.lv.kind, i: V.i, ok: V.ok, results: V.results.length, tap: !!V.onTap, move: !!V.onMove, locked: V.locked,
      fen: ctx.bv.pos && ctx.bv.pos.fen ? ctx.bv.pos.fen() : null, flipped: ctx.bv.flipped } : null) };
})();
