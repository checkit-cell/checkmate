/*
 * path.js — the Learning Path: one guided route from "how the pieces move" to attacking chess.
 *
 * It reuses what the site already has (lessons, Stop blundering, Board vision, opening courses,
 * Play like the greats, puzzles and bot games) and orders it into units, easy to hard.
 * A short placement quiz picks the starting unit. Units before it stay open for optional review.
 * The next unit unlocks when the current one is finished (or the player skips ahead).
 *
 * Progress is read from the existing stores, so anything done elsewhere on the site counts here too.
 * Path state keys (in Learn's progress store): lp:start (unit index), lp:pz:<step> (puzzle baseline).
 */
(function () {
  'use strict';
  const { h } = VGUI;

  // ------------------------------------------------------------------ the path
  // step kinds: chapter (Lessons chapter), think, vision, course, master, quiz {n}, puzzles {n}, game {win, elo}
  const UNITS = [
    { title: 'The pieces', blurb: 'The board and how every piece moves, including castling, en passant and promotion.',
      steps: [{ kind: 'chapter', id: 'rules' }, { kind: 'chapter', id: 'special' }, { kind: 'vision', id: 'intro' }, { kind: 'vision', id: 'find' }] },
    { title: 'Check, mate and piece values', blurb: 'How games end, what each piece is worth, and your first checkmates. Then play your first game.',
      steps: [{ kind: 'chapter', id: 'check' }, { kind: 'chapter', id: 'material' }, { kind: 'chapter', id: 'mates' }, { kind: 'game' }] },
    { title: 'Stop hanging pieces', blurb: 'The habit that wins the most games at every level: check what is loose and what your opponent threatens.',
      steps: [{ kind: 'think', id: 'habit' }, { kind: 'think', id: 'loose' }, { kind: 'think', id: 'threat' }, { kind: 'puzzles', n: 5 }] },
    { title: 'Tactics', blurb: 'Forks, pins, skewers and discovered attacks, and how to spot them in your games.',
      steps: [{ kind: 'chapter', id: 'tactics' }, { kind: 'think', id: 'spot' }, { kind: 'vision', id: 'name' }, { kind: 'puzzles', n: 10 }] },
    { title: 'Opening principles', blurb: 'Develop fast, castle, fight for the center. Learn your first real opening.',
      steps: [{ kind: 'chapter', id: 'openings101' }, { kind: 'master', id: 'morphy' }, { kind: 'course', id: 'italian' }, { kind: 'quiz', n: 3 }] },
    { title: 'Safe moves and plans', blurb: 'Check every move for blunders, see your opponent\'s ideas, and know what to do after the opening.',
      steps: [{ kind: 'think', id: 'safe' }, { kind: 'think', id: 'plan' }, { kind: 'think', id: 'worst' }, { kind: 'master', id: 'petrosian' }, { kind: 'game', win: true, elo: 600 }] },
    { title: 'Endgames', blurb: 'The king as a fighter, passed pawns and simple technique to turn an advantage into a win.',
      steps: [{ kind: 'chapter', id: 'endgames' }, { kind: 'master', id: 'capablanca' }, { kind: 'master', id: 'carlsen' }, { kind: 'puzzles', n: 10 }] },
    { title: 'Strategy', blurb: 'Active pieces, weak pawns and squares, and a solid defense to answer 1.e4.',
      steps: [{ kind: 'master', id: 'fischer' }, { kind: 'master', id: 'nimzowitsch' }, { kind: 'course', id: 'caro' }, { kind: 'vision', id: 'call' }, { kind: 'game', win: true, elo: 1000 }] },
    { title: 'Attack and calculation', blurb: 'Sacrifices, opening preparation, a gambit of your own and calculating without seeing the board.',
      steps: [{ kind: 'master', id: 'tal' }, { kind: 'master', id: 'kasparov' }, { kind: 'course', id: 'evans' }, { kind: 'chapter', id: 'famous' }, { kind: 'vision', id: 'memory' }, { kind: 'game', win: true, elo: 1400 }] },
  ];

  const PLACEMENT = [
    { q: 'How well do you know the rules?', a: [['I\'m completely new', 0], ['I know how the pieces move', 1], ['I know all the rules, including castling, en passant and checkmate', 2]] },
    { q: 'How much have you played?', a: [['Hardly at all', 0], ['Casually, with friends or in apps', 2], ['Regularly online', 3], ['In a club or tournaments', 5]] },
    { q: 'Do you know your rating?', a: [['No idea', 0], ['Under 800', 2], ['800 to 1200', 3], ['1200 to 1600', 5], ['Over 1600', 7]] },
  ];

  const KIND = { chapter: 'Lesson', think: 'Stop blundering', vision: 'Board vision', course: 'Opening course', master: 'Play like the greats', quiz: 'Opening quiz', puzzles: 'Puzzles', game: 'Play' };
  const ICON = { chapter: '📖', think: '🛡', vision: '👁', course: '♞', master: '★', quiz: '?', puzzles: '🧩', game: '⚔' };

  // ------------------------------------------------------------------ progress
  const puzzleStats = () => { try { return JSON.parse(localStorage.getItem('checkmate.puzzles.v1')) || {}; } catch (e) { return {}; } };
  const history = () => (window.App && App.profile ? App.profile().history || [] : []).filter(r => !r.online);
  const key = (u, i) => `${u}.${i}`;

  function label(st) {
    switch (st.kind) {
      case 'chapter': { const c = (window.LESSONS || []).find(x => x.id === st.id); return c ? c.title : st.id; }
      case 'think': { const l = window.ThinkCourse && ThinkCourse.LEVELS.find(x => x.id === st.id); return l ? l.title : st.id; }
      case 'vision': { const l = window.BoardVision && BoardVision.LEVELS.find(x => x.id === st.id); return l ? l.title : st.id; }
      case 'course': { const c = window.Courses && Courses.COURSES.find(x => x.id === st.id); return c ? c.name : st.id; }
      case 'master': { const m = window.Masters && Masters.MASTERS.find(x => x.id === st.id); return m ? `Play like ${m.short}` : st.id; }
      case 'quiz': return `Name ${st.n} openings in a row`;
      case 'puzzles': return `Solve ${st.n} puzzles`;
      case 'game': return st.win ? `Beat a bot rated ${st.elo} or more` : 'Play a game against a bot';
    }
    return '';
  }

  // { done, have, need } for one step
  function status(st, u, i, store) {
    const get = k => store.get(k);
    switch (st.kind) {
      case 'chapter': {
        const c = (window.LESSONS || []).find(x => x.id === st.id);
        const ls = c ? c.lessons : [];
        const have = ls.filter(l => get(l.id)).length;
        return { done: ls.length > 0 && have === ls.length, have, need: ls.length };
      }
      case 'think': { const r = get('tk:' + st.id); return { done: r === true || !!(r && r.stars > 0) }; }
      case 'vision': { const r = get('bv:' + st.id); return { done: r === true || !!(r && r.stars > 0) }; }
      case 'course': return { done: !!get('course:' + st.id) };
      case 'master': { const r = get('gm:' + st.id); return { done: !!(r && r.stars > 0) }; }
      case 'quiz': { const b = get('quiz:best') || 0; return { done: b >= st.n, have: Math.min(b, st.n), need: st.n }; }
      case 'puzzles': {
        const base = get('lp:pz:' + key(u, i));
        const have = base == null ? 0 : Math.max(0, (puzzleStats().solved || 0) - base);
        return { done: have >= st.n, have: Math.min(have, st.n), need: st.n };
      }
      case 'game': {
        const hs = history();
        const ok = st.win ? hs.some(r => r.winner === r.player && r.elo >= st.elo) : hs.length > 0;
        return { done: ok };
      }
    }
    return { done: false };
  }
  const unitDone = (u, store) => UNITS[u].steps.every((st, i) => status(st, u, i, store).done);
  const unitCount = (u, store) => UNITS[u].steps.filter((st, i) => status(st, u, i, store).done).length;
  function isOpen(u, store) {
    const start = store.get('lp:start') || 0;
    if (u <= start) return true;
    for (let k = start; k < u; k++) if (!unitDone(k, store)) return false;
    return true;
  }
  // the first unfinished step from the starting unit on
  function nextStep(store) {
    const start = store.get('lp:start') || 0;
    for (let u = start; u < UNITS.length; u++) {
      if (!isOpen(u, store)) return null;
      const i = UNITS[u].steps.findIndex((st, k) => !status(st, u, k, store).done);
      if (i >= 0) return { u, i, st: UNITS[u].steps[i] };
    }
    return null;
  }

  // ------------------------------------------------------------------ hub
  let api = null, expanded = {};
  function renderHub(page, a) {
    api = a;
    const store = a.store;
    if (store.get('lp:start') == null) return renderPlacement(page);
    const start = store.get('lp:start');
    let total = 0, done = 0;
    for (let u = start; u < UNITS.length; u++) { total += UNITS[u].steps.length; done += unitCount(u, store); }
    const nx = nextStep(store);
    page.append(h('div', { class: 'lp-head' },
      h('div', { class: 'lp-head-l' },
        h('p', { class: 'vz-lead' }, 'One route from the basics to strong, confident chess. Follow the steps in order: each unit unlocks the next one. Everything you finish elsewhere on the site counts here too.'),
        h('div', { class: 'lp-bar' }, h('i', { style: { width: (total ? done / total * 100 : 0) + '%' } })),
        h('div', { class: 'elo' }, `${done} of ${total} steps done`)),
      nx ? h('div', { class: 'lp-next v-inset' },
        h('div', { class: 'gm-gl-h' }, `Up next · Unit ${nx.u + 1}`),
        h('div', { class: 'lp-next-name' }, label(nx.st)),
        h('div', { class: 'elo' }, KIND[nx.st.kind]),
        VGUI.button('Continue ▸', () => launch(nx.u, nx.i), 'primary'))
        : h('div', { class: 'lp-next v-inset' }, h('div', { class: 'gm-gl-h' }, 'Path complete'), h('p', {}, 'You have finished every unit. Keep playing rated games and puzzles, and revisit any course you like.'))));

    const list = h('div', { class: 'lp-units' });
    UNITS.forEach((un, u) => {
      const open = isOpen(u, store), fin = unitDone(u, store), review = u < start;
      const isCur = nx && nx.u === u;
      const showSteps = isCur || expanded[u] || (open && !review && !fin);
      const state = fin ? 'done' : isCur ? 'current' : !open ? 'locked' : review ? 'review' : 'open';
      const chip = { done: '✓ Done', current: 'In progress', locked: 'Locked', review: 'Optional review', open: 'Open' }[state];
      const card = h('div', { class: `lp-unit v-inset ${state}` },
        h('div', { class: 'lp-unit-top', onclick: () => { VGUI.UI.click(); expanded[u] = !showSteps; rerender(page); } },
          h('div', { class: 'lp-num' }, String(u + 1)),
          h('div', { class: 'lp-unit-id' }, h('div', { class: 'lp-unit-title' }, un.title, h('span', { class: 'chip' + (fin ? ' done' : '') }, chip)), h('div', { class: 'v-desc' }, un.blurb)),
          h('div', { class: 'lp-unit-count elo' }, `${unitCount(u, store)} / ${un.steps.length}`)));
      if (showSteps) {
        const steps = h('div', { class: 'lp-steps' });
        un.steps.forEach((st, i) => {
          const s = status(st, u, i, store);
          const prog = s.need ? ` · ${s.have} / ${s.need}` : '';
          steps.append(h('div', { class: 'lp-step' + (s.done ? ' done' : '') + (isCur && nx.i === i ? ' next' : '') },
            h('span', { class: 'lp-ic' }, s.done ? '✓' : ICON[st.kind]),
            h('div', { class: 'lp-step-id' }, h('div', {}, label(st)), h('div', { class: 'elo' }, KIND[st.kind] + prog)),
            open ? VGUI.button(s.done ? 'Again' : 'Start', () => launch(u, i), !s.done && isCur && nx.i === i ? 'primary' : '') : null));
        });
        card.append(steps);
        if (!open) card.append(h('div', { class: 'lp-skip' }, 'Finish the units before this one to unlock it, or ',
          h('button', { class: 'link', onclick: () => { VGUI.UI.click(); store.set('lp:start', u); expanded = {}; rerender(page); } }, 'skip ahead to here'), '.'));
      }
      list.append(card);
    });
    page.append(list);
    page.append(h('div', { class: 'lp-foot' }, h('button', { class: 'link', onclick: () => { VGUI.UI.click(); store.set('lp:start', null); rerender(page); } }, 'Retake the placement questions')));
  }
  function rerender(page) { page.innerHTML = ''; renderHub(page, api); }

  function renderPlacement(page) {
    const ans = PLACEMENT.map(() => null);
    const box = h('div', { class: 'lp-place' });
    box.append(h('div', { class: 'lp-place-intro' },
      h('h3', {}, 'Where should you start?'),
      h('p', { class: 'vz-lead' }, 'The Learning Path takes you from the basics to strong chess, one step at a time, using lessons, drills, courses, puzzles and games. Answer three quick questions and we\'ll skip what you already know. You can always go back to earlier units.')));
    PLACEMENT.forEach((q, i) => {
      const opts = h('div', { class: 'gm-opts' });
      q.a.forEach(([text], j) => opts.append(h('button', { class: 'v-btn small', onclick: e => {
        VGUI.UI.click(); ans[i] = j;
        opts.querySelectorAll('.v-btn').forEach(b => b.classList.toggle('on', b === e.currentTarget));
        go.disabled = ans.some(x => x == null);
      } }, text)));
      box.append(h('div', { class: 'gm-q' }, h('b', {}, `${i + 1}. ${q.q}`), opts));
    });
    const go = VGUI.button('Build my path', () => place(ans), 'primary');
    go.disabled = true;
    const g = h('div', { class: 'btn-grid' }); g.style.gridTemplateColumns = '1fr 1fr';
    g.append(go, VGUI.button('Start from the very beginning', () => { api.store.set('lp:start', 0); rerender(page); }));
    box.append(g);
    page.append(box);
    function place(a) {
      const rules = PLACEMENT[0].a[a[0]][1], played = PLACEMENT[1].a[a[1]][1], rating = PLACEMENT[2].a[a[2]][1];
      let start = rules;
      if (rules === 2) start = Math.max(2, played, rating);
      else if (rules === 1) start = 1;
      start = Math.min(start, UNITS.length - 2);
      api.store.set('lp:start', start);
      rerender(page);
      if (window.App) App.toast(start ? `You start at Unit ${start + 1}: ${UNITS[start].title}. Earlier units are open for review.` : 'You start at the very beginning. Have fun!');
    }
  }

  // ------------------------------------------------------------------ launching a step
  function launch(u, i) {
    const st = UNITS[u].steps[i];
    if (st.kind === 'puzzles' && api.store.get('lp:pz:' + key(u, i)) == null) api.store.set('lp:pz:' + key(u, i), puzzleStats().solved || 0);
    api.open(st);
  }

  window.LearningPath = { UNITS, renderHub, nextStep: () => (api ? nextStep(api.store) : null), label };
})();
