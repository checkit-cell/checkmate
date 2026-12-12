/* learn.js — the Learn page: interactive lessons and the opening library. */
(function () {
  'use strict';
  const C = window.Chess;
  const { h } = VGUI;
  const $ = id => document.getElementById(id);
  const KEY = 'checkmate.learn.v1';
  const done = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })();
  const saveDone = () => { try { localStorage.setItem(KEY, JSON.stringify(done)); } catch (e) { /* ignore */ } };
  const sq = s => C.sqIndex(s);

  let bv = null, mounted = false, hubTab = 'path', pathReturn = false, group = 'all', query = '';
  let mode = null;       // 'lesson' | 'opening'
  let L = null;          // lesson state
  let O = null;          // opening state
  let K = null;          // course state
  let Q = null;          // quiz state
  let coursesBuilt = false;
  const courseList = () => {
    if (!coursesBuilt && window.Courses) { Courses.build(C, Openings.parseSan); coursesBuilt = true; }
    return window.Courses ? Courses.COURSES.filter(c => !c.broken) : [];
  };

  function mount() {
    if (mounted) return;
    mounted = true;
    bv = new BoardView($('lnBoard'), { C, onMove });
  }

  // =====================================================================
  //  Hub
  // =====================================================================
  // progress for the Board Vision course lives with the rest of Learn progress (so it syncs too)
  const vStore = { get: k => done[k], set: (k, v) => { done[k] = v; saveDone(); } };
  function startVision(id) {
    mode = 'vision';
    showView();
    BoardVision.start(id, { bv, panel: $('lnPanel'), boardEl: $('lnBoard'), store: vStore, back: () => { hubTab = 'vision'; showHub(); } });
  }

  function startThink(id) {
    mode = 'think';
    showView();
    ThinkCourse.start(id, { bv, panel: $('lnPanel'), boardEl: $('lnBoard'), store: vStore, back: () => { hubTab = 'think'; showHub(); } });
  }

  function startGreats(id) {
    mode = 'greats';
    showView();
    Masters.start(id, { bv, panel: $('lnPanel'), boardEl: $('lnBoard'), store: vStore, back: () => { hubTab = 'greats'; showHub(); }, go: goTarget });
  }
  // where the "practice" buttons at the end of a Play-like-the-greats course lead
  function goTarget(t) {
    const nav = go => { const b = document.querySelector(`.tb-link[data-go="${go}"]`); if (b) b.click(); };
    if (t === 'bot') { if (window.App && App.newGame) App.newGame(); return; }
    if (t === 'puzzles') return nav('puzzles');
    if (t.startsWith('think:')) { mode = null; startThink(t.slice(6)); return; }
    hubTab = { vision: 'vision', courses: 'courses', quiz: 'quiz', lessons: 'lessons' }[t] || 'greats';
    showHub();
  }

  // Learning path: open one of its steps; when the player comes back to the hub, show the path again
  function openPathStep(st) {
    VGUI.UI.click();
    mount();
    const away = go => { hubTab = 'path'; const b = document.querySelector(`.tb-link[data-go="${go}"]`); if (b) b.click(); };
    switch (st.kind) {
      case 'chapter': { const ch = LESSONS.find(c => c.id === st.id); if (!ch) return; const les = ch.lessons.find(l => !done[l.id]) || ch.lessons[0]; pathReturn = true; openLesson(ch, les); break; }
      case 'think': pathReturn = true; startThink(st.id); break;
      case 'vision': pathReturn = true; startVision(st.id); break;
      case 'course': { const c = courseList().find(x => x.id === st.id); if (c) { pathReturn = true; openCourse(c); } break; }
      case 'master': pathReturn = true; startGreats(st.id); break;
      case 'quiz': pathReturn = true; startQuiz(); break;
      case 'puzzles': away('puzzles'); break;
      case 'game': hubTab = 'path'; if (window.App && App.newGame) App.newGame(); break;
    }
  }

  function showHub() {
    if (pathReturn) { hubTab = 'path'; pathReturn = false; }
    if (mode === 'vision' && window.BoardVision) BoardVision.stop();
    if (mode === 'think' && window.ThinkCourse) ThinkCourse.stop();
    if (mode === 'greats' && window.Masters) Masters.stop();
    mode = null;
    $('learnHub').classList.remove('hidden');
    $('lessonView').classList.add('hidden');
    const hub = $('learnHub');
    hub.innerHTML = '';
    const total = LESSONS.reduce((n, ch) => n + ch.lessons.length, 0);
    const finished = LESSONS.reduce((n, ch) => n + ch.lessons.filter(l => done[l.id]).length, 0);
    hub.append(h('div', { class: 'learn-head' },
      h('div', {}, h('h1', {}, 'Learn')),
      h('div', { class: 'learn-progress-row' },
        h('div', { class: 'learn-progress v-panel' }, h('b', {}, `${finished} / ${total}`), h('span', {}, 'lessons completed'),
          h('div', { class: 'bar' }, h('i', { style: { width: (finished / total * 100) + '%' } }))),
        (() => { const cs = courseList(), n = cs.filter(c => done['course:' + c.id]).length;
          return h('div', { class: 'learn-progress v-panel' }, h('b', {}, `${n} / ${cs.length}`), h('span', {}, 'opening courses learned'),
            h('div', { class: 'bar' }, h('i', { style: { width: (cs.length ? n / cs.length * 100 : 0) + '%' } }))); })())));
    const OPEN = ['courses', 'openings', 'quiz'];
    const tabs = h('div', { class: 'v-tabs hub-tabs' },
      ...[['path', 'Learning path'], ['lessons', 'Lessons'], ['think', 'Stop blundering'], ['vision', 'Board vision'], ['greats', 'Play like the greats'], ['courses', 'Openings']].map(([id, label]) => {
        const on = id === 'courses' ? OPEN.includes(hubTab) : hubTab === id;
        const b = h('button', { class: 'v-tab' + (on ? ' on' : ''), onclick: () => { VGUI.UI.click(); hubTab = id; showHub(); } }, label);
        return b;
      }));
    hub.append(tabs);
    // keep the active tab visible when the tab row scrolls sideways (phones), without scrolling the page
    requestAnimationFrame(() => { const on = tabs.querySelector('.v-tab.on'); if (on && tabs.scrollWidth > tabs.clientWidth) tabs.scrollLeft = on.offsetLeft - 16; });
    const page = h('div', { class: 'v-panel hub-page' });
    hub.append(page);
    if (OPEN.includes(hubTab)) {
      page.append(h('div', { class: 'sub-tabs' }, ...[['courses', 'Courses'], ['openings', 'Library'], ['quiz', 'Quiz']].map(([id, label]) =>
        h('button', { class: 'sub-tab' + (hubTab === id ? ' on' : ''), onclick: () => { VGUI.UI.click(); hubTab = id; showHub(); } }, label))));
    }
    if (hubTab === 'lessons') {
      const grid = h('div', { class: 'chapters' });
      LESSONS.forEach((ch, ci) => {
        const card = h('div', { class: 'chapter v-inset' },
          h('div', { class: 'ch-num' }, String(ci + 1).padStart(2, '0')),
          h('div', { class: 'ch-title' }, ch.title), h('div', { class: 'v-desc' }, ch.blurb));
        ch.lessons.forEach(les => {
          card.append(h('button', { class: 'lesson-link' + (done[les.id] ? ' done' : ''), onclick: () => { VGUI.UI.click(); openLesson(ch, les); } },
            h('span', { class: 'tick' }, done[les.id] ? '✓' : ''), les.title, h('small', {}, `${les.steps.length} steps`)));
        });
        grid.append(card);
      });
      page.append(grid);
    } else if (hubTab === 'path') {
      if (window.LearningPath) LearningPath.renderHub(page, { store: vStore, open: openPathStep });
    } else if (hubTab === 'greats') {
      if (window.Masters) Masters.renderHub(page, { store: vStore, start: id => { VGUI.UI.click(); mount(); startGreats(id); } });
    } else if (hubTab === 'think') {
      if (window.ThinkCourse) ThinkCourse.renderHub(page, { store: vStore, start: id => { VGUI.UI.click(); mount(); startThink(id); } });
    } else if (hubTab === 'vision') {
      if (window.BoardVision) BoardVision.renderHub(page, { store: vStore, start: id => { VGUI.UI.click(); mount(); startVision(id); } });
    } else if (hubTab === 'courses') {
      renderCourseHub(page);
    } else if (hubTab === 'quiz') {
      renderQuizHub(page);
    } else {
      const groups = ['all', 'gambits', ...new Set(Openings.library.map(l => l.group))];
      const search = h('input', { class: 'v-input', placeholder: 'Search openings (e.g. Sicilian, gambit, C60)', style: { maxWidth: '320px', fontFamily: 'inherit' } });
      search.value = query;
      search.addEventListener('input', () => { query = search.value.toLowerCase(); renderList(); search.focus(); });
      page.append(h('div', { class: 'lib-tools' },
        VGUI.select(groups.map(g => [g, g === 'all' ? 'All openings' : g === 'gambits' ? 'Gambits only' : g]), group, v => { group = v; renderList(); }),
        search));
      const list = h('div', { class: 'lib-list' });
      page.append(list);
      const renderList = () => {
        list.innerHTML = '';
        let items = Openings.library.filter(l => group === 'all' || (group === 'gambits' ? l.gambit : l.group === group));
        if (query) items = items.filter(l => (l.name + ' ' + l.eco + ' ' + l.moves + (l.gambit ? ' gambit' : '')).toLowerCase().includes(query));
        let lastGroup = '';
        items.forEach(l => {
          if (l.group !== lastGroup && group === 'all' && !query) { list.append(h('div', { class: 'v-list-section' }, l.group)); lastGroup = l.group; }
          list.append(h('button', { class: 'lib-item', onclick: () => { VGUI.UI.click(); openOpening(l); } },
            h('span', { class: 'eco' }, l.eco),
            h('span', { class: 'lib-name' }, l.name, l.gambit ? h('span', { class: 'chip' }, 'Gambit') : null, done['op:' + l.name] ? h('span', { class: 'chip done' }, '✓ practiced') : null),
            h('span', { class: 'lib-moves' }, sanLine(l.uci).slice(0, 8).join(' ') + (l.uci.length > 8 ? ' ...' : ''))));
        });
        if (!items.length) list.append(h('div', { class: 'empty' }, 'No openings match.'));
      };
      renderList();
    }
  }

  // numbered SAN for a uci line from the start position
  function sanLine(ucis, fen) {
    const pos = new C.Position(fen);
    const out = [];
    ucis.forEach((u, i) => {
      const m = pos.uciToMove(u);
      const san = pos.san(m);
      out.push((pos.turn === C.WHITE ? (pos.full + '.') : (i === 0 ? pos.full + '...' : '')) + san);
      pos.make(m);
    });
    return out;
  }

  // =====================================================================
  //  Lessons
  // =====================================================================
  function showView() {
    mount();
    $('lnBoard').querySelectorAll('.vz-label').forEach(x => x.remove());
    $('learnHub').classList.add('hidden');
    $('lessonView').classList.remove('hidden');
  }

  function openLesson(ch, les) {
    mode = 'lesson';
    L = { ch, les, i: 0 };
    showView();
    loadStep();
  }

  function loadStep() {
    const s = L.les.steps[L.i];
    L.pos = new C.Position(s.fen);
    L.solved = !s.task;
    L.seq = 0;
    L.playing = false;
    L.fails = 0;
    const flipped = s.task && L.pos.turn === C.BLACK;
    bv.set(L.pos, { flipped, interactive: s.task ? L.pos.turn : null });
    bv.arrows((s.arrows || []).map(a => [sq(a[0]), sq(a[1]), a[2] || 'green']));
    const marks = {};
    Object.entries(s.marks || {}).forEach(([k, v]) => { marks[sq(k)] = v; });
    bv.marks(marks);
    // small tags on squares (piece values, "trapped", ...)
    $('lnBoard').querySelectorAll('.vz-label').forEach(x => x.remove());
    Object.entries(s.tags || {}).forEach(([k, [t, kind]]) => { const cell = bv.sqEls[bv.disp(sq(k))]; if (cell) cell.append(h('div', { class: 'vz-label gm-tag ' + (kind || 'info') }, t)); });
    renderLessonPanel();
  }

  function renderLessonPanel(feedback, kind) {
    const s = L.les.steps[L.i], n = L.les.steps.length;
    const panel = $('lnPanel');
    panel.innerHTML = '';
    panel.append(
      h('div', { class: 'crumb' }, h('button', { class: 'link', onclick: () => { VGUI.UI.click(); showHub(); } }, '‹ Learn'), ` / ${L.ch.title}`),
      h('div', { class: 'ln-title' }, L.les.title),
      h('div', { class: 'steps-bar' }, ...L.les.steps.map((_, k) => h('i', { class: k < L.i ? 'done' : k === L.i ? 'cur' : '' }))),
      h('div', { class: 'ln-step elo' }, `Step ${L.i + 1} of ${n}`),
      h('div', { class: 'ln-text v-inset' }, s.text),
      h('div', { class: 'status' + (kind === 'good' ? ' good' : kind === 'bad' ? ' check' : ''), id: 'lnStatus' },
        feedback || (s.task ? (s.task.mate ? 'Your move: deliver checkmate.' : 'Your move.') : s.play ? 'Press ▶ to play the moves.' : 'Read, then press Next.')));
    const btns = h('div', { class: 'btn-grid' });
    btns.style.gridTemplateColumns = 'repeat(3, 1fr)';
    btns.append(VGUI.button('Back', () => { if (L.i > 0) { L.i--; loadStep(); } }));
    if (s.play) btns.append(VGUI.button('▶ Play', playDemo));
    else if (s.task) btns.append(VGUI.button('Hint', lessonHint));
    else btns.append(VGUI.button('Restart', () => { L.i = 0; loadStep(); }));
    const last = L.i === n - 1;
    const next = VGUI.button(last ? 'Finish' : 'Next', () => {
      if (!L.solved) return;
      if (last) finishLesson(); else { L.i++; loadStep(); }
    }, L.solved ? 'primary' : '');
    next.disabled = !L.solved;
    btns.append(next);
    panel.append(btns);
  }

  function lessonHint() {
    const s = L.les.steps[L.i], t = s.task;
    let m = 0;
    if (t.accept) m = L.pos.legalMoves().find(x => C.moveToUci(x).startsWith(t.accept[0]));
    else if (t.seq) m = L.pos.uciToMove(t.seq[L.seq]);
    else if (t.mate) m = L.pos.legalMoves().find(x => { L.pos.make(x); const r = L.pos.inCheck() && !L.pos.legalMoves().length; L.pos.unmake(); return r; });
    else if (t.from) { bv.marks({ [sq(t.from)]: 'hint' }); return; }
    if (m) bv.arrows([[C.mFrom(m), C.mTo(m), 'blue']]);
  }

  function playDemo() {
    const s = L.les.steps[L.i];
    if (L.playing) return;
    L.playing = true;
    L.pos = new C.Position(s.fen);
    bv.set(L.pos, { interactive: null });
    bv.arrows([]); bv.marks({});
    let k = 0;
    const step = () => {
      if (mode !== 'lesson' || L.les.steps[L.i] !== s) return;
      if (k >= s.play.length) { L.playing = false; L.solved = true; renderLessonPanel('Done. Press Next to continue.', 'good'); return; }
      const m = L.pos.uciToMove(s.play[k++]);
      L.pos.make(m);
      bv.set(L.pos, { lastMove: [C.mFrom(m), C.mTo(m)], interactive: null, animate: [C.mFrom(m), C.mTo(m)], animMs: 420 });
      setTimeout(step, 750);
    };
    setTimeout(step, 300);
    renderLessonPanel('Playing...');
  }

  function lessonMove(m, animate) {
    const s = L.les.steps[L.i], t = s.task;
    if (!t || L.solved) return;
    const u = C.moveToUci(m);
    let ok = false;
    if (t.accept) ok = t.accept.some(a => u.startsWith(a));
    else if (t.from) ok = C.mFrom(m) === sq(t.from);
    else if (t.mate) { L.pos.make(m); ok = L.pos.inCheck() && !L.pos.legalMoves().length; L.pos.unmake(); }
    else if (t.seq) ok = u === t.seq[L.seq];
    L.pos.make(m);
    bv.set(L.pos, { lastMove: [C.mFrom(m), C.mTo(m)], interactive: null, animate: animate ? [C.mFrom(m), C.mTo(m)] : null });
    bv.arrows([]);
    if (!ok) {
      L.fails++;
      bv.marks({ [C.mTo(m)]: 'bad' });
      renderLessonPanel(L.fails >= 2 ? 'Not quite. Try the Hint button.' : 'Not quite. Try again.', 'bad');
      setTimeout(() => { L.pos.unmake(); bv.set(L.pos, { interactive: L.pos.turn }); bv.marks({}); }, 650);
      return;
    }
    bv.marks({ [C.mTo(m)]: 'good' });
    if (t.seq && L.seq + 1 < t.seq.length) {
      renderLessonPanel('Correct! Keep going.', 'good');
      setTimeout(() => {
        const r = L.pos.uciToMove(t.seq[L.seq + 1]);
        L.pos.make(r);
        L.seq += 2;
        bv.set(L.pos, { lastMove: [C.mFrom(r), C.mTo(r)], interactive: L.pos.turn, animate: [C.mFrom(r), C.mTo(r)], animMs: 420 });
        bv.marks({});
      }, 500);
      return;
    }
    L.solved = true;
    renderLessonPanel(t.ok || 'Correct!', 'good');
  }

  function finishLesson() {
    done[L.les.id] = true;
    saveDone();
    const all = LESSONS.flatMap(ch => ch.lessons.map(les => [ch, les]));
    const k = all.findIndex(([, les]) => les === L.les);
    const nxt = all[k + 1];
    const panel = $('lnPanel');
    panel.innerHTML = '';
    panel.append(h('div', { class: 'crumb' }, h('button', { class: 'link', onclick: showHub }, '‹ Learn')),
      h('div', { class: 'go-result' }, 'LESSON COMPLETE'),
      h('p', { class: 'ln-text' }, `You finished "${L.les.title}".`),
      nxt ? VGUI.button(`Next: ${nxt[1].title}`, () => openLesson(nxt[0], nxt[1]), 'primary') : h('p', {}, 'You have finished every lesson. Try the opening library and puzzles next!'),
      h('div', { style: { height: '6px' } }),
      VGUI.button('Back to Learn', showHub));
  }

  // =====================================================================
  //  Opening library
  // =====================================================================
  const sideOf = line => (line.uci.length % 2 === 1 ? C.WHITE : C.BLACK); // side that played the defining move

  function openOpening(line) {
    mode = 'opening';
    O = { line, ply: line.uci.length, practice: false, side: sideOf(line) };
    showView();
    showOpeningPly();
  }

  function posAtPly(p) {
    const pos = new C.Position();
    for (let i = 0; i < p; i++) pos.make(pos.uciToMove(O.line.uci[i]));
    return pos;
  }

  function showOpeningPly() {
    O.pos = posAtPly(O.ply);
    const last = O.ply ? O.pos.stack[O.pos.stack.length - 1].m : 0;
    bv.set(O.pos, { flipped: O.side === C.BLACK, interactive: O.practice ? O.side : null, lastMove: last ? [C.mFrom(last), C.mTo(last)] : null });
    bv.arrows([]); bv.marks({});
    renderOpeningPanel();
  }

  function renderOpeningPanel(feedback, kind) {
    const l = O.line, panel = $('lnPanel');
    panel.innerHTML = '';
    panel.append(
      h('div', { class: 'crumb' }, h('button', { class: 'link', onclick: () => { VGUI.UI.click(); hubTab = 'openings'; showHub(); } }, '‹ Opening library'), ` / ${l.group}`),
      h('div', { class: 'ln-title' }, l.name),
      h('div', { class: 'chips' }, h('span', { class: 'chip' }, 'ECO ' + l.eco), l.gambit ? h('span', { class: 'chip' }, 'Gambit') : null));
    const crs = window.Courses && Courses.forOpening(l.name), prof = crs && window.OpeningProfiles && OpeningProfiles[crs.id];
    if (prof) panel.append(h('div', { class: 'gm-callout why lib-why' }, h('b', {}, 'Why play it'), h('div', {}, prof.why),
      h('div', { class: 'cc-styles' }, ...styleChips(crs))));
    const sans = sanLine(l.uci);
    const moves = h('div', { class: 'op-moves v-inset' });
    sans.forEach((s, i) => moves.append(h('span', { class: 'op-mv' + (i === O.ply - 1 ? ' cur' : '') + (O.practice && i >= O.ply ? ' hidden-mv' : ''), onclick: () => { if (!O.practice) { O.ply = i + 1; showOpeningPly(); } } }, s)));
    panel.append(moves);
    if (!O.practice) {
      const nav = h('div', { class: 'nav-row' },
        VGUI.button('|‹', () => { O.ply = 0; showOpeningPly(); }), VGUI.button('‹', () => { O.ply = Math.max(0, O.ply - 1); showOpeningPly(); }),
        VGUI.button('›', () => { O.ply = Math.min(l.uci.length, O.ply + 1); showOpeningPly(); }), VGUI.button('›|', () => { O.ply = l.uci.length; showOpeningPly(); }));
      panel.append(nav);
      panel.append(h('div', { class: 'ln-text v-inset op-desc' }, h('p', {}, l.desc), h('ul', {}, ...(l.ideas || []).map(x => h('li', {}, x)))));
      const traps = window.PuzzlesPage ? PuzzlesPage.find(p => p.curated && p.opening && (p.opening.startsWith(l.name) || l.name.startsWith(p.opening.split(':')[0]) && p.opening.split(':')[0] === l.name.split(':')[0])) : [];
      if (traps.length) panel.append(h('div', { class: 'ph small' }, 'Traps in this opening'),
        h('div', { class: 'trap-list' }, ...traps.slice(0, 4).map(p => VGUI.button(p.title, () => window.App.openPuzzle(p)))));
      courseList();
      const course = Courses.forOpening(l.name);
      if (course) panel.append(h('div', { class: 'course-link v-inset' },
        h('span', {}, h('b', {}, 'Opening course: '), `${course.name}, explained move by move (as ${sideName(course.side)}).`),
        VGUI.button('Take the course', () => openCourse(course), 'primary')));
      const g = h('div', { class: 'btn-grid' });
      g.style.gridTemplateColumns = '1fr 1fr';
      g.append(
        VGUI.button(`Practice as ${O.side === C.WHITE ? 'White' : 'Black'}`, () => startPractice(O.side), 'primary'),
        VGUI.button(`Practice as ${O.side === C.WHITE ? 'Black' : 'White'}`, () => startPractice(O.side ^ 1)),
        VGUI.button('Play it vs a bot', () => window.App.playLine(l, O.side)),
        VGUI.button('Back to library', () => { hubTab = 'openings'; showHub(); }));
      panel.append(g);
    } else {
      panel.append(h('div', { class: 'status' + (kind === 'good' ? ' good' : kind === 'bad' ? ' check' : ''), id: 'lnStatus' },
        feedback || `Play the ${l.name} moves as ${O.side === C.WHITE ? 'White' : 'Black'}.`));
      const g = h('div', { class: 'btn-grid' });
      g.style.gridTemplateColumns = 'repeat(3, 1fr)';
      g.append(VGUI.button('Hint', () => { const m = O.pos.uciToMove(l.uci[O.ply]); if (m) bv.arrows([[C.mFrom(m), C.mTo(m), 'blue']]); }),
        VGUI.button('Restart', () => startPractice(O.side)),
        VGUI.button('Stop', () => { O.practice = false; O.ply = l.uci.length; showOpeningPly(); }));
      panel.append(g);
    }
  }

  function startPractice(side) {
    O.practice = true; O.side = side; O.ply = 0; O.fails = 0;
    showOpeningPly();
    autoReply();
  }

  function autoReply() {
    if (!O.practice) return;
    if (O.ply >= O.line.uci.length) return practiceDone();
    if (O.pos.turn !== O.side) {
      bv.set(O.pos, { flipped: O.side === C.BLACK, interactive: null, lastMove: bv.lastMove });
      setTimeout(() => {
        const m = O.pos.uciToMove(O.line.uci[O.ply]);
        O.pos.make(m); O.ply++;
        bv.set(O.pos, { flipped: O.side === C.BLACK, interactive: O.side, lastMove: [C.mFrom(m), C.mTo(m)], animate: [C.mFrom(m), C.mTo(m)], animMs: 420 });
        renderOpeningPanel();
        if (O.ply >= O.line.uci.length) practiceDone();
      }, 500);
    }
  }

  function openingMove(m, animate) {
    if (!O.practice) return;
    const want = O.line.uci[O.ply];
    const u = C.moveToUci(m);
    O.pos.make(m);
    bv.set(O.pos, { flipped: O.side === C.BLACK, interactive: null, lastMove: [C.mFrom(m), C.mTo(m)], animate: animate ? [C.mFrom(m), C.mTo(m)] : null });
    if (u !== want) {
      O.fails++;
      const p2 = posAtPly(O.ply), wm = p2.uciToMove(want);
      const book = Openings.isBookPosition(O.pos.fen());
      renderOpeningPanel(book ? `${p2.san(m)} is also theory, but this line continues with ${p2.san(wm)}.` : `Not this line. The book move is ${p2.san(wm)}.`, 'bad');
      setTimeout(() => {
        O.pos.unmake();
        bv.set(O.pos, { flipped: O.side === C.BLACK, interactive: O.side, lastMove: null });
        if (O.fails >= 2) bv.arrows([[C.mFrom(wm), C.mTo(wm), 'blue']]);
      }, 700);
      return;
    }
    O.ply++;
    bv.arrows([]);
    renderOpeningPanel('Correct!', 'good');
    autoReply();
  }

  function practiceDone() {
    done['op:' + O.line.name] = true;
    saveDone();
    renderOpeningPanel(`Line complete! You played the main line of the ${O.line.name}.`, 'good');
    const panel = $('lnPanel');
    const g = h('div', { class: 'btn-grid' });
    g.style.gridTemplateColumns = '1fr 1fr';
    g.append(VGUI.button('Play on vs a bot', () => window.App.playLine(O.line, O.side), 'primary'), VGUI.button('Back to library', () => { hubTab = 'openings'; showHub(); }));
    panel.append(g);
  }


  // =====================================================================
  //  Opening courses
  // =====================================================================
  const sideName = s => (s === 'w' ? 'White' : 'Black');
  const courseStatus = c => done['course:' + c.id];

  function courseCard(c) {
    const st = courseStatus(c);
    return h('button', { class: 'course-card v-inset' + (st ? ' ' + st : ''), onclick: () => { VGUI.UI.click(); openCourse(c); } },
      h('div', { class: 'cc-top' },
        h('span', { class: 'cc-side ' + c.side }, `As ${sideName(c.side)}`),
        h('span', { class: 'eco' }, c.eco),
        c.gambit ? h('span', { class: 'chip' }, 'Gambit') : null,
        st ? h('span', { class: 'chip done' }, st === 'mastered' ? '★ Mastered' : '✓ Learned') : null),
      h('div', { class: 'cc-name' }, c.name),
      h('div', { class: 'cc-sum' }, c.summary),
      h('div', { class: 'cc-styles' }, ...styleChips(c)),
      h('div', { class: 'cc-meta' }, `${c.level} · ${Math.ceil(c.uci.length / 2)} moves`));
  }

  function renderCourseHub(page) {
    const all = courseList();
    page.append(h('p', { class: 'hub-intro' }, 'Each course plays through a real main line one move at a time and explains every move for both sides. First you learn the line with arrows, then practice it from memory. Not sure where to start? Pick from the level that fits you.'));
    Courses.REPERTOIRES.forEach(r => {
      page.append(h('div', { class: 'rep-head' }, h('b', {}, r.level), h('span', {}, r.text)));
      const grid = h('div', { class: 'course-grid' });
      r.ids.forEach(id => { const c = all.find(x => x.id === id); if (c) grid.append(courseCard(c)); });
      page.append(grid);
    });
  }

  function openCourse(c, phase) {
    if (!phase && window.OpeningProfiles && OpeningProfiles[c.id]) return openOverview(c, 0);
    mode = 'course';
    K = { c, ply: 0, side: c.side === 'w' ? C.WHITE : C.BLACK, phase: phase || 'learn', fails: 0, mistakes: 0, lastNote: null, wrong: null };
    showView();
    K.pos = new C.Position();
    showCourse();
    courseAuto();
  }

  // ---------------- "About this opening": why it is played, what it sets up, play style, risk
  const ARROW_LEGEND = { green: 'plan / good idea', red: 'threat or target', blue: 'line opened', orange: 'pressure' };
  const RISK = ['', 'Low', 'Medium', 'High', 'Very high'];
  function styleChips(c) { const p = window.OpeningProfiles && OpeningProfiles[c.id]; return p ? p.style.map(x => h('span', { class: 'chip style' }, x)) : []; }
  function openOverview(c, fi) {
    mode = 'overview';
    showView();
    const pr = OpeningProfiles[c.id], f = pr.frames[fi] || pr.frames[0];
    const ply = f.ply == null ? c.uci.length : f.ply;
    const pos = new C.Position();
    for (let i = 0; i < ply; i++) pos.make(pos.uciToMove(c.uci[i]));
    const last = ply ? pos.stack[pos.stack.length - 1].m : 0;
    bv.set(pos, { flipped: c.side === 'b', interactive: null, lastMove: last ? [C.mFrom(last), C.mTo(last)] : null });
    bv.arrows((f.arrows || []).map(a => [sq(a[0]), sq(a[1]), a[2] || 'green']));
    const mk = {}; Object.entries(f.marks || {}).forEach(([k, v]) => { mk[sq(k)] = v; }); bv.marks(mk);
    $('lnBoard').querySelectorAll('.vz-label').forEach(x => x.remove());
    Object.entries(f.tags || {}).forEach(([k, [t, kind]]) => { const cell = bv.sqEls[bv.disp(sq(k))]; if (cell) cell.append(h('div', { class: 'vz-label gm-tag ' + (kind || 'info') }, t)); });
    const panel = $('lnPanel');
    panel.innerHTML = '';
    panel.append(
      h('div', { class: 'crumb' }, h('button', { class: 'link', onclick: () => { VGUI.UI.click(); hubTab = 'courses'; showHub(); } }, '‹ Opening courses'), ` / ${c.family}`),
      h('div', { class: 'ln-title' }, c.name),
      h('div', { class: 'chips' }, h('span', { class: 'chip' }, `As ${sideName(c.side)}`), h('span', { class: 'chip' }, 'ECO ' + c.eco), h('span', { class: 'chip' }, c.level), ...styleChips(c)),
      h('div', { class: 'gm-ph' }, h('h3', {}, 'About this opening'), pr.frames.length > 1 ? h('span', { class: 'gm-fcount' }, `Picture ${fi + 1} / ${pr.frames.length}`) : null),
      h('div', { class: 'mono elo ov-line' }, c.san.slice(0, ply).map((x, i) => numbered(i, x)).join(' ')),
      h('div', { class: 'ln-text v-inset gm-frame', html: `<p>${f.text}</p>` }));
    const cols = [...new Set((f.arrows || []).map(a => a[2] || 'green'))];
    if (cols.length) panel.append(h('div', { class: 'gm-legend' }, ...cols.map(k => h('span', {}, h('i', { class: 'gm-sw ' + k }), ARROW_LEGEND[k] || ''))));
    if (pr.frames.length > 1) {
      const fr = h('div', { class: 'btn-grid' }); fr.style.gridTemplateColumns = '1fr 1fr';
      fr.append(VGUI.button('‹ Picture', () => openOverview(c, (fi + pr.frames.length - 1) % pr.frames.length)), VGUI.button('Picture ›', () => openOverview(c, (fi + 1) % pr.frames.length)));
      panel.append(fr);
    }
    panel.append(h('div', { class: 'gm-glance' },
      h('div', { class: 'gm-gl v-inset accent' }, h('div', { class: 'gm-gl-h' }, 'Why play it'), h('p', {}, pr.why)),
      h('div', { class: 'gm-gl v-inset' }, h('div', { class: 'gm-gl-h' }, 'What it sets up'), h('ul', {}, ...pr.sets.map(x => h('li', {}, x)))),
      h('div', { class: 'gm-gl v-inset' }, h('div', { class: 'gm-gl-h' }, 'Who it suits'), h('p', {}, pr.suits),
        h('div', { class: 'ov-risk' }, h('span', {}, 'Risk'), h('span', { class: 'ov-meter r' + pr.risk }, ...[1, 2, 3, 4].map(i => h('i', { class: i <= pr.risk ? 'on' : '' }))), h('b', {}, RISK[pr.risk])))));
    const g = h('div', { class: 'btn-grid' }); g.style.gridTemplateColumns = '1fr 1fr';
    g.append(VGUI.button('Start learning ▸', () => openCourse(c, 'learn'), 'primary'), VGUI.button('Practice from memory', () => openCourse(c, 'practice')));
    panel.append(g);
  }

  function numbered(i, san) {
    const n = Math.floor(i / 2) + 1;
    return i % 2 === 0 ? `${n}.${san}` : `${n}...${san}`;
  }

  function showCourse(animate, ms) {
    const c = K.c;
    const last = K.pos.stack.length ? K.pos.stack[K.pos.stack.length - 1].m : 0;
    const myTurn = K.ply < c.uci.length && K.pos.turn === K.side;
    bv.set(K.pos, { flipped: K.side === C.BLACK, interactive: myTurn && K.phase !== 'done' ? K.side : null,
      lastMove: last ? [C.mFrom(last), C.mTo(last)] : null, animate: animate && last ? [C.mFrom(last), C.mTo(last)] : null, animMs: ms });
    bv.marks({});
    if (myTurn && K.phase === 'learn') {
      const m = K.pos.uciToMove(c.uci[K.ply]);
      bv.arrows([[C.mFrom(m), C.mTo(m), 'green']]);
    } else bv.arrows([]);
    renderCoursePanel();
  }

  function renderCoursePanel(feedback, kind) {
    const c = K.c, panel = $('lnPanel'), n = c.uci.length;
    panel.innerHTML = '';
    panel.append(
      h('div', { class: 'crumb' }, h('button', { class: 'link', onclick: () => { VGUI.UI.click(); hubTab = 'courses'; showHub(); } }, '‹ Opening courses'), ` / ${c.family}`),
      h('div', { class: 'ln-title' }, c.name),
      h('div', { class: 'chips' }, h('span', { class: 'chip' }, `As ${sideName(c.side)}`), h('span', { class: 'chip' }, 'ECO ' + c.eco), h('span', { class: 'chip' }, c.level),
        c.gambit ? h('span', { class: 'chip' }, 'Gambit') : null,
        h('span', { class: 'chip ' + (K.phase === 'practice' ? 'done' : '') }, K.phase === 'practice' ? 'Practice from memory' : K.phase === 'learn' ? 'Learning' : 'Complete')),
      h('div', { class: 'steps-bar fill-bar' }, h('i', { class: 'fill', style: { width: (K.ply / n * 100) + '%' } })));
    // moves so far
    const mv = h('div', { class: 'op-moves v-inset' });
    for (let i = 0; i < K.ply; i++) mv.append(h('span', { class: 'op-mv' + (i === K.ply - 1 ? ' cur' : '') }, numbered(i, c.san[i])));
    if (!K.ply) mv.append(h('span', { class: 'elo' }, 'Starting position'));
    panel.append(mv);

    if (K.phase === 'done') return renderCourseEnd(panel);

    const box = h('div', { class: 'ln-text v-inset course-notes' });
    if (K.lastNote != null) {
      const i = K.lastNote;
      box.append(h('p', {}, h('b', { class: i % 2 === (K.side === C.WHITE ? 0 : 1) ? 'me' : 'them' }, numbered(i, c.san[i])), ' ', c.moves[i][1]));
    } else if (K.ply === 0) box.append(h('p', {}, c.summary));
    if (K.ply < n && K.pos.turn === K.side) {
      if (K.phase === 'learn') box.append(h('p', { class: 'your' }, h('b', {}, `Your move: ${numbered(K.ply, c.san[K.ply])}`), ' ', c.moves[K.ply][1]));
      else box.append(h('p', { class: 'your' }, h('b', {}, 'Your move.'), ' Play the next move of the line from memory.'));
    } else if (K.ply < n) box.append(h('p', { class: 'elo' }, `${sideName(c.side === 'w' ? 'b' : 'w')} is thinking...`));
    panel.append(box);
    panel.append(h('div', { class: 'status' + (kind === 'good' ? ' good' : kind === 'bad' ? ' check' : ''), id: 'lnStatus' },
      feedback || (K.phase === 'learn' ? 'Play the move shown by the green arrow.' : `Move ${Math.floor(K.ply / 2) + 1}. ${K.mistakes ? K.mistakes + ' mistake' + (K.mistakes > 1 ? 's' : '') + ' so far.' : 'No mistakes so far.'}`)));
    const g = h('div', { class: 'btn-grid' });
    g.style.gridTemplateColumns = 'repeat(2, 1fr)';
    g.append(
      K.phase === 'practice' ? VGUI.button('Hint', courseHint) : VGUI.button('Practice', () => openCourse(c, 'practice')),
      VGUI.button('Restart', () => openCourse(c, K.phase)),
      window.OpeningProfiles && OpeningProfiles[c.id] ? VGUI.button('About this opening', () => openOverview(c, 0)) : null,
      VGUI.button('All courses', () => { hubTab = 'courses'; showHub(); }));
    panel.append(g);
  }

  function renderCourseEnd(panel) {
    const c = K.c, st = courseStatus(c);
    const perfect = K.phase === 'done' && K.finished === 'practice' && K.mistakes === 0;
    panel.append(h('div', { class: 'go-result' }, K.finished === 'practice' ? (perfect ? 'MASTERED' : 'LINE COMPLETE') : 'LINE LEARNED'));
    panel.append(h('p', { class: 'center elo' }, K.finished === 'practice'
      ? (perfect ? 'You played the whole line from memory without a mistake.' : `You finished with ${K.mistakes} mistake${K.mistakes === 1 ? '' : 's'}. Practice again for a perfect run.`)
      : 'Now practice it from memory, without arrows or notes.'));
    panel.append(h('div', { class: 'ln-text v-inset' },
      h('p', {}, h('b', {}, 'Plans from here')), h('ul', {}, ...c.plans.map(x => h('li', {}, x))),
      h('p', { class: 'watch' }, h('b', {}, 'Watch out: '), c.watch)));
    const g = h('div', { class: 'btn-grid' });
    g.style.gridTemplateColumns = '1fr 1fr';
    g.append(
      VGUI.button(K.finished === 'practice' && perfect ? 'Practice again' : 'Practice from memory', () => openCourse(c, 'practice'), 'primary'),
      VGUI.button('Play it vs a bot', () => window.App.playLine({ uci: c.uci, name: c.name }, K.side)),
      VGUI.button('Learn again', () => openCourse(c, 'learn')),
      VGUI.button('All courses', () => { hubTab = 'courses'; showHub(); }));
    panel.append(g);
    const all = courseList(), k = all.indexOf(c);
    const nextC = all.slice(k + 1).concat(all.slice(0, k)).find(x => x.side === c.side && !courseStatus(x));
    if (nextC && st) panel.append(h('div', { class: 'next-course' }, h('span', { class: 'elo' }, 'Next suggestion'), VGUI.button(`${nextC.name} (as ${sideName(nextC.side)})`, () => openCourse(nextC))));
  }

  function courseAuto() {
    if (mode !== 'course' || K.phase === 'done') return;
    const c = K.c;
    if (K.ply >= c.uci.length) return courseDone();
    if (K.pos.turn === K.side) return;
    const token = K;
    setTimeout(() => {
      if (mode !== 'course' || K !== token) return;
      const m = K.pos.uciToMove(c.uci[K.ply]);
      K.pos.make(m);
      K.lastNote = K.ply;
      K.ply++;
      showCourse(true, 420);
      if (K.ply >= c.uci.length) setTimeout(() => { if (K === token) courseDone(); }, 600);
    }, K.ply === 0 ? 700 : 650);
  }

  function courseHint() {
    if (K.ply >= K.c.uci.length || K.pos.turn !== K.side) return;
    const m = K.pos.uciToMove(K.c.uci[K.ply]);
    bv.marks({ [C.mFrom(m)]: 'hint' });
    if (K.fails >= 1) bv.arrows([[C.mFrom(m), C.mTo(m), 'blue']]);
    K.hinted = true;
  }

  function courseMove(m, animate) {
    if (K.phase === 'done' || K.pos.turn !== K.side) return;
    const want = K.c.uci[K.ply];
    const u = C.moveToUci(m);
    const before = K.pos;
    if (u !== want) {
      K.fails++;
      if (K.phase === 'practice' && K.fails === 1) K.mistakes++;
      const wm = before.uciToMove(want);
      const san = before.san(m);
      before.make(m);
      const book = Openings.isBookPosition(before.fen());
      bv.set(before, { flipped: K.side === C.BLACK, interactive: null, lastMove: [C.mFrom(m), C.mTo(m)], animate: animate ? [C.mFrom(m), C.mTo(m)] : null });
      bv.marks({ [C.mTo(m)]: 'bad' });
      const msg = K.phase === 'learn' ? 'That\'s not the move in this line. Follow the green arrow.'
        : book ? `${san} is a real opening move too, but this course plays a different move here.` : `${san} is not part of this line. ${K.fails >= 2 ? 'Here is the move.' : 'Try again.'}`;
      renderCoursePanel(msg, 'bad');
      setTimeout(() => {
        if (mode !== 'course') return;
        before.unmake();
        showCourse();
        if (K.phase === 'practice' && K.fails >= 2) bv.arrows([[C.mFrom(wm), C.mTo(wm), 'blue']]);
        renderCoursePanel(msg, 'bad');
      }, 700);
      return;
    }
    K.pos.make(m);
    K.lastNote = K.ply;
    K.ply++;
    K.fails = 0;
    showCourse(animate);
    renderCoursePanel(K.phase === 'practice' ? 'Correct!' : 'Good. That\'s the move.', 'good');
    courseAuto();
  }

  function courseDone() {
    if (K.phase === 'done') return;
    const c = K.c;
    K.finished = K.phase;
    K.phase = 'done';
    const prev = courseStatus(c);
    if (K.finished === 'practice' && K.mistakes === 0) done['course:' + c.id] = 'mastered';
    else if (!prev) done['course:' + c.id] = 'learned';
    saveDone();
    showCourse();
  }

  // =====================================================================
  //  Opening quiz: name the opening from the position
  // =====================================================================
  const QKEY = 'quiz:best';
  const family = name => name.split(':')[0].replace(/,.*$/, '').trim();

  function renderQuizHub(page) {
    const best = done[QKEY] || 0;
    const learned = courseList().filter(c => courseStatus(c));
    page.append(
      h('div', { class: 'quiz-cards' },
        h('div', { class: 'v-inset quiz-card' },
          h('div', { class: 'cc-name' }, 'Name the opening'),
          h('p', { class: 'cc-sum' }, `You see a position from a real opening. Pick its name from four choices. ${Openings.library.length} openings and gambits.`),
          h('div', { class: 'cc-meta' }, `Best streak: ${best}`),
          VGUI.button('Start quiz', startQuiz, 'primary')),
        h('div', { class: 'v-inset quiz-card' },
          h('div', { class: 'cc-name' }, 'Course drill'),
          h('p', { class: 'cc-sum' }, learned.length ? `Practice a random course you have learned (${learned.length} so far), from memory.` : 'Learn an opening course first. Then this drill picks one of your courses at random for you to play from memory.'),
          h('div', { class: 'cc-meta' }, `${courseList().filter(c => courseStatus(c) === 'mastered').length} mastered`),
          (() => { const b = VGUI.button('Random drill', () => { const l = courseList().filter(c => courseStatus(c)); openCourse(l[Math.floor(Math.random() * l.length)], 'practice'); }, 'primary'); b.disabled = !learned.length; return b; })())));
  }

  function startQuiz() {
    mode = 'quiz';
    Q = { score: 0, streak: 0, asked: 0, seen: new Set() };
    showView();
    nextQuestion();
  }

  function nextQuestion() {
    const lib = Openings.library.filter(l => l.uci.length >= 4);
    let line;
    for (let t = 0; t < 30; t++) { line = lib[Math.floor(Math.random() * lib.length)]; if (!Q.seen.has(line.name)) break; }
    Q.seen.add(line.name);
    const fam = family(line.name);
    const pool = lib.filter(l => family(l.name) !== fam);
    const opts = [line];
    while (opts.length < 4 && pool.length) {
      const o = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      if (!opts.some(x => family(x.name) === family(o.name))) opts.push(o);
    }
    opts.sort(() => Math.random() - 0.5);
    Q.line = line; Q.opts = opts; Q.answered = null;
    const pos = new C.Position();
    line.uci.forEach(u => pos.make(pos.uciToMove(u)));
    const last = pos.stack[pos.stack.length - 1].m;
    bv.set(pos, { flipped: false, interactive: null, lastMove: [C.mFrom(last), C.mTo(last)] });
    bv.arrows([]); bv.marks({});
    renderQuiz();
  }

  function renderQuiz() {
    const panel = $('lnPanel');
    panel.innerHTML = '';
    panel.append(
      h('div', { class: 'crumb' }, h('button', { class: 'link', onclick: () => { VGUI.UI.click(); hubTab = 'quiz'; showHub(); } }, '‹ Opening quiz')),
      h('div', { class: 'pz-top' }, h('div', {}, h('div', { class: 'ln-title' }, 'Name the opening'), h('div', { class: 'elo' }, `Question ${Q.asked + 1}`)),
        h('div', { class: 'pz-streak' }, h('b', {}, String(Q.streak)), h('span', {}, 'streak'), h('small', {}, `best ${done[QKEY] || 0}`))),
      h('div', { class: 'ln-text v-inset' }, Q.answered == null ? 'Which opening is this? The last move played is highlighted.' : ''));
    const box = panel.lastChild;
    const list = h('div', { class: 'quiz-opts' });
    Q.opts.forEach((o, i) => {
      const b = VGUI.button(o.name, () => answerQuiz(i));
      if (Q.answered != null) {
        b.disabled = true;
        if (o === Q.line) b.classList.add('right');
        else if (i === Q.answered) b.classList.add('wrong');
      }
      list.append(b);
    });
    panel.append(list);
    if (Q.answered != null) {
      const ok = Q.opts[Q.answered] === Q.line, l = Q.line;
      box.innerHTML = '';
      box.append(h('p', {}, h('b', { class: ok ? 'me' : 'bad' }, ok ? 'Correct!' : 'Not quite.'), ` This is the ${l.name} (${l.eco}).`),
        h('p', { class: 'mono' }, sanLine(l.uci).join(' ')), l.desc ? h('p', {}, l.desc) : null);
      const g = h('div', { class: 'btn-grid' });
      g.style.gridTemplateColumns = '1fr 1fr';
      g.append(VGUI.button('Next question', () => { Q.asked++; nextQuestion(); }, 'primary'), VGUI.button('Study this opening', () => openOpening(l)));
      panel.append(g);
    }
  }

  function answerQuiz(i) {
    if (Q.answered != null) return;
    Q.answered = i;
    if (Q.opts[i] === Q.line) {
      Q.score++; Q.streak++;
      if (Q.streak > (done[QKEY] || 0)) { done[QKEY] = Q.streak; saveDone(); }
    } else Q.streak = 0;
    renderQuiz();
  }

  function onMove(m, animate) {
    if (mode === 'lesson') lessonMove(m, animate);
    else if (mode === 'opening') openingMove(m, animate);
    else if (mode === 'course') courseMove(m, animate);
    else if (mode === 'vision') BoardVision.onMove(m);
    else if (mode === 'think') ThinkCourse.onMove(m);
    else if (mode === 'greats') Masters.onMove(m);
  }

  window.LearnPage = {
    admin: {
      reset() { Object.keys(done).forEach(k => delete done[k]); saveDone(); if (mounted && !mode) showHub(); },
      completeAll() { LESSONS.forEach(ch => ch.lessons.forEach(l => { done[l.id] = true; })); saveDone(); if (mounted && !mode) showHub(); },
    },
    show() { mount(); if (!mode) showHub(); else bv.render(); },
    // leaving the Learn page: a Board Vision drill stops (no voice from another page)
    leave() { if (mode === 'vision') { BoardVision.stop(); mode = null; } if (mode === 'think') { ThinkCourse.stop(); mode = null; } if (mode === 'greats') { Masters.stop(); mode = null; } },
    openVision() { mount(); hubTab = 'vision'; showHub(); },
    openPath() { mount(); hubTab = 'path'; pathReturn = false; if (mode) { this.leave(); } showHub(); },
    hub: showHub,
    openCourse(id) { const c = courseList().find(x => x.id === id); if (c) { mount(); openCourse(c); } },
    openOpeningByName(name) { const l = Openings.library.find(x => x.name === name); if (l) openOpening(l); },
  };
})();
