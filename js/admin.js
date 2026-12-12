/*
 * admin.js — the admin console: testing and debugging tools.
 * Only opens for accounts with the admin role (see account.js).
 */
(function () {
  'use strict';
  const { h } = VGUI;
  let win = null;

  const num = (value, onSet, label) => {
    const inp = h('input', { class: 'v-input adm-num', type: 'number', value });
    const btn = VGUI.button(label || 'Set', () => onSet(+inp.value));
    return h('span', { class: 'adm-inline' }, inp, btn);
  };
  const btns = (...b) => h('div', { class: 'adm-btns' }, ...b);
  const note = t => h('div', { class: 'v-desc' }, t);

  function open(startTab) {
    if (!window.Account || !Account.isAdmin()) { App.toast('Admin tools need an admin account.'); return; }
    if (win) { win.show(startTab || win.tab()); return; }
    const P = () => App.profile();
    const tabs = [
      { id: 'player', label: 'Player', render: body => {
        const p = P();
        body.append(
          VGUI.group('Rating',
            VGUI.row('Game rating', num(p.rating, v => { App.setProfile({ rating: Math.max(100, Math.min(3200, Math.round(v))) }); App.toast('Rating set to ' + App.profile().rating); win.refresh(); })),
            VGUI.row('Rated games played', num(p.games, v => { App.setProfile({ games: Math.max(0, Math.round(v)) }); win.refresh(); }), 'Under 5 games the rating is provisional and moves fast.'),
            VGUI.row('Puzzle rating', num(PuzzlesPage.admin.get().rating, v => { PuzzlesPage.admin.set({ rating: Math.max(100, Math.round(v)) }); App.toast('Puzzle rating set'); win.refresh(); })),
            btns(...[400, 800, 1200, 1600, 2000].map(r => VGUI.button(String(r), () => { App.setProfile({ rating: r }); win.refresh(); }))),
            note('Quick presets for the game rating.')),
          VGUI.group('Record',
            VGUI.row('Won / drawn / lost', h('span', { class: 'adm-inline' },
              ...['w', 'd', 'l'].map(k => { const i = h('input', { class: 'v-input adm-num', type: 'number', value: p[k] }); i.onchange = () => App.setProfile({ [k]: Math.max(0, +i.value) }); return i; }))),
            btns(
              VGUI.button('Clear game history', () => { App.setProfile({ history: [] }); App.toast('History cleared'); }),
              VGUI.button('Reset all stats', () => { App.setProfile({ games: 0, w: 0, l: 0, d: 0, best: null, history: [] }); App.toast('Stats reset'); win.refresh(); }),
              VGUI.button('Pick skill level again', () => { win.close(); App.chooseLevel(); }))));
      } },
      { id: 'game', label: 'Game', render: body => {
        const g = App.game.info();
        if (!g) { body.append(note('Start a game to use these tools. (They work on the game in progress.)')); return; }
        body.append(...[
          h('div', { class: 'adm-info' }, `vs ${g.bot} (${g.elo}) · move ${g.moves} · ${g.timed ? 'timed' : 'no timer'} · ${g.rated ? 'rated' : 'unrated'}${g.over ? ' · finished' : ''}`),
          VGUI.group('End the game now',
            btns(VGUI.button('I win', () => App.game.forceResult('win')), VGUI.button('I lose', () => App.game.forceResult('loss')), VGUI.button('Draw', () => App.game.forceResult('draw'))),
            note('Ends the game with that result and applies the rating change, so you can test the game-over screen and rating updates.')),
          VGUI.group('Opponent',
            VGUI.row('Bot rating', num(g.elo, v => { App.game.setBotElo(Math.max(400, Math.min(2400, Math.round(v)))); win.refresh(); })),
            VGUI.checkbox('Bot moves instantly', Settings.get('botSpeed') === 'fast', v => Settings.set('botSpeed', v ? 'fast' : 'natural')),
            VGUI.checkbox('Show engine line', g.engine, v => App.game.setAssist('engine', v)),
            VGUI.checkbox('Show evaluation bar', g.evalBar, v => App.game.setAssist('evalBar', v))),
          g.timed ? VGUI.group('Clocks (seconds)',
            VGUI.row('My clock', num(Math.round(g.clock[g.player] / 1000), v => App.game.setClock(g.player, v * 1000))),
            VGUI.row('Bot clock', num(Math.round(g.clock[g.player ^ 1] / 1000), v => App.game.setClock(g.player ^ 1, v * 1000))),
            note('Set a clock to a few seconds to test losing on time.')) : null,
          VGUI.group('Position',
            h('div', { class: 'adm-fen' }, g.fen),
            btns(VGUI.button('Copy FEN', () => { navigator.clipboard && navigator.clipboard.writeText(g.fen); App.toast('FEN copied'); }))),
        ].filter(Boolean));
      } },
      { id: 'content', label: 'Puzzles & Learn', render: body => {
        const st = PuzzlesPage.admin.get();
        const idIn = h('input', { class: 'v-input adm-num', placeholder: 'e.g. t7 or p120', style: { width: '140px' } });
        body.append(
          VGUI.group('Puzzles',
            h('div', { class: 'adm-info' }, `${PuzzlesPage.all.length} puzzles · solved ${st.solved} · failed ${st.failed} · streak ${st.streak}`),
            VGUI.row('Open puzzle by id', h('span', { class: 'adm-inline' }, idIn, VGUI.button('Open', () => {
              const p = PuzzlesPage.all.find(x => x.id === idIn.value.trim());
              if (p) { win.close(); App.openPuzzle(p); } else App.toast('No puzzle with that id');
            }))),
            btns(VGUI.button('Reset puzzle progress', () => { PuzzlesPage.admin.reset(); App.toast('Puzzle progress reset'); win.refresh(); }))),
          VGUI.group('Learn',
            btns(VGUI.button('Mark all lessons complete', () => { LearnPage.admin.completeAll(); App.toast('All lessons marked complete'); }),
              VGUI.button('Reset lesson progress', () => { LearnPage.admin.reset(); App.toast('Lesson progress reset'); }))));
      } },
      { id: 'data', label: 'Data', render: body => {
        const keys = Object.keys(localStorage).filter(k => k.startsWith('checkmate.'));
        const size = keys.reduce((n, k) => n + (localStorage.getItem(k) || '').length, 0);
        const file = h('input', { type: 'file', accept: '.json', style: { display: 'none' } });
        file.onchange = () => {
          const f = file.files[0];
          if (!f) return;
          f.text().then(t => {
            try {
              const data = JSON.parse(t);
              Object.entries(data).forEach(([k, v]) => { if (k.startsWith('checkmate.')) localStorage.setItem(k, v); });
              location.reload();
            } catch (e) { App.toast('That file is not a Checkmate backup.'); }
          });
        };
        let armed = false;
        const wipe = VGUI.button('Delete ALL local data', () => {
          if (!armed) { armed = true; wipe.textContent = 'Click again to confirm'; wipe.classList.add('confirm'); return; }
          keys.forEach(k => localStorage.removeItem(k));
          location.reload();
        });
        body.append(
          VGUI.group('Backup', h('div', { class: 'adm-info' }, `${keys.length} saved items · ${(size / 1024).toFixed(1)} KB`),
            btns(VGUI.button('Export backup', () => {
              const data = {};
              keys.forEach(k => { data[k] = localStorage.getItem(k); });
              const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' })), download: 'checkmate-backup.json' });
              document.body.append(a); a.click(); a.remove();
            }), VGUI.button('Import backup', () => file.click())), file),
          VGUI.group('Danger zone', note('Deletes ratings, history, puzzle and lesson progress and settings in this browser.'), btns(wipe)));
      } },
      { id: 'errors', label: 'Error log', render: body => {
        const log = window.__errorLog || [];
        const list = h('div', { class: 'adm-log v-inset' });
        if (!log.length) list.append(h('div', { class: 'empty' }, 'No errors recorded since the page loaded.'));
        log.slice().reverse().forEach(e => list.append(h('div', { class: 'adm-err' }, h('span', { class: 'elo' }, new Date(e.t).toLocaleTimeString()), ' ', e.msg, e.where ? h('span', { class: 'elo' }, '  @ ' + e.where) : null)));
        body.append(list, btns(
          VGUI.button('Copy log', () => { navigator.clipboard && navigator.clipboard.writeText(log.map(e => new Date(e.t).toISOString() + ' ' + e.msg + ' ' + e.where).join('\n')); App.toast('Log copied'); }),
          VGUI.button('Clear', () => { log.length = 0; win.refresh(); }),
          VGUI.button('Refresh', () => win.refresh())));
      } },
      { id: 'info', label: 'Info', render: body => {
        const cfg = window.CHECKMATE_CONFIG || {};
        const rows = [
          ['Version', cfg.version || '?'],
          ['Account', Account.signedIn() ? `${Account.user.name} (${Account.user.email || 'Google'})` : 'Offline guest'],
          ['Role', Account.user.role],
          ['Online accounts', Account.cloudConfigured ? (Account.ready ? 'Connected to Firebase' : 'Configured, not loaded') : 'Not set up'],
          ['Opening lines', Openings.LINES.length],
          ['Puzzles', PuzzlesPage.all.length],
          ['Lessons', LESSONS.reduce((n, c) => n + c.lessons.length, 0)],
          ['Browser', navigator.userAgent.replace(/\) .*/, ')')],
        ];
        body.append(...rows.map(([a, b]) => VGUI.row(a, h('span', {}, String(b)))));
        if (!Account.signedIn()) body.append(btns(VGUI.button('Leave admin mode', () => { Account.lockAdmin(); win.close(); App.toast('Admin mode off'); })));
      } },
    ];
    win = VGUI.frame({
      title: 'Admin console', width: 'min(620px, 96vw)', tabs, startTab,
      buttons: [{ label: 'Close', primary: true, onclick: w => w.close() }],
      onclose: () => { win = null; },
    });
  }

  window.AdminConsole = { open };
})();
