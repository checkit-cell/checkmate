/*
 * vpage.js — the Variants section: variant list, rules, new game, and the variant game screen.
 * Uses its own engine (vcore.js) and board (vboard.js). Regular chess code is never called here,
 * apart from shared look-and-feel helpers (windows, bot portraits, settings for sound).
 */
(function (global) {
  'use strict';
  const VC = VariantCore();
  const INFO = VariantInfo;
  const { h } = VGUI;
  const $ = id => document.getElementById(id);
  const KEY = 'checkmate.variants.v1';
  const SAVE = 'checkmate.vgame.v1';
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
  };
  const data = Object.assign({ last: { id: 'chess960', c960: false, botId: 'marcus', color: 'random', tc: 'none' }, stats: {} }, store.get(KEY) || {});
  const saveData = () => store.set(KEY, data);
  const LETTER = ' PNBRQK';
  const add = (el, ...kids) => el.append(...kids.filter(k => k != null && k !== false));
  const COLOR_NAME = ['White', 'Black'];

  // ---------------------------------------------------------------- sound (own tiny synth)
  let actx = null;
  function tone(freq, dur, type, vol, when) {
    try {
      if (!Settings.get('sound')) return;
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const t = actx.currentTime + (when || 0);
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type || 'triangle';
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(Math.max(0.0002, (vol || 0.15) * (Settings.get('volume') || 70) / 70), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(actx.destination);
      o.start(t); o.stop(t + dur);
    } catch (e) { /* no audio */ }
  }
  const sounds = {
    move: () => tone(420, 0.07, 'triangle', 0.2),
    capture: () => { tone(180, 0.09, 'square', 0.07); tone(140, 0.12, 'triangle', 0.18, 0.02); },
    boom: () => { tone(90, 0.25, 'sawtooth', 0.12); tone(60, 0.35, 'triangle', 0.2, 0.03); },
    check: () => { tone(740, 0.08, 'square', 0.06); tone(560, 0.12, 'square', 0.06, 0.08); },
    duck: () => tone(980, 0.06, 'sine', 0.1),
    end: () => { tone(392, 0.15, 'triangle', 0.15); tone(523, 0.3, 'triangle', 0.15, 0.15); },
  };

  // ---------------------------------------------------------------- bot worker
  let worker = null, workerFailed = false;
  function getWorker() {
    if (worker || workerFailed) return worker;
    try {
      const src = VariantCore.toString() + '\nconst VC = VariantCore();\n' +
        'self.onmessage = e => { const d = e.data; try { const pos = new VC.Position(d.id, d.fen); for (const u of d.moves) pos.make(pos.fromUci(u));' +
        ' const m = VC.think(pos, d.elo, d.time); self.postMessage({ token: d.token, uci: m ? pos.uci(m) : null }); } catch (err) { self.postMessage({ token: d.token, error: String(err) }); } };';
      worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      worker.onmessage = e => { const d = delivers[e.data.token]; if (d) { delete delivers[e.data.token]; d(e.data); } };
      worker.onerror = () => { workerFailed = true; worker = null; };
    } catch (e) { workerFailed = true; worker = null; }
    return worker;
  }

  // ---------------------------------------------------------------- state
  let G = null;           // current game
  let vb = null;          // board component
  let token = 0;
  let clockTimer = null;
  let selectedDrop = 0;
  const delivers = {};    // bot request token -> callback

  // ---------------------------------------------------------------- hub
  function showHub() {
    leaveGameScreen();
    App.showScreen('variantsScreen');
    App.setNav('variants');
    document.body.classList.remove('in-game', 'paused', 'eval-on');
    const root = $('variantsScreen');
    root.innerHTML = '';
    const wrap = h('div', { class: 'learn-hub' });
    root.append(wrap);
    wrap.append(h('div', { class: 'learn-head' },
      h('div', {}, h('div', { class: 'hero-kicker' }, 'VARIANTS'), h('h1', {}, 'Chess variants'),
        h('p', { class: 'hero-text' }, 'Fun twists on chess, from exploding pieces to a rubber duck. Each one has its own rules page, and the bots know how to play every variant. Variant games do not change your chess rating.')),
      h('div', { class: 'learn-progress v-panel' }, h('b', {}, String(Object.values(data.stats).reduce((n, s) => n + s.w + s.l + s.d, 0))), h('span', {}, 'variant games played'))));
    const saved = store.get(SAVE);
    if ((G && !G.over) || (saved && !saved.over)) {
      const g = G && !G.over ? G : saved;
      wrap.append(h('div', { class: 'v-panel vcontinue' },
        h('span', {}, h('b', {}, 'Game in progress: '), `${INFO.byId(g.cfg.id).name}${g.cfg.c960 ? ' 960' : ''} vs ${botOf(g.cfg).name}`),
        VGUI.button('Continue', () => { if (!G || G.over) restore(saved); showGame(); }, 'primary')));
    }
    const iconOf = info => info.iconArt ? `<div class="${artClass(info.iconArt, 'w')}"></div>` : info.icon;
    if (global.VPieces) VPieces.apply(Settings.get('pieces'));
    INFO.GROUPS.forEach(([gid, title, sub]) => {
    wrap.append(h('div', { class: 'rep-head' }, h('b', {}, title), h('span', {}, sub)));
    const grid = h('div', { class: 'variant-grid' });
    INFO.LIST.filter(x => x.group === gid).forEach(info => {
      const st = data.stats[info.id] || { w: 0, l: 0, d: 0 };
      grid.append(h('div', { class: 'variant-card v-panel' },
        h('div', { class: 'vc-head' }, h('span', { class: 'vc-icon' + (info.iconArt ? ' art' : ''), html: iconOf(info) }),
          h('div', {}, h('div', { class: 'vc-name' }, info.name), h('div', { class: 'vc-tag' }, info.tag + (info.can960 ? ' · 960 option' : '')))),
        h('p', { class: 'vc-short' }, info.short),
        h('div', { class: 'vc-foot' },
          h('span', { class: 'elo' }, st.w + st.l + st.d ? `W ${st.w} · L ${st.l} · D ${st.d}` : 'Not played yet'),
          h('span', { class: 'vc-btns' },
            VGUI.button('Rules', () => openRules(info.id)),
            VGUI.button('Play', () => openNewGame(info.id), 'primary')))));
    });
    wrap.append(grid);
    });
  }
  function artClass(art, side) { return VPieces.artClass(art, side); }

  // ---------------------------------------------------------------- rules window
  function openRules(id, after, inGame) {
    const info = INFO.byId(id);
    VGUI.frame({
      title: info.name + ' rules', width: 'min(620px, 96vw)',
      render: body => {
        const mini = h('div', { class: 'vmini board-wrap' });
        body.append(h('div', { class: 'vrules' },
          h('div', { class: 'vrules-text' },
            h('div', { class: 'vrules-goal' }, h('span', { class: 'vc-icon' + (info.iconArt ? ' art' : ''), html: info.iconArt ? `<div class="${artClass(info.iconArt, 'w')}"></div>` : info.icon }), h('div', {}, h('small', {}, 'GOAL'), h('b', {}, info.goal))),
            h('ul', {}, ...info.rules.map(r => h('li', {}, r))),
            info.pieces ? h('div', { class: 'ph small' }, 'The pieces') : null,
            info.pieces ? h('div', { class: 'vguide' }, ...info.pieces.map(([art, name, how]) => h('div', { class: 'vguide-row' },
              h('span', { class: 'vguide-pc' }, h('div', { class: artClass(art, 'w') })),
              h('div', {}, h('b', {}, name), h('div', { class: 'v-desc' }, how))))) : null,
            h('div', { class: 'ph small' }, 'Tips'),
            h('ul', { class: 'tips' }, ...info.tips.map(r => h('li', {}, r))),
            info.can960 ? h('p', { class: 'v-desc' }, 'Also playable with a Chess960 random start: tick "960 start" when you start a game.') : null),
          h('div', { class: 'vrules-board' }, mini, h('div', { class: 'v-desc center' }, 'Starting position'))));
        const b = new VBoard(mini, { VC });
        b.set(new VC.Position(id, VC.startFen(id)), { interactive: null, hill: id === 'kingofthehill', goal: id === 'racingkings' });
        if (global.VPieces) VPieces.apply(Settings.get('pieces'));
      },
      buttons: inGame ? [{ label: 'Close', primary: true, onclick: w => w.close() }] : [
        { label: 'Play ' + info.name, primary: true, onclick: w => { w.close(); if (after) after(); else openNewGame(id); } },
        { label: 'Close', onclick: w => w.close() },
      ],
    });
  }

  // ---------------------------------------------------------------- new game window
  function botOf(cfg) { return Bots.byId(cfg.botId); }
  function openNewGame(id) {
    const d = Object.assign({}, data.last, id ? { id } : {});
    let win = null;
    win = VGUI.frame({
      title: 'New variant game', width: 'min(520px, 96vw)',
      render: body => {
        const info = INFO.byId(d.id);
        add(body,
          VGUI.row('Variant', VGUI.select(INFO.LIST.map(v => [v.id, v.name]), d.id, v => { d.id = v; win.refresh(); })),
          h('p', { class: 'v-desc ng-vdesc' }, info.short, ' ', h('button', { class: 'link', onclick: () => openRules(d.id, () => openNewGame(d.id)) }, 'Read the rules')),
          info.can960 ? VGUI.row('Start position', VGUI.checkbox('960 start (shuffled back rank)', d.c960, v => { d.c960 = v; if (v) d.alt = false; win.refresh(); })) : null,
          info.altLabel ? VGUI.row(info.can960 ? '' : 'Start position', VGUI.checkbox(info.altLabel, !!d.alt, v => { d.alt = v; if (v) d.c960 = false; win.refresh(); })) : null,
          VGUI.row('Opponent', VGUI.select(Bots.BOTS.map(b => [b.id, `${b.name} (${b.elo}) · ${b.title}`]), d.botId, v => { d.botId = v; win.refresh(); })),
          h('div', { class: 'ng-vbot' }, h('span', { class: 'list-ava', html: Bots.avatar(botOf(d).look, 40) }), h('span', { class: 'v-desc' }, botOf(d).blurb)),
          VGUI.row('Play as', VGUI.radios([['w', 'White'], ['random', 'Random'], ['b', 'Black']], d.color, v => { d.color = v; win.refresh(); })),
          VGUI.row('Time', VGUI.radios(INFO.TC.map(t => [t.id, t.label]), d.tc, v => { d.tc = v; win.refresh(); })),
          VGUI.row('', VGUI.checkbox('Realistic thinking time', !!Settings.get('realisticTime'), v => Settings.set('realisticTime', v), 'The bot thinks as long as a human of its rating would.')),
          d.id === 'horde' ? h('p', { class: 'v-desc' }, 'In Horde, White is the pawn horde and Black has the normal army.') : null);
      },
      buttons: [
        { label: 'Start game', primary: true, onclick: w => { w.close(); data.last = Object.assign({}, d); saveData(); startGame(d); } },
        { label: 'Cancel', onclick: w => w.close() },
      ],
    });
  }

  // ---------------------------------------------------------------- game
  function startGame(cfg) {
    cfg = Object.assign({}, cfg);
    const player = cfg.color === 'random' ? (Math.random() < 0.5 ? 0 : 1) : cfg.color === 'b' ? 1 : 0;
    const info = INFO.byId(cfg.id);
    if (!info.can960) cfg.c960 = false;
    if (!info.altLabel) cfg.alt = false;
    const startFen = VC.startFen(cfg.id, { c960: cfg.c960, alt: cfg.alt });
    const tc = INFO.TC.find(t => t.id === cfg.tc) || INFO.TC[0];
    G = { cfg, player, startFen, moves: [], over: null, view: null, tc, clock: tc.base ? [tc.base * 1000, tc.base * 1000] : null };
    G.pos = new VC.Position(cfg.id, startFen);
    token++;
    showGame();
    persist();
    maybeBot();
  }

  function restore(s) {
    if (!s) return;
    G = { cfg: s.cfg, player: s.player, startFen: s.startFen, moves: s.moves, over: null, view: null, tc: INFO.TC.find(t => t.id === s.cfg.tc) || INFO.TC[0], clock: s.clock };
    G.pos = new VC.Position(G.cfg.id, G.startFen);
    for (const r of G.moves) G.pos.make(G.pos.fromUci(r.uci));
    token++;
  }

  function persist() {
    if (!G) return;
    store.set(SAVE, { cfg: G.cfg, player: G.player, startFen: G.startFen, moves: G.moves.map(r => ({ uci: r.uci, san: r.san })), clock: G.clock, over: !!G.over });
  }

  function showGame() {
    App.showScreen('vgameScreen');
    App.setNav('variants');
    document.body.classList.add('in-game');
    document.body.classList.remove('paused', 'eval-on');
    if (!vb) vb = new VBoard($('vBoard'), { VC, onMove: userMove, onSelect: t => { selectedDrop = t; renderHuds(); } });
    G.lastTick = performance.now();
    render();
    startClock();
    maybeBot();
  }

  function leaveGameScreen() {
    stopClock();
    if (G && !G.over) persist();
  }

  const botColor = () => G.player ^ 1;
  const isBotTurn = () => G && !G.over && G.pos.turn === botColor();

  function posAt(ply) {
    const p = new VC.Position(G.cfg.id, G.startFen);
    for (let i = 0; i < ply; i++) p.make(p.fromUci(G.moves[i].uci));
    return p;
  }

  function render(anim) {
    if (!G) return;
    const viewing = G.view != null && G.view < G.moves.length;
    const pos = viewing ? posAt(G.view) : G.pos;
    const ply = viewing ? G.view : G.moves.length;
    const last = ply ? G.moves[ply - 1] : null;
    vb.set(pos, {
      flipped: G.flipped != null ? G.flipped : G.player === 1,
      interactive: !viewing && !G.over && !isBotTurn() && !G.duckPending ? G.player : null,
      lastMove: last ? last.hl : null,
      hill: G.cfg.id === 'kingofthehill', goal: G.cfg.id === 'racingkings',
      animate: anim && last && last.from >= 0 ? [last.from, last.to] : null,
      boom: anim && last ? last.boom : null,
      duckPick: G.duckPending && !viewing ? G.duckPending.pick : null,
    });
    vb.el.classList.toggle('viewing', viewing);
    renderHuds(pos);
    renderPanel();
  }

  function fmtClock(ms) {
    ms = Math.max(0, ms);
    const s = Math.ceil(ms / 1000), m = Math.floor(s / 60);
    return ms < 10000 ? (ms / 1000).toFixed(1) : `${m}:${String(s % 60).padStart(2, '0')}`;
  }

  function renderHuds(pos) {
    if (!G) return;
    pos = pos || (G.view != null && G.view < G.moves.length ? posAt(G.view) : G.pos);
    const flipped = G.flipped != null ? G.flipped : G.player === 1;
    const bottomColor = flipped ? 1 : 0;
    [['vTop', bottomColor ^ 1], ['vBottom', bottomColor]].forEach(([id, color]) => {
      const el = $(id), you = color === G.player, bot = botOf(G.cfg);
      el.innerHTML = '';
      const pocket = h('div', { class: 'vpocket' });
      if (pos.v.drops || pos.v.gateIds) {
        const types = [];
        for (let t = 1; t < 64; t++) if (pos.hand[color][t]) types.push(t);
        types.sort((a, b) => VC.DEFS[b].value - VC.DEFS[a].value || b - a);
        if (pos.v.gateIds && !pos.v.drops && types.length) pocket.append(h('span', { class: 'vpk-label' }, 'Reserve'));
        for (const t of types) {
          const n = pos.hand[color][t];
          const canDrop = you && pos.v.drops;
          const b = h('button', { class: 'vpk' + (you && selectedDrop === t ? ' on' : '') + (canDrop ? '' : ' them'), title: canDrop ? 'Drop' : (pos.v.gateIds ? 'Gate in when a back-rank piece first moves' : '') },
            h('div', { class: VPieces.classFor(VC, pos.v, VC.piece(t, color)) }), n > 1 ? h('b', {}, String(n)) : null);
          if (canDrop) b.addEventListener('pointerdown', e => { e.preventDefault(); vb.selectDrop(t); });
          pocket.append(b);
        }
        if (!types.length) pocket.append(h('span', { class: 'vpk-empty' }, pos.v.placement ? 'All placed' : pos.v.gateIds && !pos.v.drops ? 'Reserve empty' : 'Pocket empty'));
      }
      if (pos.v.checksToWin) {
        const c = h('span', { class: 'vchecks', title: 'Checks given' });
        for (let i = 0; i < pos.v.checksToWin; i++) c.append(h('i', { class: i < pos.checks[color] ? 'on' : '' }));
        pocket.append(c);
      }
      const clock = G.clock ? h('div', { class: 'hud-clock' + (G.pos.turn === color && !G.over ? ' running' : '') + (G.clock[color] < 20000 ? ' low' : '') }, h('b', {}, fmtClock(G.clock[color]))) : null;
      add(el,
        h('div', { class: 'hud-avatar', html: you ? (App.youAvatar ? App.youAvatar(38) : '') : Bots.avatar(bot.look, 38) }),
        h('div', { class: 'hud-info' },
          h('div', { class: 'hud-name' }, you ? 'You' : bot.name, ' ', h('span', { class: 'elo' }, you ? `(${COLOR_NAME[color]})` : `(${bot.elo})`)),
          pocket),
        !you && isBotTurn() ? h('div', { class: 'thinking' }, h('span'), h('span'), h('span')) : null,
        clock);
    });
  }

  function statusText() {
    if (G.over) {
      const o = G.over;
      if (o.winner === -1) return ['Draw: ' + o.reason + '.', ''];
      return [(o.winner === G.player ? 'You won' : `${botOf(G.cfg).name} won`) + ': ' + o.reason + '.', o.winner === G.player ? 'good' : 'check'];
    }
    if (G.view != null && G.view < G.moves.length) return [`Viewing move ${G.view}. Tap ›| to return.`, 'viewing'];
    if (G.duckPending) return ['Now move the duck: tap a highlighted square.', ''];
    const pos = G.pos;
    if (pos.inPlacement(pos.turn)) return [isBotTurn() ? `${botOf(G.cfg).name} is placing a piece...` : 'Place a piece: tap it in your pocket, then tap a square on your back rank.', ''];
    if (isBotTurn()) return [`${botOf(G.cfg).name} is thinking...`, ''];
    if (!pos.v.noCheck && pos.inCheck(pos.turn)) return ['Your move. You are in check!', 'check'];
    if (!pos.v.noCheck && pos.checkedRoyals(pos.turn).length) return ['Your move. One of your kings is attacked!', 'check'];
    if (pos.v.anti && pos.legalMoves().some(m => VC.mFlags(m) & VC.F_CAP)) return ['Your move. You must capture!', ''];
    return ['Your move.', ''];
  }

  function renderPanel() {
    const panel = $('vPanel'), info = INFO.byId(G.cfg.id), bot = botOf(G.cfg);
    panel.innerHTML = '';
    const [st, cls] = statusText();
    panel.append(
      h('div', { class: 'sp-head' }, h('span', { class: 'vc-icon sp-avatar' + (info.iconArt ? ' art' : ''), html: info.iconArt ? `<div class="${artClass(info.iconArt, 'w')}"></div>` : info.icon }),
        h('div', { class: 'sp-who' }, h('div', { class: 'sp-name' }, info.name + (G.cfg.c960 ? ' 960' : '') + (G.cfg.alt ? ' (Gothic)' : '')),
          h('div', { class: 'sp-sub' }, `vs ${bot.name} (${bot.elo}) · You play ${COLOR_NAME[G.player]} · ${G.tc.label}`))),
      h('div', { class: 'status ' + cls, id: 'vStatus' }, st),
      h('div', { class: 'vgoal' }, h('b', {}, 'Goal: '), info.goal));
    if (G.duckPending) panel.append(VGUI.button('Undo move (before placing the duck)', () => { cancelDuck(); render(); }));
    const mv = h('div', { class: 'moves v-inset vmoves' });
    for (let i = 0; i < G.moves.length; i += 2) {
      const row = h('div', { class: 'vmrow' }, h('span', { class: 'vmn' }, `${i / 2 + 1}.`));
      [i, i + 1].forEach(k => {
        if (k >= G.moves.length) return;
        const cur = (G.view != null ? G.view : G.moves.length) === k + 1;
        row.append(h('button', { class: 'vm' + (cur ? ' cur' : ''), onclick: () => { G.view = k + 1 === G.moves.length ? null : k + 1; render(); } }, G.moves[k].san));
      });
      mv.append(row);
    }
    if (!G.moves.length) mv.append(h('div', { class: 'elo vm-empty' }, 'No moves yet.'));
    const nav = h('div', { class: 'nav-row' },
      VGUI.button('|‹', () => { G.view = 0; render(); }),
      VGUI.button('‹', () => { const p = G.view != null ? G.view : G.moves.length; G.view = Math.max(0, p - 1); render(); }),
      VGUI.button('›', () => { const p = G.view != null ? G.view : G.moves.length; G.view = p + 1 >= G.moves.length ? null : p + 1; render(); }),
      VGUI.button('›|', () => { G.view = null; render(); }));
    const btns = h('div', { class: 'btn-grid' });
    if (!G.over) {
      const resign = VGUI.button('Resign', () => {
        if (resign.dataset.confirm) { endGame({ winner: botColor(), reason: 'resignation' }); return; }
        resign.dataset.confirm = '1'; resign.textContent = 'Confirm?'; resign.classList.add('confirm');
        setTimeout(() => { if (resign.isConnected) { delete resign.dataset.confirm; resign.textContent = 'Resign'; resign.classList.remove('confirm'); } }, 2500);
      });
      const back = VGUI.button('Takeback', takeback);
      back.disabled = !G.moves.some((r, i) => (i % 2 === 0 ? 0 : 1) === G.player) || isBotTurn();
      btns.append(back, VGUI.button('Flip', flip), VGUI.button('Rules', () => openRules(G.cfg.id, null, true)),
        resign, VGUI.button('New game', () => openNewGame(G.cfg.id)), VGUI.button('Variants', showHub));
    } else {
      btns.append(VGUI.button('Rematch', () => startGame(Object.assign({}, G.cfg, { color: G.player ? 'w' : 'b' })), 'primary'),
        VGUI.button('New game', () => openNewGame(G.cfg.id)), VGUI.button('Flip', flip),
        VGUI.button('Rules', () => openRules(G.cfg.id, null, true)), VGUI.button('Copy moves', copyMoves), VGUI.button('Variants', showHub));
    }
    panel.append(h('div', { class: 'ph small' }, 'Moves'), mv, nav, btns);
    mv.scrollTop = mv.scrollHeight;
  }

  function cancelDuck() {
    if (G && G.duckPending) { G.duckPending.cancel(); G.duckPending = null; }
  }

  function flip() { G.flipped = !(G.flipped != null ? G.flipped : G.player === 1); render(); }

  function copyMoves() {
    const txt = `[Variant "${INFO.byId(G.cfg.id).name}"]\n[FEN "${G.startFen}"]\n\n` + G.moves.map((r, i) => (i % 2 === 0 ? `${i / 2 + 1}. ` : '') + r.san).join(' ');
    if (navigator.clipboard) navigator.clipboard.writeText(txt);
    App.toast('Moves copied');
  }

  // ---------------------------------------------------------------- making moves
  function userMove(m) {
    if (!G || G.over || isBotTurn()) return;
    if (G.pos.v.duck && VC.mDuck(m) < 0) {
      // second step: choose where the duck goes
      G.pos.make(m);
      const after = G.pos;
      const pick = sq => { after.unmake(); G.duckPending = null; commit(VC.withDuck(m, sq), true); };
      G.duckPending = { m, pick, cancel: () => after.unmake() };
      vb.set(after, { interactive: null, lastMove: hlOf(after, m), duckPick: pick, flipped: vb.flipped });
      const [st] = statusText();
      const sEl = $('vStatus'); if (sEl) sEl.textContent = st;
      renderPanel();
      // the panel's "undo" button takes the half-made move back
      G.duckPending.cancel = () => after.unmake();
      return;
    }
    commit(m, true);
  }

  function hlOf(pos, m) {
    const fl = VC.mFlags(m);
    if (fl & VC.F_DROP) return [VC.mTo(m), VC.mTo(m)];
    if (fl & VC.F_CASTLE) { const W = pos.W, rank = Math.floor(VC.mFrom(m) / W), ks = VC.mTo(m) % W > VC.mFrom(m) % W; return [VC.mFrom(m), rank * W + (ks ? W - 2 : 2)]; }
    return [VC.mFrom(m), VC.mTo(m)];
  }

  function commit(m, byUser) {
    const pos = G.pos;
    const before = Array.from(pos.board);
    const rec = { san: pos.san(m), uci: pos.uci(m) };
    const fl = VC.mFlags(m);
    rec.hl = hlOf(pos, m);
    rec.from = (fl & VC.F_DROP) ? -1 : rec.hl[0];
    rec.to = rec.hl[1];
    const mover = pos.turn;
    pos.make(m);
    // atomic explosion squares (pieces that vanished, other than the moving piece's start square)
    if (pos.v.atomic && (fl & VC.F_CAP)) rec.boom = before.map((p, s) => (p && !pos.board[s] && s !== VC.mFrom(m) ? s : -1)).filter(s => s >= 0).concat([VC.mTo(m)]);
    G.moves.push(rec);
    G.view = null;
    if (G.clock && G.moves.length > 2) G.clock[mover] += (G.tc.inc || 0) * 1000;
    G.lastTick = performance.now();
    const end = pos.outcome();
    if (rec.boom) sounds.boom();
    else if (fl & VC.F_CAP) sounds.capture();
    else if (!pos.v.noCheck && pos.inCheck(pos.turn)) sounds.check();
    else sounds.move();
    if (pos.v.duck && VC.mDuck(m) >= 0) setTimeout(sounds.duck, 90);
    if (end) { render(true); endGame(end); return; }
    render(true);
    persist();
    if (!byUser) return;
    maybeBot();
  }

  function maybeBot() {
    if (!G || G.over || G.duckPending || !isBotTurn() || G.botThinking) return;
    if ($('vgameScreen').classList.contains('hidden')) return;
    G.botThinking = true;
    const my = ++token;
    const elo = botOf(G.cfg).elo;
    const time = Math.round(250 + (elo - 400) * 0.55);
    const start = performance.now();
    const job = { token: my, id: G.cfg.id, fen: G.startFen, moves: G.moves.map(r => r.uci), elo, time };
    const minDelay = Settings.get('botSpeed') === 'fast' ? 0 : 350 + Math.random() * 400;
    const clock0 = G.clock ? G.clock[botColor()] : null;
    const deliver = res => {
      let target = minDelay;
      if (Settings.get('realisticTime') && res.uci && window.ThinkTime && G && res.token === token) target = realisticDelay(res.uci, clock0);
      const wait = Math.max(0, target - (performance.now() - start));
      setTimeout(() => onBotReply(res), wait);
    };
    const w = getWorker();
    if (w) { delivers[my] = deliver; w.postMessage(job); }
    else setTimeout(() => {
      try {
        const pos = new VC.Position(job.id, job.fen); for (const u of job.moves) pos.make(pos.fromUci(u));
        const m = VC.think(pos, elo, time);
        deliver({ token: my, uci: m ? pos.uci(m) : null });
      } catch (err) { deliver({ token: my, error: String(err) }); }
    }, 30);
    renderHuds();
  }

  // how long a human of the bot's rating would think about this move (see thinktime.js)
  function realisticDelay(uci, clock0) {
    const pos = G.pos, m = pos.fromUci(uci);
    const legal = pos.legalMoves();
    const last = G.moves[G.moves.length - 1];
    const recapture = !!(m && last && /x/.test(last.san) && (VC.mFlags(m) & VC.F_CAP) && VC.mTo(m) === last.to);
    return ThinkTime.plan({
      elo: botOf(G.cfg).elo, clock: clock0, inc: (G.tc.inc || 0) * 1000, base: G.tc.base ? G.tc.base * 1000 : null,
      moveNo: Math.floor(G.moves.length / 2), legal: legal.length, inCheck: !pos.v.noCheck && pos.inCheck(pos.turn),
      onlyMove: legal.length === 1, recapture, book: false,
    });
  }

  function onBotReply(res) {
    if (!G || res.token !== token) return;
    G.botThinking = false;
    if (G.over || !isBotTurn()) return;
    if (res.error || !res.uci) { console.warn('variant bot error', res.error); return; }
    const m = G.pos.fromUci(res.uci);
    if (!m) { console.warn('variant bot illegal move', res.uci); return; }
    commit(m, false);
  }

  function takeback() {
    if (!G || G.over) return;
    token++;
    G.botThinking = false;
    cancelDuck();
    let n = 0;
    while (G.moves.length && (n === 0 || G.pos.turn !== G.player)) { G.pos.unmake(); G.moves.pop(); n++; }
    if (G.pos.turn !== G.player && G.moves.length) { G.pos.unmake(); G.moves.pop(); }
    G.view = null;
    render();
    persist();
    maybeBot();
  }

  function endGame(o) {
    G.over = o;
    token++;
    G.botThinking = false;
    stopClock();
    const st = data.stats[G.cfg.id] || (data.stats[G.cfg.id] = { w: 0, l: 0, d: 0 });
    if (o.winner === -1) st.d++; else if (o.winner === G.player) st.w++; else st.l++;
    saveData();
    persist();
    sounds.end();
    render();
    const won = o.winner === G.player, draw = o.winner === -1;
    VGUI.frame({
      title: 'Game over', width: 'min(360px, 94vw)',
      render: body => body.append(
        h('div', { class: 'go-result' }, draw ? 'DRAW' : won ? 'YOU WON' : 'YOU LOST'),
        h('p', { class: 'center elo' }, o.reason.charAt(0).toUpperCase() + o.reason.slice(1)),
        h('p', { class: 'center' }, `${INFO.byId(G.cfg.id).name}${G.cfg.c960 ? ' 960' : ''} · ${G.moves.length} moves`)),
      buttons: [
        { label: 'Rematch', primary: true, onclick: w => { w.close(); startGame(Object.assign({}, G.cfg, { color: G.player ? 'w' : 'b' })); } },
        { label: 'New game', onclick: w => { w.close(); openNewGame(G.cfg.id); } },
        { label: 'Close', onclick: w => w.close() },
      ],
    });
  }

  // ---------------------------------------------------------------- clocks
  function startClock() {
    stopClock();
    if (!G || !G.clock || G.over) return;
    G.lastTick = performance.now();
    clockTimer = setInterval(() => {
      if (!G || G.over) return stopClock();
      const now = performance.now(), dt = now - G.lastTick;
      G.lastTick = now;
      if (G.moves.length < 2) { renderClocksOnly(); return; }
      const c = G.duckPending ? G.player : G.pos.turn;
      G.clock[c] -= dt;
      if (G.clock[c] <= 0) {
        G.clock[c] = 0;
        const other = c ^ 1;
        endGame({ winner: G.pos.hasPieces(other) ? other : -1, reason: 'time ran out' });
        return;
      }
      renderClocksOnly();
    }, 100);
  }
  function stopClock() { if (clockTimer) clearInterval(clockTimer); clockTimer = null; }
  function renderClocksOnly() {
    const flipped = G.flipped != null ? G.flipped : G.player === 1;
    const bottomColor = flipped ? 1 : 0;
    [['vTop', bottomColor ^ 1], ['vBottom', bottomColor]].forEach(([id, color]) => {
      const el = $(id) && $(id).querySelector('.hud-clock');
      if (!el) return;
      el.querySelector('b').textContent = fmtClock(G.clock[color]);
      el.classList.toggle('running', (G.duckPending ? G.player : G.pos.turn) === color && !G.over);
      el.classList.toggle('low', G.clock[color] < 20000);
    });
  }

  document.addEventListener('keydown', e => {
    if (!G || $('vgameScreen').classList.contains('hidden') || document.querySelector('.v-layer')) return;
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    const cur = G.view != null ? G.view : G.moves.length;
    if (e.key === 'ArrowLeft') { e.preventDefault(); G.view = Math.max(0, cur - 1); render(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); G.view = cur + 1 >= G.moves.length ? null : cur + 1; render(); }
    else if (e.key === 'Home') { G.view = 0; render(); }
    else if (e.key === 'End') { G.view = null; render(); }
    else if (e.key === 'f' || e.key === 'F') flip();
  });

  // ---------------------------------------------------------------- public
  global.VariantsPage = {
    show() { if (G && !G.over && !$('vgameScreen').classList.contains('hidden')) showGame(); else showHub(); },
    hub: showHub,
    leave() { leaveGameScreen(); },
    rules: openRules,
    newGame: openNewGame,
    _debug: () => ({ G, VC }),
  };
})(window);
