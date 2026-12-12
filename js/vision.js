/*
 * vision.js — "Board Vision", a course on the Learn page.
 * Goal: when you hear or read a square ("e5") or a move ("knight to f3") you see it on the board at once,
 * from either side, and eventually without seeing the board at all (blindfold chess).
 *
 * Runs inside the Learn page's lesson view: learn.js passes in its board (BoardView), side panel and a
 * small store for progress (saved with the rest of Learn progress, so it syncs with Google sign-in).
 */
(function () {
  'use strict';
  const C = window.Chess;
  const { h } = VGUI;
  const FILES = 'abcdefgh';
  const sqName = s => FILES[s & 7] + (8 - (s >> 3));
  const sqIdx = n => C.sqIndex(n);
  const isDark = s => (((s >> 3) + (s & 7)) & 1) === 1;
  const rnd = n => Math.floor(Math.random() * n);
  const pick = a => a[rnd(a.length)];
  const now = () => performance.now();
  const PNAME = { K: 'King', Q: 'Queen', R: 'Rook', B: 'Bishop', N: 'Knight', P: 'Pawn' };
  const TYPE = ' PNBRQK';
  // an empty board for the square drills (BoardView only needs these few members)
  const EMPTY = { board: new Array(64).fill(0), inCheck: () => false, legalMoves: () => [], turn: 0, kingSq: [-1, -1] };

  const LEVELS = [
    { id: 'intro', n: 1, title: 'Meet the board', kind: 'intro', blurb: 'Files, ranks, square names, and the landmarks strong players use to find their way.' },
    { id: 'find', n: 2, title: 'Find the square', kind: 'find', rounds: 20, fast: 3000, blurb: 'A square is called out. Tap it. The coordinates fade away after the first few.' },
    { id: 'name', n: 3, title: 'Name the square', kind: 'name', rounds: 20, fast: 4000, blurb: 'A square lights up. Say which one it is.' },
    { id: 'flip', n: 4, title: "Black's view", kind: 'flip', rounds: 20, fast: 4500, blurb: 'The same two skills with the board turned around, the way Black sees it.' },
    { id: 'color', n: 5, title: 'Light or dark?', kind: 'color', rounds: 20, fast: 3000, blurb: 'No board to look at. Picture the square in your head and say its colour.' },
    { id: 'call', n: 6, title: 'Call the move', kind: 'call', rounds: 12, fast: 7000, blurb: 'A piece moves on a board with no coordinates. Name the move: "knight to f3".' },
    { id: 'play', n: 7, title: 'Play the call', kind: 'play', rounds: 12, fast: 7000, blurb: 'A move is called out. Play it on the board. Try it with your eyes on the board, not the text.' },
    { id: 'memory', n: 8, title: 'Blindfold memory', kind: 'memory', rounds: 12, fast: 6000, blurb: 'Study a position. The pieces vanish. Answer questions about it from memory.' },
  ];
  const LEVEL = Object.fromEntries(LEVELS.map(l => [l.id, l]));

  let ctx = null;   // { bv, panel, boardEl, store, back }
  let V = null;     // the running drill

  // ---------------------------------------------------------------- progress
  const rec = id => (ctx && ctx.store.get('bv:' + id)) || null;
  const starsFor = (lv, acc, avg) => acc >= 0.9 && avg <= lv.fast ? 3 : acc >= 0.8 ? 2 : acc >= 0.6 ? 1 : 0;
  const voiceOn = () => (ctx ? ctx.store.get('bv:voice') !== false : true) && Speech.canSpeak;
  const sayIt = text => { if (voiceOn()) Speech.say(text); };
  const pieceSet = () => Settings.get('pieces');
  const pieceImg = (color, t) => h('img', { src: Pieces.pieceURI(pieceSet(), color, t), alt: '' });
  const starRow = n => h('span', { class: 'vz-stars' }, ...[0, 1, 2].map(i => h('i', { class: i < n ? 'on' : '' }, '★')));

  // ---------------------------------------------------------------- hub (a tab on the Learn page)
  function renderHub(page, api) {
    const store = api.store;
    const earned = LEVELS.reduce((n, l) => n + (l.kind === 'intro' ? (store.get('bv:intro') ? 3 : 0) : ((store.get('bv:' + l.id) || {}).stars || 0)), 0);
    const max = LEVELS.length * 3;
    const voice = store.get('bv:voice') !== false;
    page.append(
      h('div', { class: 'vz-hub-head' },
        h('div', {},
          h('p', { class: 'vz-lead' }, 'Learn the board so well that a square name like ', h('b', {}, 'e5'), ' or a call like ', h('b', {}, '"knight to f3"'),
            ' is instant, from White\'s side and Black\'s. It makes following games, reading chess books and playing fast much easier, and it is the first step to playing blindfold.'),
          h('div', { class: 'vz-opts' },
            Speech.canSpeak
              ? VGUI.checkbox('Read squares and moves aloud', voice, v => { store.set('bv:voice', v); if (v) Speech.say('E 4'); }, 'Hearing the names is the point of the course. Turn your sound on.')
              : h('div', { class: 'v-desc' }, 'This browser cannot read text aloud, so the drills show the names as text only.'),
            Speech.canListen ? h('div', { class: 'v-desc' }, 'Your browser also supports answering out loud: look for the microphone button in "Call the move".') : null)),
        h('div', { class: 'learn-progress v-panel vz-prog' }, h('b', {}, `${earned} / ${max}`), h('span', {}, 'stars earned'),
          h('div', { class: 'bar' }, h('i', { style: { width: (earned / max * 100) + '%' } })))));
    const grid = h('div', { class: 'vz-levels' });
    LEVELS.forEach(lv => {
      const r = store.get('bv:' + lv.id);
      const done = lv.kind === 'intro' ? !!r : r && r.stars > 0;
      const stats = lv.kind === 'intro' ? (r ? 'Completed' : '8 short steps')
        : r ? `Best: ${Math.round(r.acc * 100)}% correct, ${(r.avg / 1000).toFixed(1)}s per answer` : `${lv.rounds} questions`;
      grid.append(h('div', { class: 'vz-level v-inset' + (done ? ' done' : '') },
        h('div', { class: 'vz-num' }, String(lv.n).padStart(2, '0')),
        h('div', { class: 'vz-body' },
          h('div', { class: 'vz-title' }, lv.title, lv.kind === 'intro' ? (r ? h('span', { class: 'chip done' }, '✓') : null) : starRow(r ? r.stars : 0)),
          h('div', { class: 'v-desc' }, lv.blurb),
          h('div', { class: 'vz-stat' }, stats)),
        VGUI.button(r ? 'Again' : 'Start', () => api.start(lv.id), r ? '' : 'primary')));
    });
    // the finale: a real game, blindfolded
    grid.append(h('div', { class: 'vz-level v-inset vz-final' },
      h('div', { class: 'vz-num' }, '09'),
      h('div', { class: 'vz-body' },
        h('div', { class: 'vz-title' }, 'Blindfold game'),
        h('div', { class: 'v-desc' }, 'Play a bot with invisible pieces. Its moves are read aloud. Play yours by tapping squares, typing ("Nf3") or saying them. A Peek button shows the pieces if you get lost.'),
        h('div', { class: 'vz-stat' }, 'Tip: start against Sam or Ana with no timer.')),
      VGUI.button('Set up a game', () => { if (window.App && App.playBlindfold) App.playBlindfold(); }, 'primary')));
    page.append(grid);
    page.append(h('p', { class: 'v-desc vz-foot' }, 'Stars: one for 60% correct, two for 80%, three for 90% and quick answers. Short daily sessions work better than long ones.'));
  }

  // ---------------------------------------------------------------- running a drill
  function start(id, c) {
    stop();
    ctx = c;
    const lv = LEVEL[id];
    V = { lv, i: 0, ok: 0, results: [], times: [], locked: false, flipped: false };
    installHooks();
    setBoard({ coords: 'on' });
    if (lv.kind === 'intro') introStart();
    else next();
  }

  function stop() {
    if (V && V.timer) clearTimeout(V.timer);
    if (V && V.tick) clearInterval(V.tick);
    if (V && V.stopListen) V.stopListen();
    if (ctx) ctx.boardEl.classList.remove('vz', 'vz-nocoords', 'vz-dimcoords', 'vz-mono', 'vz-hide');
    Speech.stop();
    V = null;
  }

  let hooked = false;
  function installHooks() {
    if (hooked) return;
    hooked = true;
    // tapping any square (the board's own handler only reacts to pieces you can move)
    ctx.boardEl.addEventListener('pointerdown', e => {
      if (!V || !V.onTap || V.locked) return;
      const s = ctx.bv.sqFromPoint(e.clientX, e.clientY);
      if (s < 0) return;
      e.stopPropagation(); e.preventDefault();
      V.onTap(s);
    }, true);
    document.addEventListener('keydown', e => {
      if (!V || !V.onKey || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (V.onKey(e.key)) e.preventDefault();
    });
  }

  // board look: coords 'on' | 'dim' | 'off'; mono hides square colours; hide hides pieces
  function setBoard(o) {
    const el = ctx.boardEl;
    el.classList.add('vz');
    el.classList.toggle('vz-nocoords', o.coords === 'off');
    el.classList.toggle('vz-dimcoords', o.coords === 'dim');
    el.classList.toggle('vz-mono', !!o.mono);
    el.classList.toggle('vz-hide', !!o.hide);
  }
  function showEmpty(flipped, marks) {
    ctx.bv.set(EMPTY, { flipped: !!flipped, interactive: null });
    ctx.bv.arrows([]);
    ctx.bv.marks(marks || {});
  }
  // write a square's name on it (feedback)
  function label(s, text, cls) {
    const cell = ctx.bv.sqEls[ctx.bv.disp(s)];
    if (cell) cell.append(h('div', { class: 'vz-label ' + (cls || '') }, text || sqName(s)));
  }

  // ---------------------------------------------------------------- panel
  function panelTop(prompt, sub) {
    const p = ctx.panel;
    p.innerHTML = '';
    const lv = V.lv;
    p.append(
      h('div', { class: 'crumb' }, h('button', { class: 'link', onclick: () => { VGUI.UI.click(); quit(); } }, '‹ Board vision')),
      h('div', { class: 'pz-top' },
        h('div', {}, h('div', { class: 'ln-title' }, lv.title), h('div', { class: 'elo' }, lv.rounds ? `Question ${Math.min(V.i + 1, lv.rounds)} of ${lv.rounds}` : '')),
        lv.rounds ? h('div', { class: 'pz-streak' }, h('b', {}, String(V.ok)), h('span', {}, 'correct')) : null),
      ...(lv.rounds ? [h('div', { class: 'pz-dots' }, ...V.results.map(r => h('i', { class: r ? 'ok' : 'no' })))] : []));
    if (prompt != null) {
      const box = h('div', { class: 'vz-prompt v-inset' }, h('div', { class: 'vz-big' }, prompt), sub ? h('div', { class: 'vz-sub' }, sub) : null);
      p.append(box);
    }
    V.fb = h('div', { class: 'vz-feedback' });
    p.append(V.fb);
    return p;
  }
  const repeatBtn = text => (Speech.canSpeak ? h('button', { class: 'vz-say', title: 'Say it again', onclick: () => { VGUI.UI.click(); Speech.say(text); }, html: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none"/></svg>' }) : null);
  function feedback(ok, html) {
    V.fb.className = 'vz-feedback ' + (ok ? 'good' : 'bad');
    V.fb.innerHTML = html;
  }
  function quit() { stop(); if (ctx) ctx.back(); }

  // record an answer and move on
  function score(ok, wait) {
    const t = now() - V.t0;
    V.results.push(ok); V.times.push(t);
    if (ok) V.ok++;
    V.i++;
    V.locked = true;
    V.timer = setTimeout(() => { if (!V) return; V.locked = false; if (V.i >= V.lv.rounds) finish(); else next(); }, wait != null ? wait : ok ? 650 : 1700);
  }

  function next() {
    V.onTap = null; V.onKey = null; V.onMove = null;
    if (V.revealNext && V.mem) {
      // blindfold memory: show the whole position again after the last question about it
      V.revealNext = false;
      setBoard({ coords: 'off' });
      ctx.bv.set(V.mem.pos, { flipped: false, interactive: null }); ctx.bv.marks({});
      panelTop(null);
      feedback(true, 'Here is the position again.');
      V.locked = true;
      V.timer = setTimeout(() => { if (!V) return; V.locked = false; next(); }, 1800);
      return;
    }
    const k = V.lv.kind;
    if (k === 'find') findQ(false, V.i < 5 ? 'dim' : 'off');
    else if (k === 'name') nameQ(false);
    else if (k === 'flip') { if (V.i % 2 === 0) findQ(true, 'off'); else nameQ(true); }
    else if (k === 'color') colorQ();
    else if (k === 'call') callQ();
    else if (k === 'play') playQ();
    else if (k === 'memory') memoryQ();
  }

  function finish() {
    V.onTap = null; V.onKey = null;
    const lv = V.lv, n = V.results.length;
    const acc = V.ok / n, avg = V.times.reduce((a, b) => a + b, 0) / n;
    const stars = starsFor(lv, acc, avg);
    const prev = rec(lv.id);
    const best = { stars: Math.max(stars, prev ? prev.stars : 0), acc: Math.max(acc, prev ? prev.acc : 0), avg: prev ? Math.min(avg, prev.avg) : avg };
    ctx.store.set('bv:' + lv.id, best);
    const p = panelTop(null);
    const nextLv = LEVELS[LEVELS.indexOf(lv) + 1];
    const tip = stars === 3 ? 'Excellent. That one is automatic now.'
      : acc < 0.8 ? 'Take it slowly: accuracy first, speed comes on its own.'
        : `Nearly there: answer within ${(lv.fast / 1000).toFixed(0)} seconds on average for the third star.`;
    p.append(h('div', { class: 'vz-end v-inset' },
      h('div', { class: 'vz-end-stars' }, starRow(stars)),
      h('div', { class: 'vz-end-row' }, h('b', {}, `${Math.round(acc * 100)}%`), h('span', {}, 'correct')),
      h('div', { class: 'vz-end-row' }, h('b', {}, `${(avg / 1000).toFixed(1)}s`), h('span', {}, 'per answer')),
      h('p', {}, tip),
      prev ? h('div', { class: 'v-desc' }, `Your best: ${Math.round(best.acc * 100)}% · ${(best.avg / 1000).toFixed(1)}s`) : null));
    const g = h('div', { class: 'btn-grid' });
    g.style.gridTemplateColumns = '1fr 1fr';
    g.append(VGUI.button('Try again', () => start(lv.id, ctx), stars < 3 ? 'primary' : ''),
      nextLv ? VGUI.button(`Next: ${nextLv.title}`, () => start(nextLv.id, ctx), stars >= 1 ? 'primary' : '') : VGUI.button('Back to the course', quit, 'primary'));
    p.append(g);
    sayIt(stars === 3 ? 'Excellent.' : 'Done.');
  }

  // ---------------------------------------------------------------- 1. guided intro
  const INTRO = [
    { text: 'The board is a grid of 64 squares. <b>Files</b> are the columns, lettered <b>a to h</b> from White\'s left to right. Tap any square on the <b>e-file</b>.',
      check: s => (s & 7) === 4, show: s => fileMarks(4), say: 'Tap the E file' },
    { text: '<b>Ranks</b> are the rows, numbered <b>1 to 8</b> starting from White\'s side. Tap any square on the <b>4th rank</b>.',
      check: s => 8 - (s >> 3) === 4, show: () => rankMarks(4), say: 'Tap the fourth rank' },
    { text: 'A square\'s name is its file, then its rank. Where the e-file crosses the 4th rank is <b>e4</b>. Tap <b>e4</b>.',
      check: s => sqName(s) === 'e4', say: squareSay('e4') },
    { text: 'Landmark: <b>"light on the right"</b>. The corner square on White\'s right, <b>h1</b>, is always light, and <b>a1</b> is always dark. Tap <b>h1</b>.',
      check: s => sqName(s) === 'h1', say: squareSay('h1') },
    { text: 'White\'s king starts on <b>e1</b> and the queen on <b>d1</b>: <b>the queen goes on her own colour</b> (d1 is light). Tap <b>d1</b>.',
      check: s => sqName(s) === 'd1', say: squareSay('d1') },
    { text: 'The centre is <b>d4, e4, d5 and e5</b>. Most openings fight for these four squares. Tap <b>d5</b>.',
      check: s => sqName(s) === 'd5', say: squareSay('d5') },
    { text: 'Files <b>e to h</b> are the <b>kingside</b>, files <b>a to d</b> the <b>queenside</b>. Black\'s kingside knight starts on <b>g8</b>. Tap <b>g8</b>.',
      check: s => sqName(s) === 'g8', say: squareSay('g8') },
    { text: 'From <b>Black\'s side</b> everything turns around: a1 is now top right and the ranks count down the board. The names never change. Tap <b>e4</b> again, from Black\'s view.',
      check: s => sqName(s) === 'e4', flip: true, say: squareSay('e4') },
  ];
  function squareSay(n) { return 'Tap ' + Speech.squareWords(n); }
  function fileMarks(f) { const m = {}; for (let r = 0; r < 8; r++) m[r * 8 + f] = 'hint'; return m; }
  function rankMarks(rank) { const m = {}; for (let f = 0; f < 8; f++) m[(8 - rank) * 8 + f] = 'hint'; return m; }

  function introStart() { V.step = 0; introStep(); }
  function introStep() {
    const st = INTRO[V.step];
    setBoard({ coords: 'on' });
    showEmpty(!!st.flip);
    const p = panelTop(null);
    p.append(h('div', { class: 'elo' }, `Step ${V.step + 1} of ${INTRO.length}`),
      h('div', { class: 'ln-text v-inset', html: `<p>${st.text}</p>` }));
    V.fb = h('div', { class: 'vz-feedback' }); p.append(V.fb);
    sayIt(st.say);
    V.onTap = s => {
      if (st.check(s)) {
        V.locked = true;
        ctx.bv.marks(Object.assign(st.show ? st.show(s) : {}, { [s]: 'good' }));
        label(s);
        feedback(true, '<b>Correct.</b>');
        V.timer = setTimeout(() => {
          V.locked = false; V.step++;
          if (V.step < INTRO.length) introStep();
          else introDone();
        }, st.show ? 1400 : 800);
      } else {
        ctx.bv.marks({ [s]: 'bad' }); label(s, sqName(s), 'bad');
        feedback(false, `That is <b>${sqName(s)}</b>. Try again.`);
      }
    };
  }
  function introDone() {
    V.onTap = null;
    ctx.store.set('bv:intro', true);
    showEmpty(false);
    const p = panelTop(null);
    p.append(h('div', { class: 'ln-text v-inset', html:
      '<p><b>That\'s the whole system.</b> Every square has one name, whichever side you play.</p>' +
      '<p>Handy to remember:</p><ul><li><b>Light on the right</b>: h1 and a8 are light.</li><li><b>Queen on her colour</b>: d1 (light) and d8 (dark).</li>' +
      '<li>White\'s pieces start on ranks <b>1 and 2</b>, Black\'s on <b>7 and 8</b>.</li><li>A square is dark when its file number (a = 1 ... h = 8) plus its rank is <b>even</b>: e4 is 5 + 4 = 9, light.</li></ul>' +
      '<p>The drills that follow train these until they are automatic.</p>' }));
    const g = h('div', { class: 'btn-grid' }); g.style.gridTemplateColumns = '1fr 1fr';
    g.append(VGUI.button('Next: Find the square', () => start('find', ctx), 'primary'), VGUI.button('Back to the course', quit));
    p.append(g);
  }

  // ---------------------------------------------------------------- 2/4. find the square
  function randSquare() {
    let s;
    do { s = rnd(64); } while (V.last === s);
    V.last = s;
    return s;
  }
  function findQ(flipped, coords) {
    const target = randSquare();
    const name = sqName(target);
    V.target = target;
    setBoard({ coords });
    showEmpty(flipped);
    panelTop(name, flipped ? 'Tap this square. You are looking from Black\'s side.' : coords === 'dim' ? 'Tap this square. (The faint coordinates disappear after question 5.)' : 'Tap this square.');
    ctx.panel.querySelector('.vz-prompt').append(...[repeatBtn(Speech.squareWords(name))].filter(Boolean));
    sayIt(Speech.squareWords(name));
    V.t0 = now();
    V.onTap = s => {
      V.onTap = null;
      const ok = s === target;
      ctx.bv.marks(ok ? { [s]: 'good' } : { [s]: 'bad', [target]: 'good' });
      label(target, name, 'good');
      if (!ok) label(s, sqName(s), 'bad');
      feedback(ok, ok ? '<b>Correct.</b>' : `You tapped <b>${sqName(s)}</b>. <b>${name}</b> is marked in green.`);
      score(ok);
    };
  }

  // ---------------------------------------------------------------- 3/4. name the square
  function keypad(onPick, opts) {
    // files a-h, ranks 1-8; picks auto-submit when both are chosen
    const sel = { f: null, r: null };
    const shown = h('div', { class: 'vz-answer' }, '_ _');
    const update = () => { shown.textContent = `${sel.f || '_'} ${sel.r || '_'}`; };
    const row = (items, key) => h('div', { class: 'vz-keys' }, ...items.map(v => {
      const b = h('button', { class: 'v-btn vz-key', onclick: () => choose(key, v) }, v);
      b.dataset.k = key + v;
      return b;
    }));
    const wrap = h('div', { class: 'vz-pad' }, (opts && opts.extra) || null, shown, row([...FILES], 'f'), row(['1', '2', '3', '4', '5', '6', '7', '8'], 'r'));
    function choose(key, v) {
      VGUI.UI.click();
      sel[key] = v;
      wrap.querySelectorAll('.vz-key').forEach(b => b.classList.toggle('on', b.dataset.k === 'f' + sel.f || b.dataset.k === 'r' + sel.r));
      update();
      if (sel.f && sel.r) onPick(sel.f + sel.r, sel);
    }
    wrap.choose = choose;
    wrap.reset = () => { sel.f = sel.r = null; update(); wrap.querySelectorAll('.vz-key').forEach(b => b.classList.remove('on')); };
    return wrap;
  }

  function nameQ(flipped) {
    const target = randSquare();
    const name = sqName(target);
    V.target = target;
    setBoard({ coords: 'off' });
    showEmpty(flipped, { [target]: 'hint' });
    const p = panelTop('?', flipped ? 'Which square is lit? (Black\'s view)' : 'Which square is lit up in blue?');
    const pad = keypad(ans => {
      V.onKey = null;
      const ok = ans === name;
      ctx.bv.marks({ [target]: ok ? 'good' : 'bad' });
      label(target, name, ok ? 'good' : 'bad');
      p.querySelector('.vz-big').textContent = name;
      feedback(ok, ok ? '<b>Correct.</b>' : `You said <b>${ans}</b>. It is <b>${name}</b>.`);
      if (!ok) sayIt(Speech.squareWords(name));
      score(ok);
    });
    p.append(pad, h('div', { class: 'v-desc' }, 'Keyboard: type the letter, then the number.'));
    V.t0 = now();
    V.onKey = k => {
      k = k.toLowerCase();
      if (FILES.includes(k) && k.length === 1) { pad.choose('f', k); return true; }
      if (/^[1-8]$/.test(k)) { pad.choose('r', k); return true; }
      return false;
    };
  }

  // ---------------------------------------------------------------- 5. light or dark (no board)
  function colorQ() {
    const target = randSquare();
    const name = sqName(target);
    V.target = target;
    setBoard({ coords: 'off', mono: true });
    showEmpty(false);
    const p = panelTop(name, 'Picture it. Is this square light or dark?');
    p.querySelector('.vz-prompt').append(...[repeatBtn(Speech.squareWords(name))].filter(Boolean));
    sayIt(Speech.squareWords(name));
    const answer = dark => {
      if (V.locked) return;
      V.onKey = null;
      const ok = dark === isDark(target);
      // show the real board for a moment so the answer sticks
      setBoard({ coords: 'on' });
      ctx.bv.marks({ [target]: ok ? 'good' : 'bad' });
      label(target, name, ok ? 'good' : 'bad');
      const f = 'abcdefgh'.indexOf(name[0]) + 1, r = +name[1];
      feedback(ok, `${ok ? '<b>Correct.</b>' : '<b>Not quite.</b>'} ${name} is <b>${isDark(target) ? 'dark' : 'light'}</b>` +
        (ok ? '' : ` (${name[0]} = ${f}, plus ${r} = ${f + r}, ${(f + r) % 2 ? 'odd: light' : 'even: dark'}).`));
      score(ok, ok ? 750 : 2300);
    };
    const g = h('div', { class: 'btn-grid vz-lightdark' }); g.style.gridTemplateColumns = '1fr 1fr';
    g.append(h('button', { class: 'v-btn big vz-light', onclick: () => { VGUI.UI.click(); answer(false); } }, 'Light'),
      h('button', { class: 'v-btn big vz-dark', onclick: () => { VGUI.UI.click(); answer(true); } }, 'Dark'));
    p.append(g, h('div', { class: 'v-desc' }, 'Keyboard: L for light, D for dark. Trick: a1 is dark, and colours alternate along every file and rank.'));
    V.t0 = now();
    V.onKey = k => { k = k.toLowerCase(); if (k === 'l' || k === 'arrowleft') { answer(false); return true; } if (k === 'd' || k === 'arrowright') { answer(true); return true; } return false; };
  }

  // ---------------------------------------------------------------- positions from real games
  function realPosition(maxPieces) {
    const list = window.PUZZLES || [];
    for (let t = 0; t < 40; t++) {
      const pz = pick(list);
      try {
        const pos = new C.Position(pz.fen);
        if (maxPieces && pos.board.filter(Boolean).length > maxPieces) continue;
        if (!pos.legalMoves().length) continue;
        return pos;
      } catch (e) { /* try another */ }
    }
    return new C.Position();
  }
  // a move to call: mostly piece moves, sometimes pawns and castling
  function interestingMove(pos) {
    const legal = pos.legalMoves();
    const w = legal.map(m => {
      const t = pos.board[C.mFrom(m)] & 7;
      return t === C.P ? 0.35 : t === C.K ? ((C.mFlags(m) & C.F_CASTLE) ? 1.5 : 0.4) : 1;
    });
    let x = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < legal.length; i++) { x -= w[i]; if (x <= 0) return legal[i]; }
    return legal[legal.length - 1];
  }
  const moveInfo = (pos, m) => {
    const legal = pos.legalMoves();
    const san = pos.san(m, legal);
    const t = TYPE[pos.board[C.mFrom(m)] & 7];
    const castle = /^O-O-O/.test(san) ? 'Q' : /^O-O/.test(san) ? 'K' : null;
    return { m, san, piece: t, to: sqName(C.mTo(m)), from: sqName(C.mFrom(m)), castle, color: pos.turn ? 'b' : 'w' };
  };

  // typed answer: "Nf3", "nf3", "Nxe5", "e4", "O-O", or words ("knight f3")
  function parseTyped(t) {
    t = String(t || '').trim();
    if (!t) return null;
    if (/^(o-o-o|0-0-0|ooo)$/i.test(t)) return { castle: 'Q', piece: 'K' };
    if (/^(o-o|0-0|oo)$/i.test(t)) return { castle: 'K', piece: 'K' };
    let m = t.match(/^([KQRBN])?[a-h]?[1-8]?x?([a-h][1-8])/);
    if (m) return { piece: m[1] || 'P', to: m[2] };
    m = t.match(/^([kqrn]|b(?=[a-h][1-8]$))x?([a-h][1-8])$/);
    if (m) return { piece: m[1].toUpperCase(), to: m[2] };
    const sp = Speech.parseMove(t);
    if (sp) return { piece: sp.piece || 'P', to: sp.to, castle: sp.castle };
    return null;
  }

  // ---------------------------------------------------------------- 6. call the move
  function callQ() {
    const pos = realPosition();
    const info = moveInfo(pos, interestingMove(pos));
    V.info = info;
    const flipped = pos.turn === C.BLACK;
    setBoard({ coords: 'off' });
    ctx.bv.set(pos, { flipped, interactive: null });
    ctx.bv.arrows([]); ctx.bv.marks({});
    const after = new C.Position(pos.fen()); after.make(info.m);
    const p = panelTop('Watch...', `${info.color === 'w' ? 'White' : 'Black'} to move. Name the move you see.`);
    const replay = () => {
      ctx.bv.set(pos, { flipped, interactive: null });
      V.timer = setTimeout(() => ctx.bv.set(after, { lastMove: [C.mFrom(info.m), C.mTo(info.m)], animate: [C.mFrom(info.m), C.mTo(info.m)], animMs: 420, flipped, interactive: null }), 450);
    };
    V.locked = true;
    V.timer = setTimeout(() => {
      ctx.bv.set(after, { lastMove: [C.mFrom(info.m), C.mTo(info.m)], animate: [C.mFrom(info.m), C.mTo(info.m)], animMs: 420, flipped, interactive: null });
      V.locked = false;
      p.querySelector('.vz-big').textContent = 'Which move was that?';
      V.t0 = now();
    }, 900);

    // answer: piece + square (taps or keys), typed, or spoken
    let piece = null;
    const pieceRow = h('div', { class: 'vz-pieces' }, ...['K', 'Q', 'R', 'B', 'N', 'P'].map(t => {
      const b = h('button', { class: 'v-btn vz-pc', title: PNAME[t], onclick: () => { VGUI.UI.click(); piece = t; pieceRow.querySelectorAll('.vz-pc').forEach(x => x.classList.toggle('on', x === b)); tryPad(); } },
        pieceImg(info.color, t), h('span', {}, PNAME[t]));
      b.dataset.t = t;
      return b;
    }));
    let padSq = null;
    const pad = keypad(sq => { padSq = sq; tryPad(); }, { extra: pieceRow });
    function tryPad() { if (piece && padSq) answer({ piece, to: padSq }, `${piece === 'P' ? '' : piece}${padSq}`); }
    const typed = h('input', { class: 'v-input vz-typed', placeholder: 'or type it: Nf3, e4, O-O', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
    typed.addEventListener('keydown', e => { if (e.key === 'Enter') { const a = parseTyped(typed.value); if (a) answer(a, typed.value); else feedback(false, 'Write a move like <b>Nf3</b>, <b>e4</b> or <b>O-O</b>.'); } });
    const mic = Speech.canListen ? h('button', { class: 'v-btn vz-mic', title: 'Say the move', onclick: () => {
      if (V.locked || V.answered) return;
      VGUI.UI.click(); mic.classList.add('on'); feedback(true, 'Listening... say it like "knight to f3".');
      V.stopListen = Speech.listen(alts => {
        mic.classList.remove('on');
        const a = alts.map(x => Speech.parseMove(x)).find(x => x && (x.to || x.castle));
        if (a) answer({ piece: a.piece || (a.castle ? 'K' : 'P'), to: a.to, castle: a.castle }, alts[0]);
        else feedback(false, `I heard "${alts[0]}". Try again, or tap the answer.`);
      }, err => { mic.classList.remove('on'); if (err !== 'nothing' && err !== 'aborted') feedback(false, err === 'not-allowed' ? 'The microphone is blocked for this site.' : 'I did not catch that. Try again.'); });
    }, html: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" fill="none"/></svg><span>Say it</span>' }) : null;
    p.append(pad, h('div', { class: 'vz-typerow' }, typed, mic),
      h('div', { class: 'vz-row2' }, VGUI.button('Show it again', () => { if (!V.answered) replay(); }), h('span', { class: 'v-desc' }, 'Keys: K Q R B N P, then the square.')));

    function answer(a, said) {
      if (V.locked || V.answered) return;
      V.answered = true; V.onKey = null;
      const ok = info.castle ? (a.castle === info.castle || (a.piece === 'K' && a.to === info.to))
        : a.piece === info.piece && a.to === info.to;
      const words = Speech.sanWords(info.san);
      ctx.bv.marks({ [C.mTo(info.m)]: ok ? 'good' : 'bad' });
      label(C.mTo(info.m), info.to, ok ? 'good' : 'bad');
      p.querySelector('.vz-big').textContent = info.san;
      feedback(ok, (ok ? '<b>Correct:</b> ' : `You said <b>${String(said).slice(0, 24)}</b>. It was `) + `<b>${info.san}</b>, "${words}".` +
        (info.castle ? ` Castling is written ${info.castle === 'K' ? 'O-O' : 'O-O-O'}; the king lands on ${info.to}.` : ''));
      sayIt(words);
      score(ok, ok ? 1300 : 2600);
    }
    V.answered = false;
    // keyboard: first the piece letter (K Q R B N P), then the file and rank
    V.onKey = k => {
      if (k.length !== 1) return false;
      const u = k.toUpperCase();
      if (!piece && 'KQRBNP'.includes(u)) { pieceRow.querySelector(`[data-t="${u}"]`).click(); return true; }
      if (piece && FILES.includes(k.toLowerCase())) { pad.choose('f', k.toLowerCase()); return true; }
      if (piece && /^[1-8]$/.test(k)) { pad.choose('r', k); return true; }
      return false;
    };
  }

  // ---------------------------------------------------------------- 7. play the call
  function playQ() {
    const pos = realPosition();
    const info = moveInfo(pos, interestingMove(pos));
    V.info = info;
    const flipped = pos.turn === C.BLACK;
    setBoard({ coords: 'off' });
    ctx.bv.set(pos, { flipped, interactive: pos.turn });
    ctx.bv.arrows([]); ctx.bv.marks({});
    const words = Speech.sanWords(info.san);
    const listenOnly = !!ctx.store.get('bv:listenOnly') && voiceOn();
    const p = panelTop(listenOnly ? '🔊' : info.san, listenOnly ? 'Listen, then play the move.' : `"${words}"`);
    p.querySelector('.vz-prompt').append(...[repeatBtn(words)].filter(Boolean));
    if (voiceOn()) p.append(VGUI.checkbox('Listen only (hide the text)', listenOnly, v => { ctx.store.set('bv:listenOnly', v); }, 'Takes effect from the next question.'));
    p.append(h('div', { class: 'v-desc' }, `${info.color === 'w' ? 'White' : 'Black'} to move${flipped ? ', so you are looking from Black\'s side' : ''}. Drag or tap the piece.`));
    sayIt(words);
    V.t0 = now();
    V.onMove = m => {
      V.onMove = null;
      const ok = m === info.m;
      const mine = moveInfo(pos, m);
      const after = new C.Position(pos.fen()); after.make(ok ? m : info.m);
      ctx.bv.set(after, { flipped, interactive: null, lastMove: [C.mFrom(info.m), C.mTo(info.m)], animate: ok ? null : [C.mFrom(info.m), C.mTo(info.m)] });
      ctx.bv.marks({ [C.mTo(info.m)]: ok ? 'good' : 'bad' });
      label(C.mTo(info.m), info.to, ok ? 'good' : 'bad');
      p.querySelector('.vz-big').textContent = info.san;
      feedback(ok, ok ? `<b>Correct:</b> ${info.san}.` : `You played <b>${mine.san}</b>. The call was <b>${info.san}</b> ("${words}"), shown on the board.`);
      score(ok, ok ? 900 : 2600);
    };
  }

  // ---------------------------------------------------------------- 8. blindfold memory
  function memoryQ() {
    if (!V.mem || V.mem.q >= 3) return memoryStudy();
    const pos = V.mem.pos;
    setBoard({ coords: 'off', hide: true });
    ctx.bv.set(pos, { flipped: false, interactive: null }); ctx.bv.marks({});
    V.mem.q++;
    const occupied = [], pieceSquares = {};
    pos.board.forEach((p, s) => { if (p) { occupied.push(s); const k = (p >> 3 ? 'b' : 'w') + TYPE[p & 7]; (pieceSquares[k] = pieceSquares[k] || []).push(s); } });
    const uniques = Object.entries(pieceSquares).filter(([, v]) => v.length === 1);
    const pieceLabel = k => `${k[0] === 'w' ? 'White' : 'Black'} ${PNAME[k[1]].toLowerCase()}`;
    if (uniques.length && Math.random() < 0.5) {
      // where is it?
      const [k, [target]] = pick(uniques);
      V.target = target; V.qkind = 'where';
      const p = panelTop(`Where is the ${pieceLabel(k).toLowerCase()}?`, 'Tap its square. The pieces are hidden.');
      p.querySelector('.vz-big').classList.add('vz-q');
      V.t0 = now();
      V.onTap = s => {
        V.onTap = null;
        const ok = s === target;
        ctx.bv.marks(ok ? { [s]: 'good' } : { [s]: 'bad', [target]: 'good' });
        label(target, sqName(target), 'good');
        if (!ok) label(s, sqName(s), 'bad');
        feedback(ok, ok ? `<b>Correct:</b> ${sqName(target)}.` : `It is on <b>${sqName(target)}</b>.`);
        score(ok, ok ? 900 : 2000);
      };
    } else {
      // what is on this square?
      const target = Math.random() < 0.7 ? pick(occupied) : pick([...Array(64).keys()].filter(s => !pos.board[s]));
      const p0 = pos.board[target];
      const right = p0 ? pieceLabel((p0 >> 3 ? 'b' : 'w') + TYPE[p0 & 7]) : 'Empty';
      V.target = target; V.qkind = 'what'; V.right = right;
      const pool = [...new Set(Object.keys(pieceSquares).map(pieceLabel).concat(['Empty']))].filter(x => x !== right);
      const opts = [right];
      while (opts.length < 4 && pool.length) opts.push(pool.splice(rnd(pool.length), 1)[0]);
      opts.sort(() => Math.random() - 0.5);
      ctx.bv.marks({ [target]: 'hint' });
      const p = panelTop(`What is on ${sqName(target)}?`, 'The square is lit up on the board.');
      p.querySelector('.vz-big').classList.add('vz-q');
      sayIt('What is on ' + Speech.squareWords(sqName(target)));
      const list = h('div', { class: 'quiz-opts' });
      opts.forEach(o => list.append(VGUI.button(o, () => {
        if (V.locked) return;
        const ok = o === right;
        list.querySelectorAll('.v-btn').forEach(b => { b.disabled = true; if (b.textContent === right) b.classList.add('right'); else if (b.textContent === o) b.classList.add('wrong'); });
        ctx.bv.marks({ [target]: ok ? 'good' : 'bad' });
        feedback(ok, ok ? '<b>Correct.</b>' : `It was <b>${right.toLowerCase()}</b>.`);
        score(ok, ok ? 900 : 2000);
      })));
      p.append(list);
      V.t0 = now();
    }
    // after the third question about a position, show it again before the next one
    if (V.mem.q >= 3) V.revealNext = true;
  }

  function memoryStudy() {
    const pos = realPosition(V.i < 6 ? 9 : 13);
    V.mem = { pos, q: 0 };
    setBoard({ coords: 'off' });
    ctx.bv.set(pos, { flipped: false, interactive: null }); ctx.bv.marks({});
    const n = pos.board.filter(Boolean).length;
    let left = Math.max(6, Math.min(15, Math.round(3 + n * 0.8)));
    const p = panelTop(`${left}`, `Memorise this position: ${n} pieces. You'll get 3 questions with the pieces hidden.`);
    const big = p.querySelector('.vz-big');
    p.append(VGUI.button("I'm ready", () => go(), 'primary'),
      h('div', { class: 'v-desc' }, 'Tip: say the position to yourself, piece by piece: "white king g1, rook f1..."'));
    V.locked = true;
    V.tick = setInterval(() => { if (!V) return; left--; big.textContent = String(left); if (left <= 0) go(); }, 1000);
    function go() {
      if (!V || V.mem.pos !== pos || !V.tick) return;
      clearInterval(V.tick); V.tick = null; V.locked = false;
      memoryQ();
    }
  }

  function onMove(m) { if (V && V.onMove && !V.locked) V.onMove(m); }

  // debug: read-only view of the running drill, used by the automated tests
  window.BoardVision = { LEVELS, renderHub, start: (id, c) => start(id, c), stop, onMove, active: () => !!V,
    debug: () => (V ? { kind: V.lv.kind, i: V.i, ok: V.ok, target: V.target, info: V.info && { from: V.info.from, to: V.info.to, piece: V.info.piece, san: V.info.san, castle: V.info.castle }, qkind: V.qkind, right: V.right, locked: V.locked, flipped: ctx.bv.flipped, step: V.step } : null) };
})();
