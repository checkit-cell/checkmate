/*
 * settings.js — themes, saved preferences and the Options window.
 * Settings.get(key), Settings.set(key, value), Settings.setMany(obj), Settings.onChange(fn), Settings.openOptions()
 */
(function (global) {
  'use strict';
  const { h } = VGUI;

  const wood = (a, b, ang) => `repeating-linear-gradient(${ang || 96}deg, ${a} 0 2px, ${b} 2px 5px, ${a} 5px 6px, ${b} 6px 11px)`;
  const grit = (base, spot) => `radial-gradient(circle at 20% 30%, ${spot} 0 1.5px, transparent 2px) 0 0 / 9px 11px, radial-gradient(circle at 70% 60%, ${spot} 0 1px, transparent 1.6px) 0 0 / 7px 8px, ${base}`;
  const marble = (base, vein) => `radial-gradient(ellipse at 30% 20%, ${vein} 0 6%, transparent 30%), radial-gradient(ellipse at 75% 70%, ${vein} 0 5%, transparent 28%), ${base}`;

  const BOARDS = {
    slate: { name: 'Slate', light: '#a9ada4', dark: '#545c55', lc: '#545c55', dc: '#c9ccc4' },
    stone: { name: 'Stone', light: grit('#b9b5aa', 'rgba(0,0,0,.08)'), dark: grit('#6f6c66', 'rgba(0,0,0,.12)'), lc: '#6f6c66', dc: '#d3cfc4' },
    steel: { name: 'Steel', light: '#b8bec4', dark: '#59636c', lc: '#59636c', dc: '#d2d8de' },
    marble: { name: 'Marble', light: marble('#e9e9e9', '#d4d4d4'), dark: marble('#8f8f8f', '#7d7d7d'), lc: '#7a7a7a', dc: '#e9e9e9' },
    walnut: { name: 'Walnut', light: wood('#e9c99a', '#e2be8c'), dark: wood('#9a6235', '#8f5a2f'), lc: '#8f5a2f', dc: '#ecd2ab' },
    darkwood: { name: 'Dark Wood', light: wood('#c69a6a', '#bd9060', 84), dark: wood('#5e3a22', '#55331d', 84), lc: '#55331d', dc: '#d6ad7f' },
    green: { name: 'Tournament', light: '#eeeed2', dark: '#769656', lc: '#769656', dc: '#eeeed2' },
    brown: { name: 'Classic', light: '#f0d9b5', dark: '#b58863', lc: '#b58863', dc: '#f0d9b5' },
    ocean: { name: 'Ocean', light: '#9fb6c8', dark: '#3b5368', lc: '#3b5368', dc: '#c4d4e0' },
    midnight: { name: 'Midnight', light: '#7d8798', dark: '#2d3343', lc: '#2d3343', dc: '#9aa3b3' },
    copper: { name: 'Copper', light: '#d6c3a6', dark: '#8a5a3a', lc: '#8a5a3a', dc: '#eadbc5' },
    sand: { name: 'Sand', light: '#ece0c4', dark: '#b9a47c', lc: '#9c875f', dc: '#f4ead4' },
  };

  const THEMES = { dark: 'Dark', light: 'Light', midnight: 'Midnight', coffee: 'Coffee', contrast: 'High contrast' };
  const ACCENTS = {
    amber: { name: 'Amber', c: '#ffa21a' },
    sky: { name: 'Sky blue', c: '#4fb8ff' },
    lime: { name: 'Lime', c: '#8fd14f' },
    crimson: { name: 'Crimson', c: '#ff5a4e' },
    violet: { name: 'Violet', c: '#b48cff' },
    white: { name: 'White', c: '#ececec' },
  };

  const DEFAULTS = {
    board: 'slate', pieces: 'frost', pieceShape: 'classic', theme: 'dark', accent: 'amber', glass: true, backdrop: 'still',
    coords: true, highlightLast: true, animation: 'normal', pieceShadow: true,
    autoQueen: false, confirmResign: true, showLegal: true, whiteBottom: false, castling: 'normal', botSpeed: 'natural', realisticTime: false,
    showRatings: true, showMaterial: true, timestamps: true, classify: true, postGame: true,
    sound: true, uiSounds: true, volume: 70,
    botId: 'marcus', elo: 1200, color: 'w', tc: 'none', variant: 'standard', fen: '',
    botChat: true, evalBar: false, threats: false, suggest: false, feedback: true, engine: false, allowTakebacks: true, allowHints: true, blindfold: false, guard: false,
  };

  const KEY = 'checkmate.settings.v4';
  let values = Object.assign({}, DEFAULTS);
  try { Object.assign(values, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* no storage */ }
  // v1.1: the moving background redrew the whole screen every frame (laggy on phones), so everyone starts
  // on the still one once; it can still be switched back on in Options
  // v1.2: the new Frost pieces become the default; anyone still on the old default (Steel) moves over once
  if (!values.frostSwitch) { if (values.pieces === 'steel') values.pieces = 'frost'; values.frostSwitch = true; try { localStorage.setItem(KEY, JSON.stringify(values)); } catch (e) { /* ignore */ } }
  if (!values.perfReset1) { values.backdrop = values.backdrop === 'plain' ? 'plain' : 'still'; values.perfReset1 = true; try { localStorage.setItem(KEY, JSON.stringify(values)); } catch (e) { /* ignore */ } }
  if (!BOARDS[values.board]) values.board = DEFAULTS.board;
  if (!Pieces.SETS[values.pieces]) values.pieces = DEFAULTS.pieces;
  if (!ACCENTS[values.accent]) values.accent = DEFAULTS.accent;
  const listeners = [];

  function save() { try { localStorage.setItem(KEY, JSON.stringify(values)); } catch (e) { /* no storage */ } }

  const Settings = {
    BOARDS, ACCENTS, DEFAULTS, THEMES,
    get: k => values[k],
    set(k, v) {
      if (values[k] === v) return;
      values[k] = v;
      save(); applyTheme();
      listeners.forEach(fn => fn(k, v));
    },
    setMany(obj) {
      Object.assign(values, obj);
      save(); applyTheme();
      listeners.forEach(fn => fn('*'));
    },
    onChange: fn => listeners.push(fn),
    applyTheme,
    openOptions,
  };

  function applyTheme(v) {
    v = v || values;
    const b = BOARDS[v.board] || BOARDS.slate;
    const root = document.documentElement.style;
    root.setProperty('--sq-light', b.light);
    root.setProperty('--sq-dark', b.dark);
    root.setProperty('--coord-light', b.lc);
    root.setProperty('--coord-dark', b.dc);
    root.setProperty('--accent', (ACCENTS[v.accent] || ACCENTS.amber).c);
    document.body.classList.toggle('solid', !v.glass);
    document.body.dataset.backdrop = v.backdrop;
    document.body.dataset.theme = THEMES[v.theme] ? v.theme : 'dark';
    document.body.classList.toggle('no-coords', !v.coords);
    document.body.classList.toggle('no-shadow', !v.pieceShadow);
    document.body.classList.toggle('hide-ratings', !v.showRatings);
    document.body.classList.toggle('hide-material', !v.showMaterial);
    Pieces.applySet(v.pieces, v.pieceShape);
    if (window.VPieces) VPieces.apply(v.pieces);
  }

  // ---------- Options window ----------
  let openWin = null;
  function openOptions(startTab, onDone) {
    if (openWin) { if (onDone) onDone(); return; }
    const draft = Object.assign({}, values);
    const D = (k, v) => { draft[k] = v; };

    const preview = () => {
      const b = BOARDS[draft.board];
      const grid = h('div', { class: 'opt-preview' });
      const layout = [['b', 'R'], ['b', 'Q'], ['b', 'K'], ['b', 'B'], ['b', 'N'], ['b', 'P'], null, null, null, null, ['w', 'P'], ['w', 'N'], ['w', 'B'], ['w', 'Q'], ['w', 'K'], ['w', 'R']];
      layout.forEach((p, i) => {
        const light = ((Math.floor(i / 4) + i % 4) % 2) === 0;
        const sq = h('div', { style: { background: light ? b.light : b.dark } });
        if (p) sq.append(h('img', { src: Pieces.pieceURI(draft.pieces, p[0], p[1], draft.pieceShape), alt: '' }));
        grid.append(sq);
      });
      return grid;
    };

    const tabs = [
      { id: 'board', label: 'Board', render: body => {
        const list = VGUI.listPanel(
          [{ label: '', width: '46px', render: r => `<span class="sw2"><i style="background:${BOARDS[r.k].light}"></i><i style="background:${BOARDS[r.k].dark}"></i></span>` }, { label: 'Board theme', key: 'name' }],
          Object.entries(BOARDS).map(([k, b]) => ({ k, name: b.name })),
          Object.keys(BOARDS).indexOf(draft.board),
          r => { D('board', r.k); win.refresh(); }, { cls: 'short' });
        body.append(
          h('div', { class: 'opt-split' }, list, preview()),
          VGUI.checkbox('Show board coordinates', draft.coords, v => D('coords', v)),
          VGUI.checkbox('Highlight last move', draft.highlightLast, v => D('highlightLast', v)),
          VGUI.checkbox('Piece shadows', draft.pieceShadow, v => D('pieceShadow', v)),
          VGUI.row('Piece animation', VGUI.select([['none', 'None'], ['fast', 'Fast'], ['normal', 'Normal'], ['slow', 'Slow']], draft.animation, v => D('animation', v))));
      } },
      { id: 'pieces', label: 'Pieces', render: body => {
        const list = VGUI.listPanel(
          [{ label: '', width: '62px', render: r => `<img class="mini" src="${Pieces.pieceURI(r.k, 'w', 'Q', draft.pieceShape)}"><img class="mini" src="${Pieces.pieceURI(r.k, 'b', 'Q', draft.pieceShape)}">` }, { label: 'Finish', key: 'name' }],
          Object.entries(Pieces.SETS).map(([k, s]) => ({ k, name: s.name })),
          Object.keys(Pieces.SETS).indexOf(draft.pieces),
          r => { D('pieces', r.k); win.refresh(); }, { cls: 'short' });
        // piece style: the shapes, independent of the finish above
        const styles = h('div', { class: 'opt-styles' }, ...Object.entries(Pieces.SHAPE_NAMES).map(([k, n]) =>
          h('button', { class: 'v-btn opt-style' + (draft.pieceShape === k ? ' on' : ''), onclick: () => { VGUI.UI.click(); D('pieceShape', k); win.refresh(); } },
            h('span', { class: 'opt-style-pcs' }, ...['K', 'Q', 'B'].map(t => h('img', { src: Pieces.pieceURI(draft.pieces, 'w', t, k), alt: '' }))), h('b', {}, n))));
        body.append(VGUI.row('Piece style', styles), h('div', { class: 'opt-split' }, list, preview()));
      } },
      { id: 'gameplay', label: 'Gameplay', render: body => {
        body.append(
          VGUI.checkbox('Always promote to queen', draft.autoQueen, v => D('autoQueen', v), 'Hold ALT while promoting to pick another piece.'),
          VGUI.checkbox('Confirm resign', draft.confirmResign, v => D('confirmResign', v), 'Asks you to confirm before resigning.'),
          VGUI.checkbox('Show legal moves', draft.showLegal, v => D('showLegal', v), 'Dots show where the selected piece can go.'),
          VGUI.checkbox('White always on bottom', draft.whiteBottom, v => D('whiteBottom', v)),
          VGUI.row('Castling method', VGUI.select([['normal', 'Normal'], ['rook', 'King onto rook']], draft.castling, v => D('castling', v)), 'Normal: move the king two squares. King onto rook also lets you drop the king on its rook.'),
          VGUI.row('Bot move speed', VGUI.select([['natural', 'Natural pauses'], ['fast', 'Instant']], draft.botSpeed, v => D('botSpeed', v))),
          VGUI.checkbox('Realistic thinking time', draft.realisticTime, v => D('realisticTime', v), 'Bots take as long as a human of their rating would, and move faster in faster time controls. Overrides the move speed above.'));
      } },
      { id: 'interface', label: 'Interface', render: body => {
        body.append(
          VGUI.row('Theme', VGUI.select(Object.entries(THEMES), draft.theme, v => { D('theme', v); applyTheme(draft); }), 'Colours for the whole site. The board has its own colours on the Board tab.'),
          VGUI.row('Accent color', VGUI.select(Object.entries(ACCENTS).map(([k, a]) => [k, a.name]), draft.accent, v => { D('accent', v); applyTheme(draft); })),
          VGUI.row('Background', VGUI.select([['still', '3D board'], ['moving', '3D board, slowly moving (uses more battery)'], ['plain', 'Plain (fastest)']], draft.backdrop, v => { D('backdrop', v); applyTheme(draft); })),
          VGUI.checkbox('See-through windows', draft.glass, v => { D('glass', v); applyTheme(draft); }, 'Windows and panels let the background show through.'),
          VGUI.checkbox('Show player ratings during game', draft.showRatings, v => D('showRatings', v)),
          VGUI.checkbox('Show captured pieces', draft.showMaterial, v => D('showMaterial', v)),
          VGUI.checkbox('Show move timestamps', draft.timestamps, v => D('timestamps', v), 'How long each move took, in the move list.'),
          VGUI.checkbox('Show move classification icons', draft.classify, v => D('classify', v), 'Best / good / inaccuracy / mistake / blunder in the move list.'),
          VGUI.checkbox('Show post-game report', draft.postGame, v => D('postGame', v), 'Accuracy and a mistake count when the game ends.'));
      } },
      { id: 'audio', label: 'Audio', render: body => {
        body.append(
          VGUI.checkbox('Game sounds', draft.sound, v => D('sound', v), 'Moves, captures, checks and game end.'),
          VGUI.checkbox('Interface sounds', draft.uiSounds, v => D('uiSounds', v), 'Clicks when using menus and buttons.'),
          VGUI.row('Volume', VGUI.slider(0, 100, 1, draft.volume, v => D('volume', v))));
      } },
    ];

    const win = VGUI.frame({
      title: 'Options', width: 'min(640px, 94vw)', tabs, startTab,
      buttons: [
        { label: 'OK', primary: true, onclick: w => { Settings.setMany(Object.assign({}, draft)); w.close(); } },
        { label: 'Cancel', onclick: w => w.close() },
        { label: 'Apply', onclick: () => Settings.setMany(Object.assign({}, draft)) },
      ],
      onclose: () => { openWin = null; applyTheme(); if (onDone) onDone(); },
    });
    openWin = win;
  }

  global.Settings = Settings;
})(window);
