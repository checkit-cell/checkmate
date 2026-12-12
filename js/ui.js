/* ui.js — home page, game screen, bot + analysis hookup, rating and history. */
(function () {
  'use strict';

  const C = ChessCore(window);
  Openings.build(C);
  const grader = Grader.make(C, Openings);
  const { h } = VGUI;
  const $ = id => document.getElementById(id);
  const set = k => Settings.get(k);
  const VAL = C.PIECE_VALUES;

  const ANIM_MS = { none: 0, fast: 100, normal: 170, slow: 300 };
  const SAVE_KEY = 'checkmate.save.v4';
  const PROFILE_KEY = 'checkmate.profile.v1';
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* no storage */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
  };

  // [id, label, base minutes, increment seconds]
  const TCS = [
    ['none', 'No timer', 0, 0],
    ['1+0', '1 min', 1, 0], ['1+1', '1 | 1', 1, 1], ['2+1', '2 | 1', 2, 1],
    ['3+2', '3 | 2', 3, 2], ['5+0', '5 min', 5, 0], ['5+5', '5 | 5', 5, 5],
    ['10+0', '10 min', 10, 0], ['15+10', '15 | 10', 15, 10], ['30+0', '30 min', 30, 0],
    ['10+5', '10 | 5', 10, 5], ['20+0', '20 min', 20, 0], ['60+0', '60 min', 60, 0],
  ];
  const TC_GROUPS = [['Bullet', ['1+0', '1+1', '2+1']], ['Blitz', ['3+2', '5+0', '5+5']], ['Rapid', ['10+0', '15+10', '30+0', '10+5', '20+0', '60+0']]];
  const VARIANTS = [
    ['standard', 'Standard'],
    ['oddsQ', 'Odds: bot plays without its queen'],
    ['oddsR', 'Odds: bot plays without a rook'],
    ['oddsN', 'Odds: bot plays without a knight'],
    ['oddsP', 'Odds: bot plays without its f-pawn'],
    ['fen', 'Custom position (FEN)'],
  ];
  const tcLabel = id => { const t = TCS.find(x => x[0] === id); return t ? t[1] : 'No timer'; };

  const S = {
    game: null, bot: null, elo: 1200, player: C.WHITE, flipped: false, assists: {},
    selected: -1, targets: [], lastMove: null, hint: null, viewPly: null,
    over: false, result: null, thinking: false, reqId: 0, drag: null, review: false, rated: false,
    tc: null, clock: [0, 0], clockStart: 0, paused: false, pausedAt: 0,
    marks: new Set(), userArrows: [], rdrag: null, spoken: new Set(), lastDrawOffer: -99, lowTimeSaid: false,
    gr: { showBest: true, retry: null, mineOnly: false },
  };

  // =====================================================================
  //  Profile: rating + game history (stored in the browser)
  // =====================================================================
  const profile = Object.assign({ rating: 400, games: 0, w: 0, l: 0, d: 0, best: null, history: [] }, store.get(PROFILE_KEY) || {});
  const saveProfile = () => store.set(PROFILE_KEY, profile);
  const ratingText = () => profile.rating + (profile.games < 5 ? '?' : '');

  // =====================================================================
  //  Engine workers (handleJob is stringified into each worker)
  // =====================================================================
  function handleJob(API, eng, d) {
    var pos = new API.Position(d.fen);
    for (var i = 0; i < d.moves.length; i++) pos.make(pos.uciToMove(d.moves[i]));
    if (d.type === 'eval') {
      var r = eng.analyze(pos, d.time, d.depth);
      var w = function (x) { return x == null ? null : (pos.turn === 0 ? x : -x); };
      return { score: w(r.score), best: API.moveToUci(r.best), depth: r.depth, second: w(r.second) };
    }
    // opening book: stronger bots know more theory
    if (d.book && d.book.length && d.moves.length < 4 + d.elo / 120 && Math.random() < 0.92) {
      var total = 0, k;
      for (k = 0; k < d.book.length; k++) total += d.book[k].weight;
      var roll = Math.random() * total;
      for (k = 0; k < d.book.length; k++) { roll -= d.book[k].weight; if (roll <= 0 && pos.uciToMove(d.book[k].uci)) return d.book[k].uci; }
    }
    var lv = API.levelForElo(d.elo);
    if (d.noErrors) lv.good = lv.inacc = lv.mistake = lv.blunder = 0;
    if (d.clock != null) lv.time = Math.max(60, Math.min(lv.time, d.clock / 30 + d.inc * 0.7));
    return API.moveToUci(eng.think(pos, lv));
  }

  function makeEngine() {
    let worker = null, local = null, nextId = 1;
    const pending = new Map();
    const runLocal = d => { local = local || new C.Engine(); return handleJob(C, local, d); };
    try {
      const src = ChessCore.toString() + '\n' + handleJob.toString() +
        '\nvar API = ChessCore(null), eng = new API.Engine();' +
        '\nself.onmessage = function (e) { self.postMessage({ id: e.data.id, result: handleJob(API, eng, e.data) }); };';
      worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'application/javascript' })));
      worker.onmessage = e => {
        const p = pending.get(e.data.id);
        if (p) { pending.delete(e.data.id); p.resolve(e.data.result); }
      };
      worker.onerror = () => {
        worker = null;
        for (const [id, p] of pending) { pending.delete(id); p.resolve(runLocal(p.data)); }
      };
    } catch (err) { worker = null; }
    return {
      run(data) {
        data.id = nextId++;
        return new Promise(resolve => {
          if (worker) { pending.set(data.id, { resolve, data }); worker.postMessage(data); }
          else setTimeout(() => resolve(runLocal(data)), 30);
        });
      },
    };
  }
  const botEngine = makeEngine();
  const evalEngine = makeEngine();

  // =====================================================================
  //  Sound
  // =====================================================================
  let actx = null;
  function tone(freq, dur, type, vol, when) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const t = actx.currentTime + (when || 0);
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type || 'triangle';
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(Math.max(0.0002, (vol || 0.15) * set('volume') / 70), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(actx.destination);
      o.start(t); o.stop(t + dur);
    } catch (e) { /* audio unavailable */ }
  }
  const sfx = fn => () => { if (set('sound')) fn(); };
  const sounds = {
    move: sfx(() => tone(420, 0.07, 'triangle', 0.2)),
    capture: sfx(() => { tone(180, 0.09, 'square', 0.07); tone(140, 0.12, 'triangle', 0.18, 0.02); }),
    check: sfx(() => { tone(740, 0.08, 'square', 0.06); tone(560, 0.12, 'square', 0.06, 0.08); }),
    castle: sfx(() => { tone(420, 0.06); tone(380, 0.07, 'triangle', 0.18, 0.08); }),
    end: sfx(() => { tone(392, 0.15, 'triangle', 0.15); tone(523, 0.3, 'triangle', 0.15, 0.15); }),
    chat: sfx(() => tone(900, 0.05, 'sine', 0.08)),
  };
  const TOUCH = window.matchMedia && matchMedia('(pointer: coarse)').matches;
  VGUI.UI.click = () => { if (set('uiSounds')) tone(1500, 0.025, 'square', 0.03); };

  function soundFor(rec) {
    const st = S.game.status();
    if (st.over) return sounds.end();
    if (st.check) return sounds.check();
    if (C.mFlags(rec.m) & C.F_CASTLE) return sounds.castle();
    if (rec.captured) return sounds.capture();
    sounds.move();
  }

  // =====================================================================
  //  Board + viewing earlier positions
  // =====================================================================
  const boardEl = $('board');
  const arrowsEl = $('arrows');
  const squares = [];
  for (let i = 0; i < 64; i++) {
    const d = document.createElement('div');
    d.className = 'sq';
    boardEl.appendChild(d);
    squares.push(d);
  }
  const sqOfDisplay = i => (S.flipped ? 63 - i : i);
  const displayOfSq = s => (S.flipped ? 63 - s : s);
  const pieceCls = p => 'pc-' + ((p >> 3) ? 'b' : 'w') + ' PNBRQK'[p & 7];
  const pieceHTML = p => `<div class="piece ${pieceCls(p)}"></div>`;

  const curPly = () => S.viewPly == null ? S.game.moves.length : S.viewPly;
  let viewCache = null;
  function viewPos() {
    if (S.gr.retry && S.gr.retry.pos) return S.gr.retry.pos;
    if (S.viewPly == null) return S.game.pos;
    if (viewCache && viewCache.ply === S.viewPly && viewCache.n === S.game.moves.length) return viewCache.pos;
    const pos = new C.Position(S.game.startFen);
    for (let i = 0; i < S.viewPly; i++) pos.make(S.game.moves[i].m);
    viewCache = { ply: S.viewPly, n: S.game.moves.length, pos };
    return pos;
  }
  function goPly(p) {
    if (!S.game) return;
    if (S.gr.retry) S.gr.retry = null;
    const n = S.game.moves.length;
    p = Math.max(0, Math.min(n, p));
    S.viewPly = p === n ? null : p;
    S.selected = -1; S.targets = []; hidePromo();
    render(); renderMoves(); updateStatus();
  }

  function render() {
    if (!S.game) return;
    // pieces you can pick up block scrolling; a swipe anywhere else on the board scrolls the page (phones)
    boardEl.dataset.me = canInteract() ? ((S.gr.retry ? S.gr.retry.color : S.player) ? 'b' : 'w') : '';
    const pos = viewPos();
    const ply = curPly();
    const lastRec = S.game.moves[ply - 1];
    const lastMove = lastRec ? [C.mFrom(lastRec.m), C.mTo(lastRec.m)] : null;
    const checkSq = pos.inCheck() ? pos.kingSq[pos.turn] : -1;
    const showHL = set('highlightLast'), dots = set('showLegal');
    let badgeSq = -1, badgeHTML = '';
    if (S.assists.feedback && lastRec && !S.gr.retry) {
      const j = judge(ply - 1);
      if (j) { badgeSq = lastMove[1]; badgeHTML = `<div class="sq-badge">${Icons.badge(j.kind, 40)}</div>`; }
    }
    boardEl.classList.toggle('viewing', S.viewPly != null);
    for (let i = 0; i < 64; i++) {
      const s = sqOfDisplay(i), el = squares[i];
      const r = s >> 3, f = s & 7;
      let cls = 'sq ' + (((r + f) & 1) ? 'dark' : 'light');
      if (showHL && lastMove && (lastMove[0] === s || lastMove[1] === s)) cls += ' hl';
      if (S.selected === s) cls += ' sel';
      if (S.marks.has(s)) cls += ' mark';
      if (s === checkSq) cls += ' check';
      el.className = cls;
      let html = '';
      if (i % 8 === 0) html += `<span class="coord rank">${8 - r}</span>`;
      if (i >= 56) html += `<span class="coord file">${'abcdefgh'[f]}</span>`;
      const p = pos.board[s];
      if (p) html += pieceHTML(p);
      if (dots && S.targets.includes(s)) html += `<div class="dot${p ? ' cap' : ''}"></div>`;
      if (s === badgeSq) html += badgeHTML;
      el.innerHTML = html;
    }
    renderArrows();
    renderBars();
    renderEvalBar();
    renderEngineLine();
    renderReviewBox();
  }

  function animateMove(from, to) {
    const ms = ANIM_MS[set('animation')] || 0;
    if (!ms) return;
    const a = squares[displayOfSq(from)], b = squares[displayOfSq(to)];
    const el = b.querySelector('.piece');
    if (!el) return;
    const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
    el.style.transition = 'none';
    el.style.transform = `translate(${ra.left - rb.left}px, ${ra.top - rb.top}px)`;
    el.style.zIndex = 6;
    el.getBoundingClientRect();
    el.style.transition = `transform ${ms}ms ease-out`;
    el.style.transform = '';
  }

  // ---------- arrows ----------
  function center(s) { const i = displayOfSq(s); return [(i & 7) * 100 + 50, (i >> 3) * 100 + 50]; }
  function arrowPath(from, to) {
    const [x1, y1] = center(from), [x2, y2] = center(to);
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
    const ux = dx / len, uy = dy / len, px = -uy, py = ux;
    const w = 9, hw = 22, hl = 34, start = 22;
    const sx = x1 + ux * start, sy = y1 + uy * start, bx = x2 - ux * hl, by = y2 - uy * hl;
    const pts = [[sx + px * w, sy + py * w], [bx + px * w, by + py * w], [bx + px * hw, by + py * hw], [x2, y2],
      [bx - px * hw, by - py * hw], [bx - px * w, by - py * w], [sx - px * w, sy - py * w]];
    return 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L') + ' Z';
  }
  function renderArrows() {
    const list = [];
    const live = S.viewPly == null && !S.over && S.game.pos.turn === S.player;
    if (live && S.assists.threats) C.threats(S.game.pos).forEach(([a, b]) => list.push([a, b, 'rgba(225,55,40,.78)']));
    if (live && S.assists.suggest) {
      const r = evalCache.get(keyAt(S.game.moves.length));
      if (r && r.best) { const m = S.game.pos.uciToMove(r.best); if (m) list.push([C.mFrom(m), C.mTo(m), 'rgba(110,200,60,.82)']); }
    }
    if (S.hint && S.viewPly == null) list.push([S.hint[0], S.hint[1], 'rgba(70,165,255,.85)']);
    if (S.review) reviewArrows().forEach(a => list.push(a));
    S.userArrows.forEach(([a, b]) => list.push([a, b, 'rgba(255,170,0,.82)']));
    (S.guardArrow || []).forEach(a => list.push(a));
    arrowsEl.innerHTML = list.map(([a, b, c]) => `<path d="${arrowPath(a, b)}" fill="${c}"/>`).join('');
  }

  // ---------- player bars ----------
  function material(pos) {
    const start = [0, 8, 2, 2, 2, 1, 0];
    const count = [[0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0]];
    const b = pos.board;
    for (let s = 0; s < 64; s++) if (b[s]) count[b[s] >> 3][b[s] & 7]++;
    const captured = [[], []];
    let score = 0;
    for (let c = 0; c < 2; c++) {
      for (let t = 1; t <= 5; t++) {
        const missing = Math.max(0, start[t] - count[c ^ 1][t]);
        for (let k = 0; k < missing; k++) captured[c].push(t);
        score += (c === 0 ? 1 : -1) * VAL[t] * count[c][t];
      }
    }
    return { captured, adv: Math.round(score / 100) };
  }

  const youAvatar = size => {
    size = size || 40;
    const photo = window.Account && Account.user && Account.user.photo;
    if (photo) return `<img src="${String(photo).replace(/"/g, '&quot;')}" width="${size}" height="${size}" alt="" referrerpolicy="no-referrer" style="display:block;object-fit:cover">`;
    return Bots.avatar({ placeholder: true }, size);
  };
  // opponent from a saved game: real people (online games) get the no-picture silhouette
  const oppFor = rec => rec.online || rec.botId === 'online'
    ? { id: 'online', name: String(rec.botName || 'Opponent').replace(/ \(online\)$/, ''), title: 'Online opponent', elo: rec.elo, look: { placeholder: true } }
    : Bots.byId(rec.botId, rec.elo);

  function renderBars() {
    const topColor = S.flipped ? C.WHITE : C.BLACK;
    const mat = material(viewPos());
    const fill = (prefix, color) => {
      const isYou = color === S.player;
      $(prefix + 'Name').textContent = isYou ? 'You' : S.bot.name;
      $(prefix + 'Elo').textContent = isYou ? `(${ratingText()})` : `(${S.elo})`;
      const av = $(prefix + 'Avatar');
      const want = isYou ? 'you' : S.bot.id;
      if (av.dataset.who !== want) { av.innerHTML = isYou ? youAvatar(38) : Bots.avatar(S.bot.look, 38); av.dataset.who = want; }
      const capColor = color === C.WHITE ? 'b' : 'w';
      let html = mat.captured[color].map(t => `<span class="pimg pc-${capColor}${' PNBRQK'[t]}"></span>`).join('');
      const adv = color === C.WHITE ? mat.adv : -mat.adv;
      if (adv > 0) html += `<span class="adv">+${adv}</span>`;
      $(prefix + 'Captured').innerHTML = html;
      $(prefix + 'Clock').dataset.color = color;
    };
    fill('top', topColor);
    fill('bottom', topColor ^ 1);
    const th = $('thinking');
    th.classList.toggle('hidden', !S.thinking);
    const botBar = topColor !== S.player ? $('topBar') : $('bottomBar');
    botBar.insertBefore(th, botBar.querySelector('.hud-clock'));
    renderClocks();
  }

  // =====================================================================
  //  Clocks
  // =====================================================================
  const timed = () => !!S.tc;
  const clockActive = () => timed() && !S.over && S.game.moves.some(m => m.color === S.game.pos.turn);
  const clockRunning = () => clockActive() && !S.paused;
  function remaining(color) {
    if (!timed()) return 0;
    let t = S.clock[color];
    if (color === S.game.pos.turn && clockActive()) t -= (S.paused ? S.pausedAt : performance.now()) - S.clockStart;
    return Math.max(0, t);
  }
  function fmtClock(ms) {
    if (ms < 20000) { const s = ms / 1000; return Math.floor(s / 60) + ':' + (s % 60).toFixed(1).padStart(4, '0'); }
    const s = Math.ceil(ms / 1000);
    const hrs = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return (hrs ? hrs + ':' + String(m).padStart(2, '0') : m) + ':' + String(sec).padStart(2, '0');
  }
  function renderClocks() {
    for (const id of ['topClock', 'bottomClock']) {
      const el = $(id);
      el.classList.toggle('hidden', !timed());
      if (!timed() || !S.game) continue;
      const color = +el.dataset.color;
      const ms = remaining(color);
      el.querySelector('b').textContent = fmtClock(ms);
      el.classList.toggle('running', clockRunning() && S.game.pos.turn === color);
      el.classList.toggle('low', ms < 20000);
    }
  }
  setInterval(() => {
    if (!S.game || !timed() || S.over || S.review) return;
    renderClocks();
    const turn = S.game.pos.turn;
    if (clockRunning() && remaining(turn) <= 0) flag(turn);
    if (turn === S.player && !S.lowTimeSaid && clockRunning() && remaining(turn) < 20000 && S.tc.base >= 60000) { S.lowTimeSaid = true; say('lowTime'); }
  }, 100);

  function chargeClock(mover) {
    if (!timed()) return;
    const now = performance.now();
    const priorMoves = S.game.moves.filter(m => m.color === mover).length - 1;
    if (priorMoves >= 1) S.clock[mover] = Math.max(0, S.clock[mover] - (now - S.clockStart)) + S.tc.inc;
    S.clockStart = now;
  }

  function onlyMinorOrKing(color) {
    const b = S.game.pos.board;
    let minors = 0;
    for (let s = 0; s < 64; s++) {
      const p = b[s];
      if (!p || (p >> 3) !== color) continue;
      const t = p & 7;
      if (t === C.K) continue;
      if (t === C.N || t === C.B) minors++;
      else return false;
    }
    return minors <= 1;
  }

  function flag(color) {
    if (S.online) return onlineFlag(color);
    S.clock[color] = 0;
    cancelBot();
    const other = color ^ 1;
    if (onlyMinorOrKing(other)) endGame({ over: true, winner: -1, result: '1/2-1/2', reason: 'timeout vs insufficient material' });
    else endGame({ over: true, winner: other, result: other === C.WHITE ? '1-0' : '0-1', reason: 'timeout' });
  }

  function pause() {
    if (S.paused || !S.game || S.over || S.review || S.online) return;
    S.paused = true;
    S.pausedAt = performance.now();
  }
  function resume() {
    if (!S.paused) return;
    S.clockStart += performance.now() - S.pausedAt;
    S.paused = false;
    if (S.pendingBot) { const u = S.pendingBot; S.pendingBot = null; setTimeout(() => playBotMove(u), 250); }
  }

  // =====================================================================
  //  Analysis (eval bar, arrows, move feedback, engine line, report)
  // =====================================================================
  const evalCache = new Map();
  let evalBusy = false, evalGen = 0;
  // no engine analysis while an online game is being played (it would be cheating); afterwards it is fine
  const analysisOn = () => S.game && (S.online && !S.over ? S.review
    : (S.review || S.assists.evalBar || S.assists.suggest || S.assists.feedback || S.assists.engine || set('classify') || set('postGame') || S.assists.botChat));
  const keyAt = i => S.game.uciList().slice(0, i).join(' ');

  function pumpAnalysis() {
    if (evalBusy || !analysisOn()) return;
    const n = S.game.moves.length;
    const want = curPly();
    let idx = -1;
    if (!evalCache.has(keyAt(want))) idx = want;
    else if (!evalCache.has(keyAt(n))) idx = n;
    else for (let i = n - 1; i >= 0; i--) if (!evalCache.has(keyAt(i))) { idx = i; break; }
    if (idx < 0) return;
    const key = keyAt(idx), gen = evalGen;
    evalBusy = true;
    evalEngine.run({ type: 'eval', fen: S.game.startFen, moves: key ? key.split(' ') : [], time: S.review ? 350 : 450, depth: 14 }).then(res => {
      evalBusy = false;
      if (gen !== evalGen) { pumpAnalysis(); return; }
      evalCache.set(key, res);
      if (S.game) {
        render(); renderMoves(); reactToJudgements();
        if (document.getElementById('goReport')) renderReport();
      }
      pumpAnalysis();
    });
  }

  const isMate = s => Math.abs(s) > C.MATE - 200;
  const toCp = s => isMate(s) ? Math.sign(s) * 2000 : Math.max(-2000, Math.min(2000, s));
  const winPct = cp => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);

  const judgeCache = new Map();
  const ratingOf = color => color === S.player ? profile.rating : S.elo;
  function posAt(i) { return new C.Position(i === 0 ? S.game.startFen : S.game.moves[i - 1].fen); }
  function judge(i) {
    const rec = S.game.moves[i];
    if (!rec) return null;
    const before = evalCache.get(keyAt(i)), after = evalCache.get(keyAt(i + 1));
    if (!before || !after) return null;
    const ck = keyAt(i + 1) + '|' + ratingOf(rec.color);
    if (judgeCache.has(ck)) return judgeCache.get(ck);
    const prev = i > 0 ? judge(i - 1) : null;
    const r = grader.classify({
      pos: posAt(i), rec, before, after, prevKind: prev && prev.kind, prevMove: i > 0 ? S.game.moves[i - 1].m : 0,
      rating: ratingOf(rec.color), standardStart: S.game.startFen === C.START_FEN, ply: i + 1,
    });
    judgeCache.set(ck, r);
    return r;
  }

  function reactToJudgements() {
    if (!S.assists.botChat || S.over || S.review) return;
    const i = S.game.moves.length - 1;
    if (i < 0) return;
    const key = 'j' + keyAt(i + 1);
    if (S.spoken.has(key)) return;
    const j = judge(i);
    if (!j) return;
    S.spoken.add(key);
    if (S.game.moves[i].color !== S.player) return;
    if (j.kind === 'blunder' || j.kind === 'miss') say('youBlunder');
    else if (j.kind === 'brilliant' || j.kind === 'great') say('youGreat');
  }

  function evalAtView() {
    for (let i = curPly(); i >= 0; i--) { const r = evalCache.get(keyAt(i)); if (r) return r; }
    return null;
  }

  function renderEvalBar() {
    const bar = $('evalBar');
    const on = !!S.assists.evalBar;
    bar.classList.toggle('hidden', !on);
    document.body.classList.toggle('eval-on', on);
    if (!on) return;
    bar.classList.toggle('flipped', S.flipped);
    const res = evalAtView();
    const s = res ? res.score : 0;
    const pct = isMate(s) ? (s > 0 ? 100 : 0) : Math.max(4, Math.min(96, winPct(toCp(s))));
    $('evalFill').style.height = pct + '%';
    const num = $('evalNum');
    num.textContent = !res ? '' : isMate(s) ? 'M' + Math.ceil((C.MATE - Math.abs(s)) / 2) : (Math.abs(s) / 100).toFixed(1);
    const whiteAhead = s >= 0;
    num.className = 'eval-num ' + ((whiteAhead !== S.flipped) ? 'bottom' : 'top');
    num.style.color = whiteAhead ? '#2b2b2b' : '#e9e9e9';
  }

  function fmtEval(s) {
    if (isMate(s)) return (s > 0 ? '+' : '-') + 'M' + Math.ceil((C.MATE - Math.abs(s)) / 2);
    return (s >= 0 ? '+' : '') + (s / 100).toFixed(2);
  }

  function renderEngineLine() {
    const el = $('engineLine');
    el.classList.toggle('hidden', !S.assists.engine);
    if (!S.assists.engine) return;
    const r = evalCache.get(keyAt(curPly()));
    if (!r) { el.textContent = 'engine: thinking...'; return; }
    let best = '';
    const pos = viewPos();
    if (r.best) { const m = pos.uciToMove(r.best); if (m) best = pos.san(m); }
    el.innerHTML = `eval <b>${fmtEval(r.score)}</b> &nbsp;depth ${r.depth || '-'}${best ? ` &nbsp;best <b>${best}</b>` : ''}`;
  }

  // =====================================================================
  //  Side panel
  // =====================================================================
  function fmtTime(ms) {
    if (ms == null) return '';
    const s = ms / 1000;
    if (s < 10) return s.toFixed(1) + 's';
    if (s < 60) return Math.round(s) + 's';
    return Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');
  }

  function renderMoves() {
    const list = $('moves');
    const mv = S.game.moves;
    const startBlack = S.game.startFen.split(' ')[1] === 'b';
    const items = mv.map((r, i) => [r, i]);
    const cells = startBlack ? [null, ...items] : items;
    const liveOnline = S.online && !S.over;
    const showBadge = (set('classify') && !liveOnline) || S.review, showTime = set('timestamps');
    const startNum = +S.game.startFen.split(' ')[5] || 1;
    const cur = curPly() - 1;
    const cell = c => {
      if (!c) return '<span class="mv">...</span>';
      const [r, i] = c;
      const j = showBadge ? judge(i) : null;
      return `<span class="mv${i === cur ? ' cur' : ''}" data-ply="${i + 1}">${j ? Icons.badge(j.kind, 15) : ''}${r.san}` +
        `${showTime && r.time != null ? `<span class="t">${fmtTime(r.time)}</span>` : ''}</span>`;
    };
    let html = '';
    for (let i = 0; i < cells.length; i += 2) {
      html += `<div class="mrow"><span class="n">${startNum + i / 2}.</span>${cell(cells[i])}${i + 1 < cells.length ? cell(cells[i + 1]) : '<span></span>'}</div>`;
    }
    list.innerHTML = html;
    const curEl = list.querySelector('.mv.cur');
    if (curEl) {
      // keep the current move visible by scrolling the move list itself, never the page (phones)
      const r = curEl.getBoundingClientRect(), lr = list.getBoundingClientRect();
      if (r.bottom > lr.bottom) list.scrollTop += r.bottom - lr.bottom;
      else if (r.top < lr.top) list.scrollTop -= lr.top - r.top;
    }
    const op = Openings.identify(S.game.startFen, S.game.uciList().slice(0, curPly()));
    $('openingLine').textContent = op ? `${op.eco} · ${op.name}` : (S.game.startFen === C.START_FEN ? (curPly() ? 'Out of book' : 'Starting position') : 'Custom position');
    $('navFirst').disabled = $('navPrev').disabled = curPly() === 0;
    $('navNext').disabled = $('navLast').disabled = S.viewPly == null;
  }
  $('moves').addEventListener('click', e => {
    const el = e.target.closest('.mv[data-ply]');
    if (el) { VGUI.UI.click(); goPly(+el.dataset.ply); }
  });

  function setStatus(text, cls) {
    const el = $('status');
    el.textContent = text;
    el.className = 'status' + (cls ? ' ' + cls : '') + (S.review ? ' hidden' : '');
  }

  function updateStatus() {
    if (S.viewPly != null) {
      const p = S.viewPly;
      const where = p === 0 ? 'Start position' : `After move ${Math.ceil(p / 2)}${p % 2 ? '' : '...'} ${S.game.moves[p - 1].san}`;
      setStatus(S.review ? (TOUCH ? where : `${where}  (use the arrow keys)`) : (TOUCH ? `${where}. Tap ›| to go back.` : `${where}. Press End to go back.`), 'viewing');
      return;
    }
    if (S.over) {
      const r = S.result;
      setStatus(r.winner === -1 ? `Draw: ${r.reason}` : `${r.winner === S.player ? 'You won' : S.bot.name + ' won'}: ${r.reason}`);
      return;
    }
    const st = S.game.status();
    if (S.thinking) setStatus(`${S.bot.name} is thinking...`);
    else if (S.online && S.game.pos.turn !== S.player) setStatus(st.check ? `Check! Waiting for ${S.bot.name}...` : `Waiting for ${S.bot.name}...`);
    else setStatus(st.check ? 'Check! Your move.' : 'Your move.', st.check ? 'check' : '');
  }

  function updateControls() {
    $('liveButtons').classList.toggle('hidden', S.over);
    $('reviewButtons').classList.toggle('hidden', !S.over);
    $('undoBtn').disabled = !S.assists.allowTakebacks || !S.game.moves.some(m => m.color === S.player);
    $('hintBtn').disabled = !S.assists.allowHints || S.thinking;
    $('drawBtn').disabled = S.game.moves.length < 2;
    $('rematchBtn2').disabled = !S.bot;
    $('reportBtn').textContent = S.review ? 'Game report' : 'Game Review';
    $('reportBtn').classList.toggle('primary', !S.review);
  }

  function chatLine(who, text, cls) {
    if (!text) return;
    const el = $('chat');
    const p = h('p', { class: cls || '' });
    if (who) p.append(h('b', {}, who + ': '));
    p.append(text);
    el.append(p);
    while (el.children.length > 60) el.firstChild.remove();
    el.scrollTop = el.scrollHeight;
  }
  function say(key, force) {
    if (S.online) return;
    if ((!S.assists.botChat && !force) || S.review) return;
    const text = Bots.line(S.bot, key);
    if (!text) return;
    chatLine(S.bot.name, text);
    sounds.chat();
  }

  function refresh() {
    render();
    renderMoves();
    updateStatus();
    updateControls();
    saveGame();
    pumpAnalysis();
  }

  // =====================================================================
  //  Moving pieces
  // =====================================================================
  const canInteract = () => {
    if (S.gr.retry) return !S.gr.retry.pos && viewPos().turn === S.gr.retry.color;
    return S.game && !S.over && !S.thinking && !S.paused && S.viewPly == null && S.game.pos.turn === S.player;
  };
  const activePos = () => (S.gr.retry ? viewPos() : S.game.pos);
  const legalFrom = sq => activePos().legalMoves().filter(m => C.mFrom(m) === sq);

  function castleViaRook(from, to) {
    if (set('castling') !== 'rook' || S.gr.retry) return -1;
    const b = S.game.pos.board, us = S.player;
    if (b[from] !== ((us << 3) | C.K) || b[to] !== ((us << 3) | C.R)) return -1;
    const target = (to & 7) === 7 ? from + 2 : from - 2;
    return legalFrom(from).some(m => C.mTo(m) === target && (C.mFlags(m) & C.F_CASTLE)) ? target : -1;
  }

  function select(sq) {
    S.selected = sq;
    const t = new Set(legalFrom(sq).map(C.mTo));
    if (set('castling') === 'rook') for (const r of [sq + 3, sq - 4]) if (r >= 0 && r < 64 && castleViaRook(sq, r) >= 0) t.add(r);
    S.targets = [...t];
    render();
  }
  function deselect() { S.selected = -1; S.targets = []; render(); }

  function tryMove(from, to, animate, ev) {
    const viaRook = castleViaRook(from, to);
    if (viaRook >= 0) to = viaRook;
    const cands = legalFrom(from).filter(m => C.mTo(m) === to);
    if (!cands.length) return false;
    if (S.gr.retry) { retryMove(cands.find(m => !C.mPromo(m) || C.mPromo(m) === C.Q), animate); return true; }
    if (cands.length > 1) {
      if (set('autoQueen') && !(ev && ev.altKey)) playerMove(cands.find(m => C.mPromo(m) === C.Q), animate);
      else showPromo(from, to, cands);
      return true;
    }
    playerMove(cands[0], animate);
    return true;
  }

  let turnStartWall = Date.now();
  function applyMove(m, animate) {
    const mover = S.game.pos.turn;
    const rec = S.game.play(m);
    if (!rec) return null;
    rec.time = Date.now() - turnStartWall;
    turnStartWall = Date.now();
    chargeClock(mover);
    S.viewPly = null;
    S.selected = -1; S.targets = []; S.hint = null;
    S.userArrows = []; S.marks.clear();
    refresh();
    if (animate) animateMove(C.mFrom(m), C.mTo(m));
    soundFor(rec);
    if (S.blind) { S.lastSan = rec.san; if (mover !== S.player) Speech.say(Speech.sanWords(rec.san)); }
    return rec;
  }

  // ---------- Blunder guard: stop a move that loses material, show why ----------
  let guardEng = null, guardWin = null;
  function guardCheck(m) {
    const pos = S.game.pos;
    const e = guardEng || (guardEng = new C.Engine());
    const cl = x => Math.max(-3000, Math.min(3000, x));
    const before = cl(e.analyze(new C.Position(pos.fen()), 140, 10).score);
    const after = new C.Position(pos.fen()); after.make(m);
    const r = e.analyze(after, 160, 10);
    const mine = -cl(r.score);
    if (before - mine < 200 || mine > 250) return null; // fine, or still clearly winning
    return { reply: r.best, after, drop: before - mine, mate: r.score > 90000 };
  }
  function guardWarn(m, proceed) {
    const g = guardCheck(m);
    if (!g) return false;
    const legal = S.game.pos.legalMoves();
    const mySan = S.game.pos.san(m, legal);
    const replySan = g.reply ? g.after.san(g.reply, g.after.legalMoves()) : null;
    S.guardStops = (S.guardStops || 0) + 1;
    render();
    S.guardArrow = g.reply ? [[C.mFrom(g.reply), C.mTo(g.reply), 'rgba(225,55,40,.85)']] : [];
    renderArrows();
    guardWin = VGUI.frame({
      title: 'Blunder guard', width: 'min(380px, 94vw)',
      render: body => body.append(
        h('p', { html: `<b>Hold on.</b> After <b>${mySan}</b>, your opponent can play <b>${replySan || 'a strong reply'}</b> (red arrow) ${g.mate ? 'and checkmate you.' : `and you lose about ${Math.round(g.drop / 100)} pawn${Math.round(g.drop / 100) === 1 ? '' : 's'} worth of material.`}` }),
        h('p', { class: 'v-desc' }, 'Run the blunder check: after your move, what are their checks, captures and threats?')),
      buttons: [
        { label: 'Choose another move', primary: true, onclick: w => w.close() },
        { label: 'Play it anyway', onclick: w => { w.close(); proceed(); } },
      ],
      onclose: () => { guardWin = null; S.guardArrow = []; renderArrows(); },
    });
    return true;
  }

  function playerMove(m, animate, forced) {
    if (!forced && S.assists && S.assists.guard && !S.online && !S.review && guardWarn(m, () => playerMove(m, animate, true))) return;
    const rec = applyMove(m, animate);
    if (!rec) return;
    if (S.online) onlineSendMove(rec);
    if (rec.captured && VAL[rec.captured & 7] >= 300 && Math.random() < 0.6) say('captured');
    afterMove();
  }

  function afterMove() {
    const st = S.game.status();
    if (st.over) return endGame(st);
    if (S.online) { refresh(); return; }
    if (S.game.pos.turn !== S.player) botMove();
  }

  function botMove() {
    S.thinking = true;
    refresh();
    const id = ++S.reqId;
    const t0 = Date.now();
    let minDelay = set('botSpeed') === 'fast' ? 0 : 300 + Math.random() * 500;
    if (timed()) minDelay = Math.min(minDelay, remaining(S.player ^ 1) / 60);
    const job = { type: 'move', fen: S.game.startFen, moves: S.game.uciList(), elo: S.elo,
      book: S.game.startFen === C.START_FEN && S.game.moves.length < 30 ? Openings.bookMoves(S.game.pos.fen()) : [] };
    if (timed()) { job.clock = remaining(S.player ^ 1); job.inc = S.tc.inc; }
    const clock0 = timed() ? remaining(S.player ^ 1) : null;
    botEngine.run(job).then(uci => {
      if (id !== S.reqId) return;
      let target = minDelay;
      if (set('realisticTime')) target = realisticDelay(uci, job, clock0);
      const wait = Math.max(0, target - (Date.now() - t0));
      setTimeout(() => {
        if (id !== S.reqId || S.over) return;
        if (S.paused) { S.pendingBot = uci; return; }
        playBotMove(uci);
      }, wait);
    });
  }

  // how long a human of the bot's rating would think about this move (see thinktime.js)
  function realisticDelay(uci, job, clock0) {
    const pos = S.game.pos, m = pos.uciToMove(uci);
    const legal = pos.legalMoves();
    const last = S.game.moves[S.game.moves.length - 1];
    const recapture = !!(m && last && last.captured && C.mTo(m) === C.mTo(last.m) && pos.board[C.mTo(m)]);
    return ThinkTime.plan({
      elo: S.elo, clock: clock0, inc: timed() ? S.tc.inc : 0, base: timed() ? S.tc.base : null,
      moveNo: S.game.moves.filter(r => r.color === (S.player ^ 1)).length,
      legal: legal.length, inCheck: pos.inCheck(), onlyMove: legal.length === 1, recapture,
      book: (job.book || []).some(b => b.uci === uci),
    });
  }

  function playBotMove(uci) {
    S.thinking = false;
    const m = S.game.pos.uciToMove(uci);
    if (!m) { refresh(); return; }
    const rec = applyMove(m, true);
    if (rec) {
      const st = S.game.status();
      if (!st.over) {
        if (st.check && Math.random() < 0.4) say('check');
        else if (rec.captured && VAL[rec.captured & 7] >= 300 && Math.random() < 0.5) say('capture');
      }
    }
    afterMove();
  }

  function cancelBot() { S.reqId++; S.thinking = false; S.pendingBot = null; }

  // ---------- promotion ----------
  function showPromo(from, to, cands) {
    const box = $('promo');
    const col = displayOfSq(to) & 7;
    const fromTop = (displayOfSq(to) >> 3) === 0;
    box.innerHTML = '';
    for (const t of [C.Q, C.N, C.R, C.B]) {
      const btn = document.createElement('button');
      btn.innerHTML = pieceHTML((S.player << 3) | t);
      btn.onclick = e => {
        e.stopPropagation();
        box.classList.add('hidden');
        const m = cands.find(x => C.mPromo(x) === t);
        if (m) playerMove(m, false);
      };
      box.appendChild(btn);
    }
    box.style.left = (col * 12.5) + '%';
    box.style.top = fromTop ? '0' : 'auto';
    box.style.bottom = fromTop ? 'auto' : '0';
    box.style.flexDirection = fromTop ? 'column' : 'column-reverse';
    box.classList.remove('hidden');
  }
  function hidePromo() { $('promo').classList.add('hidden'); }

  // ---------- pointer input ----------
  function sqFromPoint(x, y) {
    const r = boardEl.getBoundingClientRect();
    const f = Math.floor((x - r.left) / r.width * 8);
    const rr = Math.floor((y - r.top) / r.height * 8);
    if (f < 0 || f > 7 || rr < 0 || rr > 7) return -1;
    return sqOfDisplay(rr * 8 + f);
  }

  boardEl.addEventListener('contextmenu', e => e.preventDefault());
  boardEl.addEventListener('pointerdown', e => {
    const sq = sqFromPoint(e.clientX, e.clientY);
    if (sq < 0 || !S.game) return;
    if (e.button === 2) { S.rdrag = sq; return; }
    if (e.button !== 0) return;
    if (S.userArrows.length || S.marks.size) { S.userArrows = []; S.marks.clear(); render(); }
    if (!$('promo').classList.contains('hidden')) { hidePromo(); deselect(); return; }
    if (S.viewPly != null && !S.over) { goPly(S.game.moves.length); return; }
    if (!canInteract()) return;
    e.preventDefault();
    const p = activePos().board[sq];
    const mover = S.gr.retry ? S.gr.retry.color : S.player;
    if (S.selected >= 0 && S.targets.includes(sq)) { tryMove(S.selected, sq, true, e); return; }
    if (p && (p >> 3) === mover) {
      const wasSelected = S.selected === sq;
      if (!wasSelected) select(sq);
      S.drag = { sq, x: e.clientX, y: e.clientY, ghost: null, wasSelected, hover: -1 };
    } else deselect();
  });

  window.addEventListener('pointermove', e => {
    const d = S.drag;
    if (!d) return;
    if (!d.ghost) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4) return;
      const src = squares[displayOfSq(d.sq)].querySelector('.piece');
      if (!src) return;
      d.ghost = DragGhost.start(src, boardEl.getBoundingClientRect().width / 8, e);
      src.classList.add('ghosted');
    }
    DragGhost.move(d.ghost, e.clientX, e.clientY);
    const hv = sqFromPoint(e.clientX, e.clientY);
    if (hv !== d.hover) {
      if (d.hover >= 0) squares[displayOfSq(d.hover)].classList.remove('hover');
      if (hv >= 0) squares[displayOfSq(hv)].classList.add('hover');
      d.hover = hv;
    }
  });

  window.addEventListener('pointerup', e => {
    if (e.button === 2 && S.rdrag != null) {
      const to = sqFromPoint(e.clientX, e.clientY);
      const from = S.rdrag;
      S.rdrag = null;
      if (to < 0) return;
      if (to === from) { if (S.marks.has(to)) S.marks.delete(to); else S.marks.add(to); }
      else {
        const i = S.userArrows.findIndex(a => a[0] === from && a[1] === to);
        if (i >= 0) S.userArrows.splice(i, 1); else S.userArrows.push([from, to]);
      }
      render();
      return;
    }
    const d = S.drag;
    if (!d) return;
    S.drag = null;
    if (d.hover >= 0) squares[displayOfSq(d.hover)].classList.remove('hover');
    if (d.ghost) {
      DragGhost.end(d.ghost);
      const to = sqFromPoint(e.clientX, e.clientY);
      if (to >= 0 && to !== d.sq && S.targets.includes(to)) tryMove(d.sq, to, false, e);
      else render();
    } else if (d.wasSelected) deselect();
  });
  // the phone took over the gesture (notification, system swipe...): put the piece back
  window.addEventListener('pointercancel', () => {
    const d = S.drag;
    if (!d) return;
    S.drag = null;
    if (d.hover >= 0) squares[displayOfSq(d.hover)].classList.remove('hover');
    if (d.ghost) { DragGhost.end(d.ghost); render(); }
  });

  // =====================================================================
  //  Game flow
  // =====================================================================
  function startFenFor(variant, fen, botColor) {
    if (variant === 'fen') return fen;
    if (variant === 'standard') return C.START_FEN;
    const pos = new C.Position();
    const back = botColor === C.WHITE ? 56 : 0, pawnRow = botColor === C.WHITE ? 48 : 8;
    const t = { oddsQ: back + 3, oddsR: back, oddsN: back + 1, oddsP: pawnRow + 5 }[variant];
    pos.board[t] = 0;
    if (variant === 'oddsR') pos.castle &= botColor === C.WHITE ? ~2 : ~8;
    return pos.fen();
  }

  function resetBoardState() {
    S.selected = -1; S.targets = []; S.hint = null; S.lastMove = null; S.viewPly = null;
    S.userArrows = []; S.marks.clear(); S.spoken.clear(); S.lastDrawOffer = -99; S.lowTimeSaid = false;
    evalCache.clear(); judgeCache.clear(); evalGen++; viewCache = null;
  }

  function fillHeader() {
    $('headAvatar').innerHTML = Bots.avatar(S.bot.look, 44);
    $('headName').textContent = S.bot.name;
    $('headElo').textContent = `(${S.elo})`;
    $('topAvatar').dataset.who = ''; $('bottomAvatar').dataset.who = '';
  }

  // ---------- blindfold games ----------
  function setBlind(on) {
    S.blind = on; S.peeks = 0; S.lastSan = null;
    document.body.classList.toggle('blind-game', on);
    $('blindBar').classList.toggle('hidden', !on);
    $('blindMic').classList.toggle('hidden', !Speech.canListen);
    $('blindNote').textContent = '';
    $('blindInput').value = '';
  }
  // the legal moves with their names, for matching what was typed or said
  function legalItems() {
    const pos = S.game.pos, legal = pos.legalMoves();
    return legal.map(m => ({ m, san: pos.san(m, legal), piece: ' PNBRQK'[pos.board[C.mFrom(m)] & 7], to: C.sqName(C.mTo(m)), uci: C.moveToUci(m) }));
  }
  function moveFromText(t) {
    t = String(t || '').trim();
    if (!t) return null;
    const items = legalItems();
    const clean = x => x.replace(/[+#!?]/g, '').replace(/0/g, 'O');
    let c = items.filter(i => clean(i.san) === clean(t) || i.uci === t.toLowerCase());
    if (!c.length) c = items.filter(i => clean(i.san).replace(/x/g, '') === clean(t).replace(/x/g, ''));
    if (!c.length && /^[kqrn]/.test(t)) c = items.filter(i => clean(i.san).replace(/x/g, '') === (t[0].toUpperCase() + t.slice(1)).replace(/[x+#]/g, ''));
    if (!c.length && /^b[a-h][1-8]$/.test(t)) c = items.filter(i => i.piece === 'B' && i.to === t.slice(1));
    if (!c.length) {
      const sp = Speech.parseMove(t);
      const hit = Speech.matchMove(sp, items);
      if (hit === 'ambiguous') return 'ambiguous';
      if (hit) c = [hit];
    }
    if (c.length > 1) { const q = c.filter(i => /=Q/.test(i.san)); if (q.length === 1) c = q; }
    return c.length === 1 ? c[0].m : c.length > 1 ? 'ambiguous' : null;
  }
  function blindPlay(text, alts) {
    if (!canInteract()) { $('blindNote').textContent = 'Wait for your turn.'; return; }
    let m = null;
    for (const t of alts || [text]) { m = moveFromText(t); if (m && m !== 'ambiguous') break; }
    if (m === 'ambiguous') { $('blindNote').textContent = 'Two pieces can go there. Add the starting file, like Nbd2.'; return; }
    if (!m) { $('blindNote').textContent = `"${String((alts && alts[0]) || text).slice(0, 30)}" is not a legal move here.`; return; }
    $('blindInput').value = ''; $('blindNote').textContent = '';
    playerMove(m, true);
  }

  function startGame(cfg) {
    if (!cfg.online) stopOnline();
    closeWindows();
    hidePromo(); cancelBot();
    S.review = false;
    S.gr.retry = null;
    S.bot = cfg.bot;
    S.elo = cfg.elo;
    S.assists = Object.assign({}, cfg.assists);
    S.player = cfg.player;
    S.flipped = set('whiteBottom') ? false : S.player === C.BLACK;
    let fen = cfg.startFen || C.START_FEN;
    try { S.game = new C.Game(fen); } catch (e) { S.game = new C.Game(); fen = C.START_FEN; }
    S.over = false; S.result = null; S.paused = false;
    resetBoardState();
    for (const u of cfg.moves || []) {
      const m = S.game.pos.uciToMove(u);
      if (!m) break;
      S.game.play(m);
    }
    const tc = TCS.find(t => t[0] === cfg.tc);
    S.tcId = cfg.tc;
    S.tc = tc && tc[2] ? { base: tc[2] * 60000, inc: tc[3] * 1000 } : null;
    S.clock = cfg.clock ? cfg.clock.slice() : (S.tc ? [S.tc.base, S.tc.base] : [0, 0]);
    S.clockStart = performance.now();
    S.rated = cfg.rated != null ? cfg.rated : (fen === C.START_FEN && S.bot.id !== 'custom');
    turnStartWall = Date.now();
    S.cfg = cfg;

    setBlind(!!S.assists.blindfold && !cfg.online);
    fillHeader();
    $('headSub').textContent = cfg.online
      ? `Online · You play ${S.player === C.WHITE ? 'White' : 'Black'} · ${tcLabel(S.tcId)} · Casual · Game ${cfg.online}`
      : `${S.bot.title} · You play ${S.player === C.WHITE ? 'White' : 'Black'} · ${tcLabel(S.tcId)} · ${S.rated ? 'Rated' : 'Unrated'}`;
    $('chat').innerHTML = '';
    document.querySelectorAll('.chat-part').forEach(el => el.classList.toggle('hidden', !S.assists.botChat && !cfg.online));
    showGame();
    resetResign();
    refresh();
    if (cfg.online) chatLine('', `Online game ${cfg.online} against ${S.bot.name}.`, 'sys');
    else if (!cfg.moves || !cfg.moves.length) {
      chatLine('', `${S.bot.name} joined the game.`, 'sys');
      setTimeout(() => say('greet'), 500);
    } else chatLine('', 'Game resumed.', 'sys');
    const st = S.game.status();
    if (st.over && !cfg.online) endGame(st);
    else if (!cfg.online && S.game.pos.turn !== S.player) botMove();
  }

  function makeUnrated(why) {
    if (!S.rated) return;
    S.rated = false;
    chatLine('', `This game is now unrated (${why}).`, 'sys');
    $('headSub').textContent = $('headSub').textContent.replace('Rated', 'Unrated');
  }

  function endGame(st) {
    if (S.blind) { document.body.classList.remove('blind-game'); $('blindBar').classList.add('hidden'); }
    if (S.online && !st.fromServer && !st.aborted) {
      const res = { winner: st.winner, reason: st.reason };
      Net.finish(S.online.code, res).catch(e => toast(e.message));
    }
    if (S.online) store.del(ONLINE_KEY);
    S.over = true;
    S.result = st;
    S.thinking = false;
    S.viewPly = null;
    store.del(SAVE_KEY);
    const n = S.game.moves.length;
    let delta = null;
    if (n < 2 && st.reason === 'resignation') { st.reason = 'aborted'; st.aborted = true; }
    if (!st.aborted) {
      const score = st.winner === -1 ? 0.5 : st.winner === S.player ? 1 : 0;
      if (S.rated && !S.online) {
        // ratings move fast while provisional and settle down with experience
        const K = profile.games < 5 ? 60 : profile.games < 20 ? 40 : profile.games < 50 ? 24 : 16;
        const exp = 1 / (1 + Math.pow(10, (S.elo - profile.rating) / 400));
        delta = Math.round(K * (score - exp));
        profile.rating = Math.max(100, profile.rating + delta);
        profile.games++;
      }
      if (score === 1) { profile.w++; if (!profile.best || S.elo > profile.best.elo) profile.best = { name: S.bot.name, elo: S.elo }; }
      else if (score === 0) profile.l++;
      else profile.d++;
      profile.history.unshift({
        t: Date.now(), botId: S.bot.id, botName: S.bot.name + (S.online ? ' (online)' : ''), elo: S.elo, player: S.player, winner: st.winner, online: !!S.online,
        reason: st.reason, result: st.result, startFen: S.game.startFen, moves: S.game.uciList(), tc: S.tcId, delta, rated: S.rated,
      });
      profile.history = profile.history.slice(0, 40);
      saveProfile();
      if (window.Account) setTimeout(() => Account.push(true), 500);
    }
    S.lastDelta = delta;
    refresh();
    if (S.online) chatLine('', st.winner === -1 ? `Draw (${st.reason}).` : `${st.winner === S.player ? 'You' : S.bot.name} won (${st.reason}).`, 'sys');
    else if (st.winner === -1) say('draw');
    else say(st.winner === S.player ? 'lose' : 'win');
    setTimeout(() => showGameOver(st), 500);
  }

  // ---------- game over window ----------
  let goWin = null;
  function showGameOver(st) {
    if (goWin || !S.over) return;
    const title = st.aborted ? 'GAME CANCELLED' : st.winner === -1 ? 'DRAW' : st.winner === S.player ? 'YOU WON' : 'YOU LOST';
    goWin = VGUI.frame({
      title: 'Game over', width: 'min(440px, 94vw)', cls: 'go-win',
      render: body => {
        body.append(h('div', { class: 'go-result' }, title), h('div', { class: 'go-reason' }, st.aborted ? 'Not enough moves were played, so it doesn\'t count.' : 'by ' + st.reason));
        if (S.lastDelta != null) body.append(h('div', { class: 'go-rating', html: `Your rating: <b>${profile.rating}</b> (${S.lastDelta >= 0 ? '+' : ''}${S.lastDelta})` }));
        else if (!st.aborted && !S.review) body.append(h('div', { class: 'go-rating elo' }, 'Unrated game'));
        body.append(h('div', { id: 'goReport' }));
        renderReport();
      },
      buttons: [
        { label: 'Game Review', primary: true, onclick: w => { w.close(); enterReview(); } },
        { label: 'Rematch', onclick: w => { w.close(); rematch(); } },
        { label: S.online ? 'New online game' : 'New game', onclick: w => { w.close(); if (S.online) openOnline(); else openNewGame(); } },
        { label: 'Home', onclick: w => { w.close(); showHome(); } },
      ],
      onclose: () => { goWin = null; },
    });
  }

  function openReport() {
    VGUI.frame({
      title: 'Game report', width: 'min(380px, 94vw)',
      render: body => { body.append(h('div', { id: 'goReport' })); renderReport(); },
      buttons: [{ label: 'Close', primary: true, onclick: w => w.close() }],
    });
  }

  function renderReport() {
    const box = document.getElementById('goReport');
    if (!box) return;
    if ((!set('postGame') && !S.review) || !S.game.moves.length) { box.innerHTML = ''; return; }
    const tally = [{}, {}], acc = [[], []];
    let pending = 0;
    S.game.moves.forEach((r, i) => {
      const j = judge(i);
      if (!j) { pending++; return; }
      tally[r.color][j.kind] = (tally[r.color][j.kind] || 0) + 1;
      acc[r.color].push(j.acc);
    });
    if (pending) { box.innerHTML = `<p class="go-reason">Analyzing the game... ${pending} moves left</p>`; pumpAnalysis(); return; }
    const avgN = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
    // estimated playing strength only means something over a real game
    const perf = a => a.length >= 10 ? `<em>Played like ~${grader.performance(avgN(a))}</em>` : '<em>Too short to estimate</em>';
    const you = S.player, them = S.player ^ 1;
    const op = Openings.identify(S.game.startFen, S.game.uciList());
    box.innerHTML =
      (op ? `<div class="go-opening">${op.eco} · ${op.name}</div>` : '') +
      `<div class="go-acc"><div><b>${avgN(acc[you]).toFixed(1)}</b><span>Your accuracy</span>${perf(acc[you])}</div>` +
      `<div><b>${avgN(acc[them]).toFixed(1)}</b><span>${S.bot.name}'s accuracy</span>${perf(acc[them])}</div></div>` +
      `<table class="go-table"><tr><th></th><th>You</th><th>${S.bot.name}</th></tr>` +
      Icons.ORDER.map(k => `<tr><td><span class="lab">${Icons.badge(k, 18)}${Icons.BADGES[k].label}</span></td><td class="num">${tally[you][k] || 0}</td><td class="num">${tally[them][k] || 0}</td></tr>`).join('') +
      '</table>';
  }

  function rematch() {
    if (S.online) return onlineRematch();
    if (!S.bot) return;
    const base = S.cfg || {};
    const player = S.player ^ 1;
    const variant = base.variant || 'standard';
    startGame({
      bot: S.bot, elo: S.elo, player, tc: S.tcId || 'none', variant, fen: base.fen,
      startFen: variant === 'standard' ? C.START_FEN : startFenFor(variant, base.fen, player ^ 1),
      assists: Object.keys(S.assists).length ? S.assists : assistsFromSettings(),
    });
  }

  function takeback() {
    if (!S.game || S.over || !S.assists.allowTakebacks || !S.game.moves.some(m => m.color === S.player)) return;
    cancelBot(); hidePromo();
    S.game.undo();
    while (S.game.moves.length && S.game.pos.turn !== S.player) S.game.undo();
    S.viewPly = null; viewCache = null;
    S.selected = -1; S.targets = []; S.hint = null;
    S.clockStart = performance.now();
    turnStartWall = Date.now();
    makeUnrated('takeback');
    say('takeback');
    refresh();
    if (S.game.pos.turn !== S.player) botMove();
  }

  function hint() {
    if (!canInteract() || !S.assists.allowHints) return;
    const id = S.reqId;
    makeUnrated('hint used');
    setStatus('Finding a good move...');
    say('hint');
    botEngine.run({ type: 'move', fen: S.game.startFen, moves: S.game.uciList(), elo: 2400, noErrors: true }).then(uci => {
      if (id !== S.reqId || !canInteract()) return;
      const m = S.game.pos.uciToMove(uci);
      if (!m) return;
      S.hint = [C.mFrom(m), C.mTo(m)];
      render();
      updateStatus();
    });
  }

  function offerDraw() {
    if (S.over || !S.game) return;
    if (S.online) return onlineOfferDraw();
    const n = S.game.moves.length;
    chatLine('', 'You offered a draw.', 'sys');
    if (n - S.lastDrawOffer < 6) { say('drawNo', true); return; }
    S.lastDrawOffer = n;
    const r = evalCache.get(keyAt(n));
    const botColor = S.player ^ 1;
    const botEval = r ? (botColor === C.WHITE ? toCp(r.score) : -toCp(r.score)) : 999;
    const accept = n >= 16 && (Math.abs(botEval) <= 35 || botEval < -200);
    say(accept ? 'drawYes' : 'drawNo', true);
    if (accept) { cancelBot(); endGame({ over: true, winner: -1, result: '1/2-1/2', reason: 'agreement' }); }
  }

  let resignArmed = false;
  function resetResign() { resignArmed = false; $('resignBtn').classList.remove('confirm'); $('resignBtn').textContent = 'Resign'; }
  function resign(skipConfirm) {
    if (S.over || !S.game) return;
    if (set('confirmResign') && !resignArmed && !skipConfirm) {
      resignArmed = true;
      $('resignBtn').classList.add('confirm');
      $('resignBtn').textContent = 'Confirm?';
      setTimeout(resetResign, 3000);
      return;
    }
    resetResign();
    cancelBot();
    if (S.online && S.game.moves.length < 2) {
      Net.finish(S.online.code, { winner: -1, reason: 'aborted', aborted: true }).catch(() => {});
      endGame({ over: true, winner: -1, reason: 'aborted', aborted: true, fromServer: true });
      return;
    }
    endGame({ over: true, winner: S.player ^ 1, reason: 'resignation', result: S.player === C.WHITE ? '0-1' : '1-0' });
  }

  function saveGame() {
    if (!S.game || S.over || S.review || !S.game.moves.length || S.online) return;
    store.set(SAVE_KEY, {
      botId: S.bot.id, elo: S.elo, player: S.player, startFen: S.game.startFen, moves: S.game.uciList(),
      tc: S.tcId, clock: timed() ? [remaining(0), remaining(1)] : null, assists: S.assists, rated: S.rated,
      variant: S.cfg && S.cfg.variant, fen: S.cfg && S.cfg.fen,
    });
  }

  function continueGame() {
    if (S.game && !S.over && !S.review) { showGame(); return; }
    const on = store.get(ONLINE_KEY);
    if (on) { rejoinOnline(on.code); return; }
    const s = store.get(SAVE_KEY);
    if (!s) return;
    startGame({
      bot: Bots.byId(s.botId, s.elo), elo: s.elo, player: s.player, startFen: s.startFen, moves: s.moves,
      tc: s.tc, clock: s.clock, assists: s.assists || {}, rated: s.rated, variant: s.variant, fen: s.fen,
    });
  }

  // ---------- review a finished game from history ----------
  function openReview(rec) {
    closeWindows(); cancelBot(); hidePromo();
    S.review = true;
    S.bot = oppFor(rec);
    S.elo = rec.elo;
    S.player = rec.player;
    S.flipped = set('whiteBottom') ? false : S.player === C.BLACK;
    S.game = new C.Game(rec.startFen);
    for (const u of rec.moves) { const m = S.game.pos.uciToMove(u); if (!m) break; S.game.play(m); }
    S.over = true;
    S.result = { winner: rec.winner, reason: rec.reason, result: rec.result };
    S.tc = null; S.tcId = rec.tc; S.paused = false;
    S.assists = { feedback: true, evalBar: true, engine: false };
    S.cfg = { variant: rec.startFen === C.START_FEN ? 'standard' : 'fen', fen: rec.startFen };
    resetBoardState();
    fillHeader();
    const d = new Date(rec.t);
    $('headSub').textContent = `Game review · ${d.toLocaleDateString()} · ${tcLabel(rec.tc)} · ${rec.rated ? 'Rated' : 'Unrated'}`;
    document.querySelectorAll('.chat-part').forEach(el => el.classList.add('hidden'));
    showGame();
    refresh();
    goPly(0);
  }

  // =====================================================================
  //  GAME REVIEW — step through the game with a coach explaining each move
  // =====================================================================
  const KEY_KINDS = ['brilliant', 'great', 'miss', 'mistake', 'blunder'];
  const GOOD_KINDS = ['brilliant', 'great', 'best', 'excellent', 'book'];
  const PIECE_NAME = ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];

  function enterReview() {
    if (!S.game) return;
    closeWindows();
    S.review = true;
    S.gr.retry = null;
    S.assists = Object.assign({}, S.assists, { feedback: true, evalBar: true, engine: false });
    document.querySelectorAll('.chat-part').forEach(el => el.classList.add('hidden'));
    $('headSub').textContent = 'Game review · ' + $('headSub').textContent.replace(/^Game review · /, '');
    showGame();
    refresh();
    goPly(0);
  }

  // engine results are in white's view; flip to the mover's view
  const pov = (s, color) => (color === C.WHITE ? s : -s);
  function fmtPov(s) { return isMate(s) ? (s > 0 ? '+' : '-') + 'M' + Math.ceil((C.MATE - Math.abs(s)) / 2) : (s >= 0 ? '+' : '') + (s / 100).toFixed(2); }

  // a short coach-style explanation for move i
  function explain(i) {
    const rec = S.game.moves[i];
    const j = judge(i);
    if (!rec || !j) return null;
    const before = evalCache.get(keyAt(i)), after = evalCache.get(keyAt(i + 1));
    const pb = posAt(i), pa = posAt(i + 1);
    const mine = rec.color === S.player;
    const who = mine ? 'you' : S.bot.name;
    const your = mine ? 'your' : `${S.bot.name}'s`;
    const best = before.best ? pb.uciToMove(before.best) : 0;
    const bestSan = best ? pb.san(best) : '';
    const reply = after.best ? pa.uciToMove(after.best) : 0;
    const replySan = reply ? pa.san(reply) : '';
    const replyTakes = reply && (C.mFlags(reply) & C.F_CAP) ? PIECE_NAME[pa.board[C.mTo(reply)] & 7] : '';
    const bestTakes = best && (C.mFlags(best) & C.F_CAP) ? PIECE_NAME[pb.board[C.mTo(best)] & 7] : '';
    const moved = PIECE_NAME[pb.board[C.mFrom(rec.m)] & 7];
    const san = rec.san;
    const label = Icons.BADGES[j.kind].label.toLowerCase().replace(' move', '');
    const art = /^[aeiou]/.test(label) ? 'an' : 'a';
    let head, text = '';
    const sBefore = pov(before.score, rec.color), sAfter = pov(after.score, rec.color);
    const matedNow = pa.inCheck() && pa.legalMoves().length === 0;
    switch (j.kind) {
      case 'book': {
        const op = Openings.identify(S.game.startFen, S.game.uciList().slice(0, i + 1));
        head = `${san} is a book move`;
        text = op ? `This is opening theory: ${op.name} (${op.eco}).` : 'This is a well-known opening move.';
        break;
      }
      case 'brilliant': head = `${san} is brilliant!`; text = `${who === 'you' ? 'You' : who} sacrificed ${mine ? 'your' : 'a'} ${moved}, and it works: the position stays good${sAfter > 150 ? ' and the attack is strong' : ''}.`; break;
      case 'great': head = `${san} is a great move`; text = 'It was the only move that keeps the position together. Every other move was clearly worse.'; break;
      case 'best':
        head = `${san} is the best move`;
        text = matedNow ? 'Checkmate!' : (C.mFlags(rec.m) & C.F_CAP) ? `It wins a ${PIECE_NAME[rec.captured & 7]}.` : 'Exactly what the engine would play.';
        break;
      case 'excellent': head = `${san} is excellent`; text = bestSan && bestSan !== san ? `${bestSan} was very slightly better, but this is just as good in practice.` : 'Nearly the best move.'; break;
      case 'good': head = `${san} is good`; text = bestSan ? `A solid move, but ${bestSan} was stronger.` : 'A solid move.'; break;
      default: {
        head = j.kind === 'miss' ? `${san} is a miss` : `${san} is ${art} ${label}`;
        const reasons = [];
        if (isMate(after.score) && sAfter < 0) reasons.push(`it allows a forced checkmate${replySan ? ` starting with ${replySan}` : ''}`);
        else if (replyTakes && replyTakes !== 'pawn') reasons.push(`it lets ${mine ? 'your opponent' : 'you'} take ${mine ? 'your' : 'the'} ${replyTakes} with ${replySan}`);
        else if (replyTakes) reasons.push(`it drops a pawn to ${replySan}`);
        if (j.kind === 'miss') reasons.unshift(`${mine ? 'your opponent' : 'you'} had just made a mistake, and this doesn't punish it`);
        if (isMate(before.score) && sBefore > 0) reasons.push(`there was a forced mate starting with ${bestSan}`);
        else if (bestTakes && bestTakes !== 'pawn' && bestSan !== san) reasons.push(`${bestSan} would have won a ${bestTakes}`);
        text = reasons.length ? reasons[0].charAt(0).toUpperCase() + reasons[0].slice(1) + (reasons[1] ? '; ' + reasons[1] : '') + '.' : '';
        if (bestSan && bestSan !== san && !/would have won|forced mate starting/.test(text)) text += ` The best move was ${bestSan}.`;
      }
    }
    return { j, head, text: text.trim(), evalLine: `${fmtEval(before.score)} → ${fmtEval(after.score)}`, best, bestSan, mine, rec };
  }

  function reviewArrows() {
    const list = [];
    if (S.gr.retry) {
      if (S.gr.retry.showBest && S.gr.retry.best) list.push([C.mFrom(S.gr.retry.best), C.mTo(S.gr.retry.best), 'rgba(110,200,60,.85)']);
      return list;
    }
    const ply = curPly();
    if (!S.gr.showBest || ply === 0) return list;
    const ex = explain(ply - 1);
    if (ex && ex.best && !GOOD_KINDS.includes(ex.j.kind) && ex.rec.uci !== C.moveToUci(ex.best)) {
      list.push([C.mFrom(ex.best), C.mTo(ex.best), 'rgba(110,200,60,.85)']);
    }
    return list;
  }

  function reviewProgress() {
    let done = 0;
    for (let i = 0; i <= S.game.moves.length; i++) if (evalCache.has(keyAt(i))) done++;
    return [done, S.game.moves.length + 1];
  }

  function evalGraph() {
    const n = S.game.moves.length, W = 300, H = 64;
    const x = k => (n ? k / n : 0) * W;
    const y = s => H - (isMate(s) ? (s > 0 ? 100 : 0) : winPct(toCp(s))) / 100 * H;
    let pts = [];
    for (let k = 0; k <= n; k++) { const r = evalCache.get(keyAt(k)); if (r) pts.push([x(k), y(r.score)]); }
    let area = '';
    if (pts.length > 1) area = `<path d="M0 ${H} L${pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L')} L${pts[pts.length - 1][0].toFixed(1)} ${H} Z" fill="#e8e8e8"/>`;
    let dots = '';
    S.game.moves.forEach((rec, i) => {
      const j = judge(i);
      if (!j || !KEY_KINDS.includes(j.kind)) return;
      const r = evalCache.get(keyAt(i + 1));
      dots += `<circle cx="${x(i + 1).toFixed(1)}" cy="${y(r.score).toFixed(1)}" r="3.2" fill="${Icons.BADGES[j.kind].color}" stroke="#111" stroke-width=".8"/>`;
    });
    const cx = x(curPly()).toFixed(1);
    return `<svg class="gr-graph" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><rect width="${W}" height="${H}" fill="#2d2d2d"/>${area}` +
      `<line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" stroke="#777" stroke-width=".6" stroke-dasharray="3 3"/>` +
      `<line x1="${cx}" x2="${cx}" y1="0" y2="${H}" stroke="var(--accent)" stroke-width="1.6"/>${dots}</svg>`;
  }

  function accuracyOf(color) {
    const a = [];
    S.game.moves.forEach((r, i) => { if (r.color === color) { const j = judge(i); if (j) a.push(j.acc); } });
    return a.length ? (a.reduce((x, y) => x + y, 0) / a.length) : null;
  }

  function renderReviewBox() {
    const box = $('grBox');
    const on = !!(S.review && S.game);
    box.classList.toggle('hidden', !on);
    $('status').classList.toggle('hidden', on);
    if (!on) return;
    const [done, total] = reviewProgress();
    const accY = accuracyOf(S.player), accB = accuracyOf(S.player ^ 1);
    const ply = curPly();
    let coach;
    if (S.gr.retry) {
      const rt = S.gr.retry;
      coach = `<div class="gr-coach retry">${rt.result ? Icons.badge(rt.result, 30) : ''}<div><b>${rt.title}</b><p>${rt.text}</p></div></div>`;
    } else if (ply === 0) {
      coach = `<div class="gr-coach"><div><b>Starting position</b><p>${TOUCH ? 'Step through the game with the ‹ › buttons, or jump to the key moments. Tap the graph to jump anywhere.' : 'Step through the game with the arrow keys or the buttons, or jump to the key moments. Click the graph to jump anywhere.'}</p></div></div>`;
    } else {
      const ex = explain(ply - 1);
      coach = ex
        ? `<div class="gr-coach">${Icons.badge(ex.j.kind, 30)}<div><b>${ex.head}</b><p>${ex.text}</p><small>${ex.mine ? 'Your move' : S.bot.name + '\'s move'} · eval ${ex.evalLine}</small></div></div>`
        : `<div class="gr-coach"><div><b>${S.game.moves[ply - 1].san}</b><p>Analyzing this move...</p></div></div>`;
    }
    const canRetry = !S.gr.retry && ply > 0 && (() => { const j = judge(ply - 1); return j && S.game.moves[ply - 1].color === S.player && !GOOD_KINDS.includes(j.kind); })();
    box.innerHTML =
      `<div class="gr-head"><span class="ph">Game Review</span><span class="elo">${done < total ? `Analyzing ${done}/${total}` : 'Analysis complete'}</span></div>` +
      `<div class="gr-acc"><div><b>${accY == null ? '...' : accY.toFixed(1)}</b><span>You</span></div><div><b>${accB == null ? '...' : accB.toFixed(1)}</b><span>${S.bot.name}</span></div></div>` +
      evalGraph() + coach +
      `<div class="gr-actions">` +
      (S.gr.retry
        ? `<button class="v-btn" data-gr="retryBest">Show best</button><button class="v-btn" data-gr="retryAgain">Try again</button><button class="v-btn primary" data-gr="retryExit">Back to review</button>`
        : `<button class="v-btn${S.gr.showBest ? ' on' : ''}" data-gr="best">Best move</button><button class="v-btn" data-gr="retry"${canRetry ? '' : ' disabled'}>Retry</button>` +
          `<button class="v-btn" data-gr="mistake">Next mistake ›</button><button class="v-btn" data-gr="key">Key moment ›</button>`) +
      `</div>`;
    box.querySelector('.gr-graph').onclick = e => {
      const r = e.currentTarget.getBoundingClientRect();
      goPly(Math.round((e.clientX - r.left) / r.width * S.game.moves.length));
    };
    box.querySelectorAll('[data-gr]').forEach(b => b.onclick = () => { VGUI.UI.click(); reviewAction(b.dataset.gr); });
  }

  function nextKey(mineOnly) {
    const n = S.game.moves.length;
    for (let i = curPly(); i < n; i++) {
      const j = judge(i);
      if (!j) continue;
      if (mineOnly && (S.game.moves[i].color !== S.player || !['inaccuracy', 'mistake', 'miss', 'blunder'].includes(j.kind))) continue;
      if (!mineOnly && !KEY_KINDS.includes(j.kind)) continue;
      return goPly(i + 1);
    }
    toast(mineOnly ? 'No more mistakes after this point.' : 'No more key moments after this point.');
  }

  function reviewAction(a) {
    if (a === 'best') { S.gr.showBest = !S.gr.showBest; render(); }
    else if (a === 'mistake') nextKey(true);
    else if (a === 'key') nextKey(false);
    else if (a === 'retry') startRetry();
    else if (a === 'retryAgain') { const i = S.gr.retry.i; S.gr.retry = null; S.viewPly = i + 1; startRetry(); }
    else if (a === 'retryBest') { S.gr.retry.showBest = true; render(); }
    else if (a === 'retryExit') { const i = S.gr.retry.i; S.gr.retry = null; goPly(i + 1); }
  }

  function startRetry() {
    const i = curPly() - 1;
    if (i < 0) return;
    const rec = S.game.moves[i];
    const before = evalCache.get(keyAt(i));
    S.viewPly = i;
    S.gr.retry = { i, color: rec.color, pos: null, best: before && before.best ? posAt(i).uciToMove(before.best) : 0, showBest: false,
      title: 'Retry: find a better move', text: `You played ${rec.san} here. Find a better move for ${rec.color === C.WHITE ? 'White' : 'Black'}.`, result: null };
    viewCache = null;
    render(); renderMoves();
  }

  function retryMove(m, animate) {
    const rt = S.gr.retry;
    if (!rt || rt.pos) return;
    const base = posAt(rt.i);
    const san = base.san(m);
    const pos = posAt(rt.i);
    pos.make(m);
    rt.pos = pos;
    const uci = C.moveToUci(m);
    S.selected = -1; S.targets = [];
    const finish = (kind, text) => { rt.result = kind; rt.title = GOOD_KINDS.includes(kind) ? `${san} is ${kind === 'best' ? 'the best move' : 'a great find'}!` : `${san} isn't it`; rt.text = text; render(); };
    render();
    if (animate) animateMove(C.mFrom(m), C.mTo(m));
    if (rt.best && uci === C.moveToUci(rt.best)) { finish('best', 'Correct! That is exactly what the engine recommends.'); return; }
    rt.title = 'Checking your move...'; rt.text = ''; render();
    const before = evalCache.get(keyAt(rt.i));
    evalEngine.run({ type: 'eval', fen: S.game.startFen, moves: S.game.uciList().slice(0, rt.i).concat(uci), time: 500, depth: 14 }).then(after => {
      if (S.gr.retry !== rt) return;
      const rec = { m, uci, color: rt.color, fen: pos.fen(), captured: base.board[C.mTo(m)] };
      const j = grader.classify({ pos: posAt(rt.i), rec, before, after, prevKind: null, prevMove: 0, rating: ratingOf(rt.color), standardStart: false, ply: rt.i + 1 });
      const bestSan = rt.best ? base.san(rt.best) : '';
      if (['best', 'excellent', 'great', 'brilliant'].includes(j.kind)) finish('excellent', `Good find, that works just as well. (Engine: ${bestSan})`);
      else finish(j.kind, `That is ${/^[aeiou]/.test(j.kind) ? 'an' : 'a'} ${j.kind}. Try again, or press "Show best".`);
    });
  }

  function copyPGN() {
    const names = S.player === C.WHITE ? ['You', `${S.bot.name} (${S.elo})`] : [`${S.bot.name} (${S.elo})`, 'You'];
    const pgn = S.game.pgn(names[0], names[1], S.result ? S.result.result : '*');
    const done = () => toast('PGN copied to the clipboard.');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(pgn).then(done, () => fallbackCopy(pgn, done));
    else fallbackCopy(pgn, done);
  }
  function fallbackCopy(text, done) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { toast('Could not copy.'); }
    ta.remove();
  }

  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.add('hidden'), 2000);
  }

  // =====================================================================
  //  New Game window
  // =====================================================================
  function assistsFromSettings() {
    return { botChat: set('botChat'), evalBar: set('evalBar'), threats: set('threats'), suggest: set('suggest'), feedback: set('feedback'), engine: set('engine'), allowTakebacks: set('allowTakebacks'), allowHints: set('allowHints'), blindfold: !!set('blindfold'), guard: !!set('guard') };
  }

  let ngWin = null;
  // =====================================================================
  //  Online play (see net.js). Games are casual: no rating change.
  // =====================================================================
  const ONLINE_KEY = 'checkmate.online.v1';
  const ONLINE_TCS = ['1+0', '3+2', '5+0', '10+0', '15+10'];
  const NO_ASSISTS = { botChat: false, evalBar: false, threats: false, suggest: false, feedback: false, engine: false, allowTakebacks: false, allowHints: false };
  let onlineWin = null, drawWin = null, rematchWin = null, searching = null;

  function stopOnline() {
    if (S.online && S.online.noShow) clearTimeout(S.online.noShow);
    if (S.online && S.online.unsub) S.online.unsub();
    if (S.online && S.online.retry) clearTimeout(S.online.retry);
    S.online = null;
    if (drawWin) { drawWin.close(); drawWin = null; }
    if (rematchWin) { rematchWin.close(); rematchWin = null; }
  }


  function startOnline(code, color, g) {
    stopOnline();
    if (onlineWin) { onlineWin.close(); onlineWin = null; }
    const opp = (color === 0 ? g.black : g.white) || { uid: '?', name: 'Opponent', rating: 400 };
    const look = { placeholder: true };
    const bot = { id: 'online', name: opp.name, title: 'Online opponent', look, elo: opp.rating, group: 'Online' };
    S.online = { code, color, oppUid: opp.uid };
    store.set(ONLINE_KEY, { code, color });
    const clock = g.clock.slice();
    // rejoining mid-game: the side to move has been thinking since the last update
    if (g.moves.length >= 2) clock[g.moves.length % 2] = Math.max(0, clock[g.moves.length % 2] - Math.max(0, Date.now() - g.updatedAt));
    startGame({ bot, elo: opp.rating, player: color, tc: g.tc, startFen: C.START_FEN, moves: g.moves, clock, assists: NO_ASSISTS, rated: false, online: code });
    S.online.unsub = Net.watch(code, onOnlineUpdate);
    if (g.result) endGame(Object.assign({ over: true, fromServer: true }, g.result));
    else armNoShow();
  }

  // If the opponent hasn't made their first move after 45 seconds (they never arrived, or left), cancel
  // the game. It doesn't count, and you can search again straight away.
  const NO_SHOW_MS = 45000;
  function armNoShow() {
    const on = S.online;
    if (!on) return;
    clearTimeout(on.noShow);
    const theirFirst = S.player === 0 ? 2 : 1; // moves made once the opponent has moved once
    if (S.game.moves.length >= theirFirst) return;
    on.noShow = setTimeout(() => {
      if (S.online !== on || S.over || S.game.moves.length >= theirFirst) return;
      if (S.game.pos.turn === S.player) { armNoShow(); return; } // it's my move: the clock starts once I've moved
      Net.finish(on.code, { winner: -1, reason: 'aborted', aborted: true }).catch(() => {});
      endGame({ over: true, winner: -1, reason: 'aborted', aborted: true, fromServer: true });
      toast(`${S.bot.name} didn't make a move, so the game was cancelled. It doesn't count; you can search again.`);
    }, NO_SHOW_MS);
  }

  function rejoinOnline(code) {
    Net.joinByCode(code).then(r => startOnline(r.code, r.color, r.game)).catch(e => { store.del(ONLINE_KEY); toast(e.message); renderHome(); });
  }

  // rebuild the board from the server's move list (if this browser ever gets out of step)
  function resyncOnline(g) {
    const game = new C.Game(C.START_FEN);
    for (const u of g.moves) { const m = game.pos.uciToMove(u); if (!m) break; game.play(m); }
    S.game = game;
    S.viewPly = null; viewCache = null;
    S.clock = g.clock.slice(); S.clockStart = performance.now();
    refresh();
  }

  function onOnlineUpdate(g, err) {
    if (err) { setStatus(err, 'check'); return; }
    if (!S.online || !g || g.code !== S.online.code) return;
    const local = S.game.moves.length;
    if (g.moves.length > local) {
      // the opponent moved (or this browser was behind)
      for (let i = local; i < g.moves.length; i++) {
        const m = S.game.pos.uciToMove(g.moves[i]);
        if (!m) { resyncOnline(g); break; }
        applyMove(m, i === g.moves.length - 1);
      }
      if (timed()) { S.clock = g.clock.slice(); S.clockStart = performance.now(); }
      if (drawWin) { drawWin.close(); drawWin = null; }
      refresh();
    } else if (g.moves.length < local && !S.online.sending) resyncOnline(g);
    // draw offers
    if (!S.over && g.drawOffer === (S.online.color ^ 1) && !drawWin) {
      chatLine('', `${S.bot.name} offers a draw.`, 'sys');
      drawWin = VGUI.frame({
        title: 'Draw offer', width: 'min(340px, 92vw)',
        render: body => body.append(h('p', {}, `${S.bot.name} offers a draw.`)),
        buttons: [
          { label: 'Accept draw', primary: true, onclick: w => { w.close(); drawWin = null; Net.answerDraw(S.online.code, true).catch(e => toast(e.message)); } },
          { label: 'Decline', onclick: w => { w.close(); drawWin = null; Net.answerDraw(S.online.code, false).catch(() => {}); } },
        ],
        onclose: () => { drawWin = null; },
      });
    }
    if (g.drawOffer == null && drawWin) { drawWin.close(); drawWin = null; }
    if (g.drawOffer === S.online.color && !S.online.toldOffer) { S.online.toldOffer = true; }
    if (g.drawOffer == null) S.online.toldOffer = false;
    // the game ended (by the opponent, or confirmed by the server)
    if (g.result && !S.over) {
      if (g.result.reason === 'agreement') chatLine('', 'Draw agreed.', 'sys');
      endGame(Object.assign({ over: true, fromServer: true, result: g.result.winner === -1 ? '1/2-1/2' : g.result.winner === 0 ? '1-0' : '0-1' }, g.result));
    }
    // rematch
    if (g.rematch) {
      if (g.rematch.gameId) { const next = g.rematch.gameId; if (rematchWin) { rematchWin.close(); rematchWin = null; } rejoinOnline(next); return; }
      if (g.rematch.declined && g.rematch.by === S.online.color && !S.online.declinedSeen) { S.online.declinedSeen = true; toast(`${S.bot.name} declined the rematch.`); }
      if (g.rematch.by !== S.online.color && !g.rematch.declined && !rematchWin) {
        rematchWin = VGUI.frame({
          title: 'Rematch?', width: 'min(340px, 92vw)',
          render: body => body.append(h('p', {}, `${S.bot.name} wants a rematch (colours swapped).`)),
          buttons: [
            { label: 'Accept', primary: true, onclick: w => { w.close(); rematchWin = null; Net.acceptRematch(S.online.code).catch(e => toast(e.message)); } },
            { label: 'Decline', onclick: w => { w.close(); rematchWin = null; Net.declineRematch(S.online.code).catch(() => {}); } },
          ],
          onclose: () => { rematchWin = null; },
        });
      }
    }
  }

  // send my move; retry if the connection drops
  function onlineSendMove(rec) {
    const on = S.online;
    const ply = S.game.moves.length - 1;
    const st = S.game.status();
    const result = st.over ? { winner: st.winner, reason: st.reason } : null;
    const clock = timed() ? [Math.round(S.clock[0]), Math.round(S.clock[1])] : [0, 0];
    let tries = 0;
    on.sending = true;
    const attempt = () => {
      if (S.online !== on) return;
      Net.sendMove(on.code, ply, rec.uci, clock, result).then(g => {
        on.sending = false;
        if (!g) Net.joinByCode(on.code).then(r => { if (S.online === on) resyncOnline(r.game); }).catch(() => {});
      }).catch(e => {
        tries++;
        setStatus(`Connection problem, retrying... (${e.message})`, 'check');
        if (tries < 12) on.retry = setTimeout(attempt, Math.min(8000, 1000 * tries));
        else { on.sending = false; toast('Could not send your move. Check your connection, then use "Rejoin" from the home page.'); }
      });
    };
    attempt();
  }

  function onlineFlag(color) {
    const on = S.online;
    if (on.claiming || S.over) return;
    const other = color ^ 1;
    const res = onlyMinorOrKing(other) ? { winner: -1, reason: 'timeout vs insufficient material' } : { winner: other, reason: 'timeout' };
    if (color === S.player) {
      S.clock[color] = 0;
      endGame(Object.assign({ over: true, result: res.winner === -1 ? '1/2-1/2' : res.winner === 0 ? '1-0' : '0-1' }, res));
      return;
    }
    // the opponent ran out: give their last move a moment to arrive, then claim the win
    on.claiming = true;
    const ply = S.game.moves.length;
    setTimeout(() => {
      if (S.online !== on || S.over) { on.claiming = false; return; }
      Net.finish(on.code, res, ply).then(g => {
        on.claiming = false;
        if (g && !S.over) endGame(Object.assign({ over: true, fromServer: true }, res));
      }).catch(() => { on.claiming = false; });
    }, 1500);
  }

  function onlineOfferDraw() {
    if (S.game.moves.length < 2) return;
    chatLine('', 'You offered a draw.', 'sys');
    Net.offerDraw(S.online.code, S.player).catch(e => toast(e.message));
  }

  function onlineRematch() {
    if (!S.online) return;
    chatLine('', 'You asked for a rematch. Waiting for an answer...', 'sys');
    Net.askRematch(S.online.code, S.player).then(g => {
      // both asked at the same time: accept theirs
      if (!g) Net.acceptRematch(S.online.code).catch(() => {});
    }).catch(e => toast(e.message));
  }

  // ---------- the "Play online" window ----------
  function openOnline(opts) {
    opts = opts || {};
    if (onlineWin) { onlineWin.close(); onlineWin = null; }
    if (!Net.available()) {
      VGUI.frame({
        title: 'Play online', width: 'min(460px, 94vw)',
        render: body => body.append(h('p', {}, 'Online play is not switched on for this copy of the site yet.'),
          h('p', { class: 'v-desc' }, 'The site owner needs to add their free Firebase settings to js/config.js. The steps are in docs/ONLINE_SETUP.md.')),
        buttons: [{ label: 'OK', primary: true, onclick: w => w.close() }],
      });
      return;
    }
    const d = { tc: set('onlineTc') || '5+0', color: 'r', code: opts.join || '', view: null, created: null };
    const tcRadios = () => VGUI.radios(ONLINE_TCS.map(id => [id, tcLabel(id)]), d.tc, v => { d.tc = v; Settings.set('onlineTc', v); onlineWin.refresh(); });
    const nameRow = () => {
      const inp = h('input', { class: 'v-input', value: Account.user.name || 'Guest', maxlength: '24' });
      inp.addEventListener('change', () => { Account.setName(inp.value.trim() || 'Guest'); });
      return VGUI.row('Your name', inp, Account.signedIn() ? 'Signed in with Google.' : 'Shown to your opponent. Signing in is not needed.');
    };
    const startSearch = () => {
      if (searching) return;
      const q = Net.quickMatch(d.tc, text => { if (searching) { searching.text = text; if (onlineWin) onlineWin.refresh(); } });
      searching = { tc: d.tc, cancel: q.cancel, text: 'Looking for an opponent...' };
      if (onlineWin) onlineWin.refresh();
      q.promise.then(r => {
        if (!r) return;
        searching = null;
        Net.joinByCode(r.code).then(j => startOnline(j.code, j.color, j.game)).catch(e => toast(e.message));
      }).catch(e => { searching = null; toast(e.message); if (onlineWin) onlineWin.refresh(); });
    };
    if (opts.search) d.tc = opts.search;
    const saved = store.get(ONLINE_KEY);
    const rejoinRow = () => (saved && !(S.online && !S.over) ? h('div', { class: 'online-rejoin v-inset' }, h('span', {}, `You have an online game in progress (${saved.code}).`), VGUI.button('Rejoin', () => rejoinOnline(saved.code), 'primary')) : null);
    onlineWin = VGUI.frame({
      title: 'Play online', width: 'min(520px, 96vw)',
      tabs: [
        { id: 'quick', label: 'Quick match', render: body => {
          if (searching) {
            body.append(h('div', { class: 'online-wait' }, h('div', { class: 'spinner' }), h('b', {}, searching.text || 'Looking for an opponent...'), h('p', { class: 'v-desc' }, `${tcLabel(searching.tc)} · Casual game · You will be matched with the next player who searches.`)),
              VGUI.button('Cancel search', () => { const s = searching; searching = null; s.cancel(); onlineWin.refresh(); }));
            return;
          }
          const rj = rejoinRow(); if (rj) body.append(rj);
          body.append(nameRow(), VGUI.group('Time control', tcRadios()),
            h('p', { class: 'v-desc' }, 'Online games are casual: they do not change your rating. Bots, puzzles and lessons keep working even if online play is unavailable.'),
            VGUI.button('Find an opponent', startSearch, 'primary big'));
        } },
        { id: 'friend', label: 'Play a friend', render: body => {
          if (d.created) {
            const link = location.href.split('#')[0] + '#join=' + d.created.code;
            body.append(h('div', { class: 'online-code' }, h('small', {}, 'GAME CODE'), h('b', {}, d.created.code)),
              h('p', { class: 'center' }, 'Send this code to your friend. They open the site, choose Play online > Play a friend, and enter it.'),
              h('div', { class: 'btn-grid', style: { gridTemplateColumns: '1fr 1fr' } },
                VGUI.button('Copy code', () => { navigator.clipboard && navigator.clipboard.writeText(d.created.code); toast('Code copied'); }),
                VGUI.button('Copy link', () => { navigator.clipboard && navigator.clipboard.writeText(link); toast('Link copied'); })),
              h('div', { class: 'online-wait' }, h('div', { class: 'spinner' }), h('span', {}, 'Waiting for your friend to join...')),
              VGUI.button('Cancel', () => { if (d.unsub) d.unsub(); d.created = null; onlineWin.refresh(); }));
            return;
          }
          const rj = rejoinRow(); if (rj) body.append(rj);
          const codeIn = h('input', { class: 'v-input online-code-in', value: d.code, placeholder: 'ABC123', maxlength: '8' });
          codeIn.addEventListener('input', () => { d.code = codeIn.value.toUpperCase(); });
          body.append(nameRow(),
            VGUI.group("Join a friend's game", h('div', { class: 'online-join' }, codeIn, VGUI.button('Join', () => {
              Net.joinByCode(d.code).then(r => startOnline(r.code, r.color, r.game)).catch(e => toast(e.message));
            }, 'primary'))),
            VGUI.group('Or create a game for a friend', tcRadios(),
              h('div', { style: { marginTop: '8px' } }, VGUI.radios([['w', 'I play White'], ['r', 'Random'], ['b', 'I play Black']], d.color, v => { d.color = v; onlineWin.refresh(); })),
              h('div', { style: { marginTop: '10px' } }, VGUI.button('Create game', () => {
                Net.createFriendGame(d.tc, d.color).then(r => {
                  d.created = r;
                  onlineWin.refresh();
                  d.unsub = Net.watch(r.code, (g, err) => {
                    if (err) { toast(err); return; }
                    if (g && g.status === 'active' && d.created) { const c = d.created; d.created = null; if (d.unsub) d.unsub(); startOnline(c.code, c.color, g); }
                  });
                }).catch(e => toast(e.message));
              }, 'primary'))));
        } },
      ],
      startTab: opts.join ? 'friend' : (opts.tab || 'quick'),
      buttons: [{ label: 'Close', onclick: w => w.close() }],
      onclose: () => {
        onlineWin = null;
        if (d.unsub && d.created) d.unsub();
        if (searching) { const sr = searching; searching = null; sr.cancel(); } // closing the window stops the search
      },
    });
    if (opts.search && !(saved && !(S.online && !S.over))) startSearch();
  }

  // segmented buttons that update themselves (no window refresh, so nothing jumps or loses its scroll)
  function seg(options, value, onchange, cls) {
    const wrap = h('div', { class: 'v-radios ' + (cls || '') });
    options.forEach(([v, l]) => {
      const b = h('button', { class: 'v-btn small' + (v === value ? ' on' : ''), onclick: () => {
        VGUI.UI.click(); wrap.querySelectorAll('.v-btn').forEach(x => x.classList.toggle('on', x === b)); onchange(v);
      } });
      if (l && l.nodeType) b.append(l); else b.innerHTML = l;
      wrap.append(b);
    });
    return wrap;
  }

  // New game against a bot: everything on one page (opponent, time, colour; extras folded away)
  function openNewGame(botId, preset) {
    if (ngWin) return;
    const d = Object.assign({ botId: botId || set('botId'), elo: set('elo'), color: set('color'), tc: set('tc'), variant: set('variant'), fen: set('fen') }, assistsFromSettings());
    if (!Bots.BOTS.some(b => b.id === d.botId)) d.botId = 'custom';
    if (botId && botId !== 'custom') d.elo = Bots.byId(botId).elo;
    if (preset) Object.assign(d, preset);
    const currentBot = () => d.botId === 'custom' ? Bots.custom(d.elo) : Bots.byId(d.botId);

    const render = body => {
      // ---- left: opponent list
      const rows = [];
      let lastGroup = '';
      Bots.BOTS.forEach(b => { if (b.group !== lastGroup) { rows.push({ section: b.group }); lastGroup = b.group; } rows.push(b); });
      rows.push({ section: 'Custom' });
      rows.push(Bots.custom(d.elo));
      const card = h('div', { class: 'ng-card' });
      const list = VGUI.listPanel(
        [{ label: '', width: '30px', render: r => `<span class="list-ava">${Bots.avatar(r.look, 26)}</span>` }, { label: 'Opponent', render: r => `<b class="ng-li-name">${r.name}</b><small class="ng-li-sub">${r.title}</small>` }, { label: 'Rating', width: '46px', render: r => r.id === 'custom' ? 'any' : r.elo }],
        rows, rows.findIndex(r => r.id === d.botId), (r, i) => {
          d.botId = r.id; if (r.id !== 'custom') d.elo = r.elo;
          list.querySelectorAll('.v-list-row').forEach(x => x.classList.remove('on'));
          const rowEls = list.querySelectorAll('.v-list-row'); let n = -1;
          rows.forEach((x, k) => { if (!x.section) n++; if (k === i) rowEls[n].classList.add('on'); });
          syncStrip();
          drawCard();
        }, { noScroll: true });
      // phones: the same opponents as a row of portraits you can swipe through
      const stripRows = rows.filter(r => !r.section);
      const strip = h('div', { class: 'ng-strip' }, ...stripRows.map(r => h('button', { class: 'ng-strip-bot' + (r.id === d.botId ? ' on' : ''), 'data-id': r.id, onclick: () => {
        VGUI.UI.click(); d.botId = r.id; if (r.id !== 'custom') d.elo = r.elo;
        const k = rows.indexOf(r), rowEls = list.querySelectorAll('.v-list-row'); let n = -1;
        rowEls.forEach(x => x.classList.remove('on'));
        rows.forEach((x, j) => { if (!x.section) n++; if (j === k) rowEls[n].classList.add('on'); });
        syncStrip(); drawCard();
      } }, h('span', { class: 'ng-strip-ava', html: Bots.avatar(r.look, 52) }), h('b', {}, r.id === 'custom' ? 'Custom' : r.name), h('small', {}, r.id === 'custom' ? 'any' : String(r.elo)))));
      const syncStrip = () => strip.querySelectorAll('.ng-strip-bot').forEach(x => x.classList.toggle('on', x.dataset.id === d.botId));
      const drawCard = () => {
        const b = currentBot();
        card.innerHTML = '';
        card.append(h('div', { class: 'ng-portrait', html: Bots.avatar(b.look, 64) },
          h('div', {}, h('div', { class: 'ng-name' }, b.name), h('div', { class: 'ng-title' }, b.title), h('div', { class: 'elo' }, 'Rating ' + (d.botId === 'custom' ? d.elo : b.elo)))),
          h('div', { class: 'ng-blurb' }, b.blurb));
        if (d.botId === 'custom') {
          const lab = h('b', {}, ' ' + d.elo);
          card.append(h('div', { class: 'ng-custom' }, h('div', {}, 'Strength:', lab),
            VGUI.slider(400, 2400, 50, d.elo, v => { d.elo = v; lab.textContent = ' ' + v; }),
            h('div', { class: 'v-desc' }, 'Custom bot games are unrated.')));
        }
      };
      drawCard();

      // ---- right: settings
      const tcRow = (label, ids) => h('div', { class: 'ng-tcrow' }, h('span', { class: 'ng-tclabel' }, label),
        seg(ids.map(id => [id, id === 'none' ? 'No timer' : TCS.find(t => t[0] === id)[1]]), d.tc, v => {
          d.tc = v; tcBox.querySelectorAll('.v-btn').forEach(x => x.classList.toggle('on', x.dataset.tc === v));
        }, 'tc'));
      const tcBox = h('div', { class: 'ng-tc' }, ...TC_GROUPS.map(([g, ids]) => tcRow(g, ids)), tcRow('Casual', ['none']));
      // tag the buttons so a pick in one row clears the others
      const allIds = TC_GROUPS.flatMap(g => g[1]).concat(['none']);
      tcBox.querySelectorAll('.v-btn').forEach((b, k) => { b.dataset.tc = allIds[k]; });

      const piece = (c, t) => h('img', { src: Pieces.pieceURI(set('pieces'), c, t), alt: '' });
      const colorSeg = seg([
        ['w', h('span', { class: 'color-btn' }, piece('w', 'K'), 'White')],
        ['r', h('span', { class: 'color-btn' }, piece('w', 'P'), piece('b', 'P'), 'Random')],
        ['b', h('span', { class: 'color-btn' }, piece('b', 'K'), 'Black')],
      ], d.color, v => { d.color = v; });

      // extras, folded away
      const cb = (k, label, desc) => VGUI.checkbox(label, d[k], v => { d[k] = v; }, desc);
      const fenBox = h('div', { class: d.variant === 'fen' ? '' : 'hidden', style: { marginTop: '6px' } }, fenInput(d));
      const varNote = h('div', { class: 'v-desc' + (d.variant !== 'standard' ? '' : ' hidden') }, 'Odds and custom-position games are unrated.');
      const more = h('details', { class: 'ng-more' },
        h('summary', {}, 'More options', h('small', {}, 'Starting position, thinking time, assists')),
        h('div', { class: 'ng-more-body' },
          h('div', { class: 'ng-sub' }, 'Starting position'),
          VGUI.select(VARIANTS, d.variant, v => { d.variant = v; fenBox.classList.toggle('hidden', v !== 'fen'); varNote.classList.toggle('hidden', v === 'standard'); }),
          varNote, fenBox,
          h('div', { class: 'ng-sub' }, 'Bot'),
          VGUI.checkbox('Realistic thinking time', !!set('realisticTime'), v => Settings.set('realisticTime', v), 'The bot takes as long as a human of its rating would.'),
          cb('botChat', 'Bot chat', 'The bot talks during the game.'),
          h('div', { class: 'ng-sub' }, 'Blindfold'),
          cb('blindfold', 'Blindfold game', 'The pieces are invisible. The bot\'s moves are read aloud. Tap squares, type or say your moves; hold Peek to look.'),
          h('div', { class: 'ng-sub' }, 'Assists'),
          cb('guard', 'Blunder guard', 'Stops you before a move that loses material and shows why. Guard games are unrated.'),
          h('div', { class: 'ng-assists' },
            cb('evalBar', 'Evaluation bar', 'Live engine evaluation beside the board.'),
            cb('threats', 'Threat arrows', 'Red arrows show pieces of yours under attack.'),
            cb('suggest', 'Suggestion arrows', 'A green arrow shows the engine\'s best move.'),
            cb('feedback', 'Move feedback', 'Rates the last move right on the board.'),
            cb('engine', 'Engine', 'Shows the engine\'s evaluation and best move.'),
            cb('allowTakebacks', 'Allow takebacks', 'Taking a move back makes the game unrated.'),
            cb('allowHints', 'Allow hints', 'Using a hint makes the game unrated.'))));
      if (d.variant !== 'standard' || (preset && (preset.blindfold || preset.guard))) more.open = true;

      body.append(h('div', { class: 'ng-page' },
        h('div', { class: 'ng-left' }, list), strip,
        h('div', { class: 'ng-right' }, card,
          h('div', { class: 'ng-sub' }, 'Time control'), tcBox,
          h('div', { class: 'ng-sub' }, 'Play as'), colorSeg,
          more)));
    };

    ngWin = VGUI.frame({
      title: 'Play a bot', width: 'min(820px, 96vw)', render,
      buttons: [
        { label: 'Start game', primary: true, onclick: w => {
          if (d.variant === 'fen' && !validFen(d.fen)) { toast('That FEN position is not valid.'); const m = w.el && w.el.querySelector('.ng-more'); if (m) m.open = true; return; }
          Settings.setMany(d);
          const player = d.color === 'r' ? (Math.random() < 0.5 ? C.WHITE : C.BLACK) : d.color === 'b' ? C.BLACK : C.WHITE;
          const bot = currentBot();
          const startFen = startFenFor(d.variant, d.fen, player ^ 1);
          w.close();
          startGame({
            bot, elo: d.botId === 'custom' ? d.elo : bot.elo, player, tc: d.tc, startFen, variant: d.variant, fen: d.fen,
            rated: d.variant === 'standard' && d.botId !== 'custom' && !d.guard,
            assists: { botChat: d.botChat, evalBar: d.evalBar, threats: d.threats, suggest: d.suggest, feedback: d.feedback, engine: d.engine, allowTakebacks: d.allowTakebacks, allowHints: d.allowHints, blindfold: !!d.blindfold, guard: !!d.guard },
          });
        } },
        { label: 'Cancel', onclick: w => w.close() },
      ],
      onclose: () => { ngWin = null; },
    });
  }

  function validFen(fen) {
    try {
      const g = new C.Game(fen);
      const p = g.pos;
      if (p.kingSq[0] < 0 || p.kingSq[1] < 0) return false;
      if (p.isAttacked(p.kingSq[p.turn ^ 1], p.turn)) return false;
      return true;
    } catch (e) { return false; }
  }

  function fenInput(d) {
    const inp = h('input', { class: 'v-input', placeholder: C.START_FEN, spellcheck: 'false' });
    inp.value = d.fen;
    const note = h('div', { class: 'v-desc' }, 'Paste a FEN. The side to move comes from the FEN.');
    inp.addEventListener('input', () => {
      d.fen = inp.value.trim();
      note.textContent = !d.fen ? 'Paste a FEN.' : validFen(d.fen) ? 'Position OK.' : 'Not a valid position yet.';
    });
    return h('div', {}, inp, note);
  }

  // =====================================================================
  //  Game menu (Esc) — pauses the game and the clock
  // =====================================================================
  let menuWin = null;
  function openGameMenu() {
    if (menuWin || !S.game || S.over) return;
    pause();
    document.body.classList.add('paused');
    let keepPaused = false;
    const item = (label, fn) => VGUI.button(label, () => fn());
    menuWin = VGUI.frame({
      title: 'Game menu', width: '280px',
      render: body => body.append(h('div', { class: 'menu-list' },
        item('Resume game', () => menuWin.close()),
        item('Options', () => { keepPaused = true; menuWin.close(); Settings.openOptions(null, () => { resume(); document.body.classList.remove('paused'); }); document.body.classList.add('paused'); }),
        item('Offer draw', () => { menuWin.close(); offerDraw(); }),
        item('Resign', () => { menuWin.close(); resign(true); }),
        h('div', { class: 'sep' }),
        item('New game', () => { keepPaused = true; menuWin.close(); showHome(); openNewGame(); }),
        item('Leave to home page', () => { keepPaused = true; menuWin.close(); showHome(); }))),
      onclose: () => {
        menuWin = null;
        document.body.classList.remove('paused');
        if (!keepPaused) resume();
      },
    });
  }

  function closeWindows() {
    document.querySelectorAll('.v-layer').forEach(l => l.remove());
    ngWin = null; goWin = null; menuWin = null;
    document.body.classList.remove('paused');
  }

  // =====================================================================
  //  Screens
  // =====================================================================
  function setNav(which) {
    document.querySelectorAll('.tb-link[data-go], .mn-link[data-go]').forEach(b => b.classList.toggle('on', b.dataset.go === which));
  }

  const SCREENS = ['homeScreen', 'gameScreen', 'puzzlesScreen', 'learnScreen', 'variantsScreen', 'vgameScreen'];
  function showScreen(id) { SCREENS.forEach(s => $(s).classList.toggle('hidden', s !== id)); }
  function leaveGame() { if (S.game && !S.over && !S.review && !$('gameScreen').classList.contains('hidden')) { pause(); saveGame(); } }

  function showHome() {
    leaveGame();
    document.body.classList.remove('in-game', 'paused');
    showScreen('homeScreen');
    setNav('home');
    renderHome();
  }

  function showPuzzles() {
    leaveGame();
    document.body.classList.add('in-game');
    document.body.classList.remove('paused', 'eval-on');
    showScreen('puzzlesScreen');
    setNav('puzzles');
    window.PuzzlesPage.show();
  }

  function showLearn() {
    leaveGame();
    document.body.classList.remove('paused', 'eval-on');
    document.body.classList.add('in-game');
    showScreen('learnScreen');
    setNav('learn');
    window.LearnPage.show();
  }

  function showGame() {
    document.body.classList.add('in-game');
    showScreen('gameScreen');
    setNav('play');
    if (!menuWin) resume();
    if (S.game) { render(); renderMoves(); updateStatus(); renderClocks(); }
  }

  function renderTopUser() {
    $('tbAvatar').innerHTML = youAvatar(28);
    $('tbRating').textContent = 'Rating ' + ratingText();
    if (window.Account) renderAccountChip();
  }

  function renderHome() {
    renderTopUser();
    const live = S.game && !S.over && !S.review;
    const saved = store.get(SAVE_KEY);
    const onSaved = !live && store.get(ONLINE_KEY);
    const cont = $('continueBtn');
    cont.classList.toggle('hidden', !(live || saved || onSaved));
    if (onSaved) cont.innerHTML = `<b>Rejoin your online game</b><span>Game ${onSaved.code} · tap to return</span>`;
    else if (live || saved) {
      const name = live ? S.bot.name : Bots.byId(saved.botId, saved.elo).name;
      const moves = live ? S.game.moves.length : saved.moves.length;
      cont.innerHTML = `<b>Continue your game vs ${name}</b><span>Move ${Math.ceil(moves / 2) || 1} · tap to return</span>`;
    }

    // online card: time control chips
    const tcBox = $('homeTc');
    tcBox.innerHTML = '';
    const curTc = ONLINE_TCS.includes(set('onlineTc')) ? set('onlineTc') : '5+0';
    ONLINE_TCS.forEach(id => {
      const kind = TC_GROUPS.find(g => g[1].includes(id));
      const b = h('button', { class: 'tc-chip' + (id === curTc ? ' on' : ''), onclick: () => {
        VGUI.UI.click(); Settings.set('onlineTc', id);
        tcBox.querySelectorAll('.tc-chip').forEach(x => x.classList.toggle('on', x === b));
      } }, h('b', {}, tcLabel(id)), h('span', {}, kind ? kind[0] : ''));
      tcBox.append(b);
    });
    // bot card: every bot's portrait; tap one to set up a game against it
    const lastBot = Bots.BOTS.find(b => b.id === set('botId'));
    $('homeBotNote').textContent = lastBot ? `Last opponent: ${lastBot.name} (${lastBot.elo})` : 'Pick an opponent';
    const bots = $('homeBots');
    bots.innerHTML = '';
    Bots.BOTS.forEach(b => bots.append(h('button', { class: 'mode-bot' + (lastBot === b ? ' on' : ''), title: `${b.name} (${b.elo}) · ${b.title}`,
      html: Bots.avatar(b.look, 40), onclick: () => { VGUI.UI.click(); openNewGame(b.id); } })));

    // stats
    const total = profile.w + profile.l + profile.d;
    const pct = n => total ? (n / total * 100) : 0;
    $('statsCard').innerHTML =
      `<div class="ph">Your stats</div>` +
      `<div class="stat-top"><span class="tb-ava">${youAvatar(48)}</span><div><div class="stat-rating">${profile.rating}<small>${profile.games < 5 ? 'provisional' : 'rating'}</small></div><div class="elo">${profile.games} rated game${profile.games === 1 ? '' : 's'}</div></div></div>` +
      `<div class="wdl"><i style="width:${pct(profile.w)}%;background:#7fd36a"></i><i style="width:${pct(profile.d)}%;background:#9a9a9a"></i><i style="width:${pct(profile.l)}%;background:#ff6b5e"></i></div>` +
      `<div class="wdl-legend"><span>Won <b>${profile.w}</b></span><span>Drawn <b>${profile.d}</b></span><span>Lost <b>${profile.l}</b></span></div>` +
      (profile.best ? `<div class="v-desc" style="margin-top:8px">Best win: ${profile.best.name} (${profile.best.elo})</div>` : '');

    // recent games
    const list = $('recentList');
    list.innerHTML = '';
    if (!profile.history.length) { list.innerHTML = '<div class="empty">No games yet. Your finished games will show up here.</div>'; return; }
    profile.history.forEach(rec => {
      const b = oppFor(rec);
      const res = rec.winner === -1 ? ['d', '½'] : rec.winner === rec.player ? ['w', 'W'] : ['l', 'L'];
      const date = new Date(rec.t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      const row = h('div', { class: 'rg', title: 'Review this game' },
        h('span', { class: 'ava', html: Bots.avatar(b.look, 24) }),
        h('div', { style: { minWidth: 0 } }, h('div', { class: 'rg-name' }, `${rec.botName} (${rec.elo})`), h('div', { class: 'rg-sub' }, `${tcLabel(rec.tc)} · ${Math.ceil(rec.moves.length / 2)} moves · ${date}`)),
        h('span', { class: 'res ' + res[0] }, res[1]),
        h('span', { class: 'rg-delta ' + (rec.delta > 0 ? 'res w' : rec.delta < 0 ? 'res l' : 'elo') }, rec.delta == null ? '' : (rec.delta > 0 ? '+' : '') + rec.delta));
      row.onclick = () => { VGUI.UI.click(); openReview(rec); };
      list.append(row);
    });
  }

  // ---------- buttons ----------
  const on = (id, fn) => { $(id).onclick = () => { VGUI.UI.click(); fn(); }; };
  on('undoBtn', takeback);
  on('hintBtn', hint);
  on('flipBtn', () => { S.flipped = !S.flipped; hidePromo(); render(); });
  on('flipBtn2', () => { S.flipped = !S.flipped; render(); });
  on('drawBtn', offerDraw);
  on('resignBtn', () => resign());
  on('menuBtn', openGameMenu);
  on('reportBtn', () => (S.review ? openReport() : enterReview()));
  on('pgnBtn', copyPGN);
  on('newGameBtn', openNewGame);
  on('rematchBtn2', rematch);
  on('homeBtn', showHome);
  on('navFirst', () => goPly(0));
  on('navPrev', () => goPly(curPly() - 1));
  on('navNext', () => goPly(curPly() + 1));
  on('navLast', () => goPly(S.game.moves.length));
  on('playBotBtn', () => openNewGame());
  on('pathLink', () => { VGUI.UI.click(); showLearn(); if (window.LearnPage && LearnPage.openPath) LearnPage.openPath(); });
  on('playOnlineBtn', () => openOnline({ search: ONLINE_TCS.includes(set('onlineTc')) ? set('onlineTc') : '5+0' }));
  on('playFriendBtn', () => openOnline({ tab: 'friend' }));
  $('blindInput').addEventListener('keydown', e => { if (e.key === 'Enter') blindPlay($('blindInput').value); });
  on('blindRepeat', () => { if (S.lastSan) Speech.say(Speech.sanWords(S.lastSan)); });
  on('blindMic', () => {
    $('blindNote').textContent = 'Listening... say it like "knight to f3".';
    Speech.listen(alts => blindPlay(alts[0], alts), err => { if (err !== 'nothing') $('blindNote').textContent = err === 'not-allowed' ? 'The microphone is blocked for this site.' : 'I did not catch that.'; else $('blindNote').textContent = ''; });
  });
  // Peek: hold to see the pieces (counted)
  // (the button keeps the press until it is released, so the view changing under the pointer can't end it)
  const peekOn = e => {
    if (!S.blind) return;
    e.preventDefault();
    try { $('peekBtn').setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    document.body.classList.add('peek'); S.peeks++; $('blindNote').textContent = `Peeks: ${S.peeks}`;
  };
  const peekOff = () => document.body.classList.remove('peek');
  $('peekBtn').addEventListener('pointerdown', peekOn);
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => $('peekBtn').addEventListener(ev, peekOff));
  // keyboard users: Space/Enter shows the pieces for two seconds
  $('peekBtn').addEventListener('keydown', e => {
    if ((e.key === ' ' || e.key === 'Enter') && S.blind && !document.body.classList.contains('peek')) {
      e.preventDefault(); document.body.classList.add('peek'); S.peeks++; $('blindNote').textContent = `Peeks: ${S.peeks}`; setTimeout(peekOff, 2000);
    }
  });
  if (/^#join=/.test(location.hash)) setTimeout(() => openOnline({ join: location.hash.slice(6).toUpperCase() }), 600);
  on('continueBtn', continueGame);
  on('optionsBtn', () => Settings.openOptions());
  document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
    VGUI.UI.click();
    if (window.VariantsPage && b.dataset.go !== 'variants') VariantsPage.leave();
    if (window.LearnPage && b.dataset.go !== 'learn') LearnPage.leave();
    if (b.dataset.go === 'variants') { leaveGame(); window.VariantsPage.show(); return; }
    if (b.dataset.go === 'home') showHome();
    else if (b.dataset.go === 'puzzles') showPuzzles();
    else if (b.dataset.go === 'learn') showLearn();
    else if (S.game && !S.over && !S.review) showGame();
    else openNewGame();
  }));

  function updateSoundBtn() { $('soundBtn').innerHTML = Icons.html(set('sound') ? 'soundOn' : 'soundOff', 22); }
  on('soundBtn', () => Settings.set('sound', !set('sound')));

  document.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    const inGame = !$('gameScreen').classList.contains('hidden') && S.game;
    if (e.key === 'Escape') {
      const layers = document.querySelectorAll('.v-layer');
      if (layers.length) { layers[layers.length - 1].querySelector('.v-x').click(); return; }
      if (!$('promo').classList.contains('hidden')) { hidePromo(); deselect(); return; }
      if (inGame && !S.over) openGameMenu();
      return;
    }
    if (!inGame || document.querySelector('.v-layer')) return;
    if (e.key === 'f' || e.key === 'F') { S.flipped = !S.flipped; render(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); if (!S.gr.retry) goPly(curPly() - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); if (!S.gr.retry) goPly(curPly() + 1); }
    else if (e.key === 'Home') goPly(0);
    else if (e.key === 'End') goPly(S.game.moves.length);
  });

  Settings.onChange(k => {
    if (k === 'sound' || k === '*') updateSoundBtn();
    if (k === 'whiteBottom' && S.game) S.flipped = set('whiteBottom') ? false : S.player === C.BLACK;
    if (S.game) { render(); renderMoves(); }
  });

  // =====================================================================
  //  Skill level (starting rating), account window
  // =====================================================================
  const LEVELS = [
    [400, 'New to chess', 'I am just learning how the pieces move.'],
    [800, 'Beginner', 'I know the rules and play casually.'],
    [1200, 'Intermediate', 'I know basic tactics and some openings.'],
    [1600, 'Advanced', 'I play regularly and study the game.'],
  ];
  function openSkillPicker(first) {
    const pick = r => {
      profile.rating = r;
      profile.levelChosen = r;
      saveProfile();
      if (window.PuzzlesPage) PuzzlesPage.admin.setRatingIfNew(r);
      renderHome();
      if (r === 400) toast('Tip: start with Learn > How the pieces move.');
    };
    VGUI.frame({
      title: first ? 'Welcome to Checkmate' : 'Skill level', width: 'min(460px, 94vw)',
      render: body => {
        body.append(h('p', { class: 'v-desc', style: { fontSize: '12px', marginTop: 0 } }, 'What is your chess level? This sets your starting rating. It will adjust as you play.'));
        const list = h('div', { class: 'level-list' });
        LEVELS.forEach(([r, name, desc]) => list.append(h('button', { class: 'level' + (profile.levelChosen === r ? ' on' : ''), onclick: () => { VGUI.UI.click(); pick(r); document.querySelector('.v-layer:last-child .v-x').click(); } },
          h('b', {}, name), h('span', {}, desc), h('em', {}, String(r)))));
        body.append(list);
      },
      buttons: first ? [{ label: 'Skip (start at 400)', onclick: w => { pick(400); w.close(); } }] : [{ label: 'Cancel', onclick: w => w.close() }],
    });
  }

  function openAccount() {
    const A = window.Account;
    VGUI.frame({
      title: 'Account', width: 'min(440px, 94vw)',
      render: body => {
        const u = A.user;
        body.append(h('div', { class: 'acct-top' },
          h('span', { class: 'tb-ava big', html: u.photo ? `<img src="${u.photo}" alt="">` : youAvatar(56) }),
          h('div', {}, h('div', { class: 'ng-name' }, u.name, A.isAdmin() ? h('span', { class: 'chip admin' }, 'ADMIN') : null),
            h('div', { class: 'elo' }, A.signedIn() ? `Signed in with Google${u.email ? ' · ' + u.email : ''}` : 'Guest · progress is saved in this browser only'),
            h('div', {}, `Rating ${ratingText()}  ·  Puzzles ${PuzzlesPage.admin.get().rating}`))));
        if (A.status) body.append(h('div', { class: 'v-desc', style: { margin: '8px 0' } }, A.status));
        const g = h('div', { class: 'adm-btns' });
        if (!A.signedIn()) {
          const b = VGUI.button('Sign in with Google', async () => { try { await A.signInWithGoogle(); } catch (e) { toast(e.message); } }, 'primary');
          if (!A.ready) { b.disabled = true; b.title = A.status; }
          g.append(b);
        } else g.append(VGUI.button('Sign out', () => A.signOut()));
        if (profile.games < 5) g.append(VGUI.button('Change skill level', () => { closeWindows(); openSkillPicker(false); }));
        if (A.isAdmin()) g.append(VGUI.button('Open admin console', () => { closeWindows(); AdminConsole.open(); }));
        body.append(g);
        if (!A.isAdmin() && A.canUnlockOffline()) {
          const isFile = location.protocol === 'file:';
          const code = h('input', { class: 'v-input', placeholder: 'Admin code', style: { width: '160px', fontFamily: 'inherit' } });
          body.append(VGUI.group('Admin tools',
            h('div', { class: 'v-desc' }, isFile ? 'You are running the site from your own computer, so you can turn on the admin tools for testing.' : 'Enter the offline admin code from config.js.'),
            h('div', { class: 'adm-btns' }, isFile ? null : code, VGUI.button('Unlock admin tools', () => {
              if (A.unlockOfflineAdmin(code.value)) { closeWindows(); toast('Admin tools unlocked'); renderTopUser(); AdminConsole.open(); }
              else toast('Wrong code');
            }))));
        }
        if (!A.signedIn()) {
          const nm = h('input', { class: 'v-input', value: u.name, style: { width: '180px', fontFamily: 'inherit' } });
          body.append(VGUI.row('Display name', h('span', { class: 'adm-inline' }, nm, VGUI.button('Save', () => { A.setName(nm.value.trim().slice(0, 24) || 'Guest'); renderTopUser(); toast('Name saved'); }))));
        }
      },
      buttons: [{ label: 'Close', primary: true, onclick: w => w.close() }],
    });
  }

  // ---------- bridge for the Puzzles, Learn and Admin pages ----------
  window.App = {
    toast, openOnline,
    playBlindfold() { showHome(); openNewGame(null, { blindfold: true }); },
    playGuard() { showHome(); openNewGame(null, { guard: true }); },
    newGame() { showHome(); openNewGame(); },
    showScreen, setNav, youAvatar,
    openPuzzle(p) { showPuzzles(); window.PuzzlesPage.openPuzzle(p); },
    playLine(line, side) {
      const bot = Bots.nearest(profile.rating);
      startGame({ bot, elo: bot.elo, player: side, tc: 'none', startFen: C.START_FEN, moves: line.uci.slice(), variant: 'standard', rated: false, assists: assistsFromSettings() });
    },
    profile: () => profile,
    setProfile(patch) { Object.assign(profile, patch); saveProfile(); renderTopUser(); if (!$('homeScreen').classList.contains('hidden')) renderHome(); if (S.game) renderBars(); },
    chooseLevel: () => openSkillPicker(false),
    game: {
      info() {
        if (!S.game || S.review) return null;
        return { bot: S.bot.name, elo: S.elo, moves: S.game.moves.length, timed: timed(), rated: S.rated, over: S.over, player: S.player,
          clock: [remaining(0), remaining(1)], fen: S.game.pos.fen(), engine: !!S.assists.engine, evalBar: !!S.assists.evalBar };
      },
      forceResult(kind) {
        if (!S.game || S.over || S.review) return toast('No game in progress.');
        cancelBot(); closeWindows();
        const w = kind === 'win' ? S.player : kind === 'loss' ? S.player ^ 1 : -1;
        endGame({ over: true, winner: w, result: w === -1 ? '1/2-1/2' : w === C.WHITE ? '1-0' : '0-1', reason: 'admin decision' });
      },
      setClock(color, ms) {
        if (!timed()) return;
        S.clock[color] = Math.max(0, ms);
        if (color === S.game.pos.turn) { S.clockStart = performance.now(); if (S.paused) S.pausedAt = S.clockStart; }
        renderClocks();
      },
      setBotElo(elo) { S.elo = elo; fillHeader(); render(); },
      setAssist(k, v) { S.assists[k] = v; render(); pumpAnalysis(); },
    },
  };

  function renderAccountChip() {
    const A = window.Account;
    $('tbName').textContent = A.user.name;
    $('tbAdmin').classList.toggle('hidden', !A.isAdmin());
    if (A.user.photo) $('tbAvatar').innerHTML = `<img src="${A.user.photo}" alt="">`;
  }
  window.Account.onChange(() => { renderTopUser(); });
  $('tbUser').onclick = () => { VGUI.UI.click(); openAccount(); };
  $('tbAdmin').onclick = e => { e.stopPropagation(); VGUI.UI.click(); AdminConsole.open(); };
  document.addEventListener('keydown', e => {
    if (e.ctrlKey && e.shiftKey && (e.key === 'A' || e.key === 'a') && window.Account.isAdmin()) { e.preventDefault(); AdminConsole.open(); }
  });

  // ---------- boot ----------
  Settings.applyTheme();
  $('logoMark').innerHTML = `<img src="${Pieces.pieceURI('steel', 'w', 'N')}" alt="">`;
  if ($('brandMark')) $('brandMark').innerHTML = `<img src="${Pieces.pieceURI('steel', 'w', 'N')}" alt="">`;
  updateSoundBtn();
  showHome();
  if (!profile.levelChosen && profile.games < 5) setTimeout(() => openSkillPicker(true), 300);
})();
