/* puzzles.js — the Puzzles page: rated tactics, themes, hints and solutions. */
(function () {
  'use strict';
  const C = window.Chess;
  const { h } = VGUI;
  const $ = id => document.getElementById(id);
  const KEY = 'checkmate.puzzles.v1';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const st = Object.assign({ rating: 1000, solved: 0, failed: 0, streak: 0, best: 0, history: [], done: {} }, load());
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* ignore */ } };

  const THEMES = [
    ['all', 'All puzzles'], ['openingTrap', 'Opening traps'], ['mateIn1', 'Mate in 1'], ['mateIn2', 'Mate in 2'], ['mateIn3', 'Mate in 3+'],
    ['fork', 'Forks'], ['hangingPiece', 'Hanging pieces'], ['sacrifice', 'Sacrifices'], ['promotion', 'Promotion'], ['famousGame', 'Famous games'],
  ];
  const THEME_NAMES = {
    mate: 'Checkmate', mateIn1: 'Mate in 1', mateIn2: 'Mate in 2', mateIn3: 'Mate in 3', mateIn4: 'Mate in 4', fork: 'Fork', hangingPiece: 'Hanging piece',
    sacrifice: 'Sacrifice', promotion: 'Promotion', advantage: 'Win material', openingTrap: 'Opening trap', famousGame: 'Famous game',
    smotheredMate: 'Smothered mate', backRankMate: 'Back-rank mate', anastasiaMate: "Anastasia's mate", trappedPiece: 'Trapped piece',
    attackingKing: 'King attack', oneMove: 'One move', short: 'Short', long: 'Long',
  };

  const ALL = (window.PUZZLES || []).map((p, i) => Object.assign({ id: p.id || 'p' + (i + 1) }, p));
  let bv = null, cur = null, pos = null, idx = 0, solver = 0, failed = false, hinted = false, finished = false, locked = false, theme = 'all', mounted = false, lastDelta = null;

  const matchTheme = (p, t) => t === 'all' || (t === 'mateIn3' ? p.themes.some(x => /^mateIn[3-9]$/.test(x)) : p.themes.includes(t));

  function mount() {
    if (mounted) return;
    mounted = true;
    bv = new BoardView($('pzBoard'), { C, onMove });
    renderPanel();
  }

  function pick(target) {
    const pool = ALL.filter(p => matchTheme(p, theme));
    if (!pool.length) return null;
    const fresh = pool.filter(p => !st.done[p.id]);
    const list = (fresh.length ? fresh : pool).slice().sort((a, b) => Math.abs(a.rating - target) - Math.abs(b.rating - target));
    const top = list.slice(0, Math.min(6, list.length));
    return top[Math.floor(Math.random() * top.length)];
  }

  function open(p) {
    mount();
    cur = p || pick(st.rating);
    if (!cur) { setStatus('No puzzles for this theme yet.'); return; }
    pos = new C.Position(cur.fen);
    failed = false; hinted = false; finished = false; locked = true; lastDelta = null;
    const setup = !cur.noSetup;
    solver = setup ? pos.turn ^ 1 : pos.turn;
    idx = setup ? 1 : 0;
    bv.set(pos, { flipped: solver === C.BLACK, interactive: null });
    bv.arrows([]); bv.marks({});
    renderPanel();
    setStatus(setup ? 'Watch your opponent\'s move...' : '');
    if (setup) {
      setTimeout(() => {
        if (cur !== p && p) return;
        const m = pos.uciToMove(cur.moves[0]);
        pos.make(m);
        bv.set(pos, { lastMove: [C.mFrom(m), C.mTo(m)], interactive: solver, animate: [C.mFrom(m), C.mTo(m)] });
        locked = false;
        setStatus(`Your turn. Find the best move for ${solver === C.WHITE ? 'White' : 'Black'}.`);
      }, 700);
    } else {
      bv.set(pos, { interactive: solver });
      locked = false;
      setStatus(`Your turn. Find the best move for ${solver === C.WHITE ? 'White' : 'Black'}.`);
    }
  }

  const isMatePuzzle = () => cur.themes.includes('mate');
  function givesMate(m) { pos.make(m); const r = pos.inCheck() && pos.legalMoves().length === 0; pos.unmake(); return r; }

  function onMove(m, animate) {
    if (locked || finished) return;
    const uci = C.moveToUci(m);
    const expected = cur.moves[idx];
    const correct = uci === expected || (isMatePuzzle() && givesMate(m));
    pos.make(m);
    bv.set(pos, { lastMove: [C.mFrom(m), C.mTo(m)], interactive: null, animate: animate ? [C.mFrom(m), C.mTo(m)] : null });
    if (!correct) {
      bv.marks({ [C.mTo(m)]: 'bad' });
      if (!failed) { failed = true; rate(false); }
      setStatus('Not the best move. Try again, or see the solution.', 'bad');
      sfx(false);
      locked = true;
      setTimeout(() => { pos.unmake(); bv.set(pos, { lastMove: null, interactive: solver }); bv.marks({}); locked = false; }, 700);
      renderPanel();
      return;
    }
    bv.marks({ [C.mTo(m)]: 'good' });
    sfx(true);
    if (givesMate(m) === false && pos.inCheck() && pos.legalMoves().length === 0) { /* unreachable */ }
    if (pos.legalMoves().length === 0 || idx + 1 >= cur.moves.length) return solved();
    setStatus('Correct! Keep going.', 'good');
    locked = true;
    setTimeout(() => {
      const r = pos.uciToMove(cur.moves[idx + 1]);
      pos.make(r);
      idx += 2;
      bv.set(pos, { lastMove: [C.mFrom(r), C.mTo(r)], interactive: solver, animate: [C.mFrom(r), C.mTo(r)] });
      bv.marks({});
      locked = false;
      if (idx >= cur.moves.length) solved();
      else setStatus('Correct! Now find the next move.', 'good');
    }, 500);
  }

  function solved() {
    finished = true; locked = true;
    bv.set(pos, { lastMove: bv.lastMove, interactive: null });
    if (!failed) rate(true);
    st.done[cur.id] = failed ? 'f' : 's';
    save();
    const msg = failed ? 'Puzzle complete.' : hinted ? 'Solved with a hint.' : 'Solved!';
    setStatus(msg + (lastDelta != null && lastDelta !== 0 ? `  Rating ${lastDelta > 0 ? '+' : ''}${lastDelta}` : ''), failed ? '' : 'good');
    renderPanel();
  }

  function rate(win) {
    if (hinted && win) { lastDelta = 0; record(true); return; }
    const K = (st.solved + st.failed) < 20 ? 40 : 20;
    const exp = 1 / (1 + Math.pow(10, (cur.rating - st.rating) / 400));
    lastDelta = Math.round(K * ((win ? 1 : 0) - exp));
    st.rating = Math.max(100, st.rating + lastDelta);
    record(win);
  }
  function record(win) {
    if (win) { st.solved++; st.streak++; st.best = Math.max(st.best, st.streak); } else { st.failed++; st.streak = 0; }
    st.history.unshift(win ? 1 : 0);
    st.history = st.history.slice(0, 14);
    save();
  }

  function hint() {
    if (finished || locked || !cur) return;
    hinted = true;
    const m = pos.uciToMove(cur.moves[idx]);
    if (m) bv.marks({ [C.mFrom(m)]: 'hint' });
    setStatus('Hint: move the highlighted piece.');
  }

  function solution() {
    if (!cur || finished) return;
    if (!failed) { failed = true; rate(false); }
    locked = true;
    const playNext = () => {
      if (idx >= cur.moves.length) { finished = true; setStatus('That was the solution. Try the next puzzle!'); renderPanel(); return; }
      const m = pos.uciToMove(cur.moves[idx]);
      pos.make(m);
      bv.set(pos, { lastMove: [C.mFrom(m), C.mTo(m)], interactive: null, animate: [C.mFrom(m), C.mTo(m)] });
      bv.arrows([]);
      idx++;
      setTimeout(playNext, 700);
    };
    playNext();
    renderPanel();
  }

  function sfx(good) {
    if (!Settings.get('sound')) return;
    try {
      const a = window.__actx || (window.__actx = new (window.AudioContext || window.webkitAudioContext)());
      const o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
      o.frequency.value = good ? 660 : 200; o.type = 'triangle';
      g.gain.setValueAtTime(0.12 * Settings.get('volume') / 70, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
      o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + 0.15);
    } catch (e) { /* no audio */ }
  }

  function setStatus(text, kind) {
    const el = $('pzStatus');
    if (!el) return;
    el.textContent = text;
    el.className = 'status' + (kind === 'good' ? ' good' : kind === 'bad' ? ' check' : '');
  }

  function renderPanel() {
    const panel = $('pzPanel');
    const keepStatus = $('pzStatus') ? [$('pzStatus').textContent, $('pzStatus').className] : null;
    panel.innerHTML = '';
    const sel = VGUI.select(THEMES, theme, v => { theme = v; open(); });
    panel.append(
      h('div', { class: 'pz-top' },
        h('div', {}, h('div', { class: 'ph' }, 'Puzzles'), h('div', { class: 'pz-rating' }, String(st.rating)), h('div', { class: 'elo' }, 'Puzzle rating')),
        h('div', { class: 'pz-streak' }, h('b', {}, String(st.streak)), h('span', {}, 'streak'), h('small', {}, `best ${st.best}`))),
      VGUI.row('Theme', sel));
    if (cur) {
      const title = cur.title || `Puzzle #${cur.id.replace(/^p/, '')}`;
      const showRating = finished || failed;
      panel.append(h('div', { class: 'pz-card v-inset' },
        h('div', { class: 'pz-title' }, title, h('span', { class: 'elo' }, showRating ? `  ${cur.rating}` : '  (rating hidden)')),
        h('div', { class: 'chips' }, ...cur.themes.filter(t => !['oneMove', 'short', 'long', 'mate'].includes(t)).map(t => h('span', { class: 'chip' }, THEME_NAMES[t] || t))),
        cur.opening ? h('div', { class: 'v-desc' }, 'From: ' + cur.opening) : null,
        cur.story ? h('p', { class: 'pz-story' }, cur.story) : null));
    }
    panel.append(h('div', { class: 'status', id: 'pzStatus' }));
    const grid = h('div', { class: 'btn-grid' },
      VGUI.button('Hint', hint), VGUI.button('Solution', solution), VGUI.button('Retry', () => cur && open(cur)),
      VGUI.button(finished ? 'Next puzzle' : 'Skip', () => open(), finished ? 'primary' : ''));
    grid.style.gridTemplateColumns = 'repeat(2, 1fr)';
    panel.append(grid);
    panel.append(h('div', { class: 'ph small', style: { marginTop: '6px' } }, 'Recent'),
      h('div', { class: 'pz-dots' }, ...st.history.map(x => h('i', { class: x ? 'ok' : 'no' }))),
      h('div', { class: 'v-desc' }, `${st.solved} solved · ${st.failed} failed · ${ALL.length} puzzles in the set`));
    if (keepStatus) { $('pzStatus').textContent = keepStatus[0]; $('pzStatus').className = keepStatus[1]; }
  }

  window.PuzzlesPage = {
    show() { mount(); if (!cur) open(); else { bv.render(); renderPanel(); } },
    openPuzzle(p) { mount(); open(p); },
    find: pred => ALL.filter(pred),
    all: ALL,
    admin: {
      get: () => st,
      set(patch) { Object.assign(st, patch); save(); if (mounted) renderPanel(); },
      reset() { Object.assign(st, { solved: 0, failed: 0, streak: 0, best: 0, history: [], done: {} }); save(); if (mounted) renderPanel(); },
      setRatingIfNew(r) { if (st.solved + st.failed === 0) { st.rating = r; save(); if (mounted) renderPanel(); } },
    },
  };
})();
