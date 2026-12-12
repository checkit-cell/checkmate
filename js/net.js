/*
 * net.js — online play (quick match against a stranger, or a private game with a friend).
 *
 * Only online games use the network. Everything else on the site runs in the browser, so even
 * if the free Firebase limits are used up for the day, only online games pause until the reset.
 *
 * Storage backends (same interface):
 *   Firebase Firestore — used when CHECKMATE_CONFIG.firebase is filled in (see docs/ONLINE_SETUP.md)
 *   Local test backend — two tabs of the same browser play each other; open the site with #localnet
 *
 * Game document (games/{CODE}):
 *   { code, status: waiting|active|over, tc, base, inc, white: {uid,name,rating}|null, black: ...,
 *     moves: [uci...], clock: [whiteMs, blackMs], drawOffer: null|0|1, result: null|{winner,reason},
 *     rematch: null|{by, gameId}, createdAt, updatedAt }
 * Seek document (seeks/{id}) for quick match: { uid, name, rating, tc, updatedAt, gameId }
 * Cost per game: about one database write per move, so roughly 85 writes for a typical game.
 */
(function (global) {
  'use strict';
  const cfg = global.CHECKMATE_CONFIG || {};
  const LOCAL = /localnet/.test(location.hash) || cfg.localNet === true;
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I
  const SEEK_FRESH = 40000;   // a quick-match seek is valid while refreshed within this time
  const SEEK_REFRESH = 15000; // how often a waiting player refreshes their seek
  const ABORT = 'abort';

  const newCode = () => Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
  const clone = o => JSON.parse(JSON.stringify(o));

  // ------------------------------------------------------------------ local test backend
  function LocalBackend() {
    const KEY = 'checkmate.localnet.v1';
    const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
    const write = db => localStorage.setItem(KEY, JSON.stringify(db));
    const subs = new Map(); // path -> Set(cb)
    const notify = path => { const db = read(); (subs.get(path) || []).forEach(cb => setTimeout(() => cb(db[path] ? clone(db[path]) : null), 30)); };
    window.addEventListener('storage', e => { if (e.key !== KEY) return; for (const p of subs.keys()) notify(p); });
    let uid = sessionStorage.getItem('checkmate.localnet.uid');
    if (!uid) { uid = 'u' + Math.random().toString(36).slice(2, 10); sessionStorage.setItem('checkmate.localnet.uid', uid); }
    return {
      kind: 'local',
      async uid() { return uid; },
      async get(path) { const v = read()[path]; return v ? clone(v) : null; },
      async create(path, data) { const db = read(); if (db[path]) throw new Error('exists'); db[path] = data; write(db); notify(path); },
      async tx(path, fn) {
        const db = read();
        const next = fn(db[path] ? clone(db[path]) : null);
        if (!next) throw new Error(ABORT);
        db[path] = next; write(db); notify(path);
        return next;
      },
      async del(path) { const db = read(); delete db[path]; write(db); notify(path); },
      listen(path, cb) {
        if (!subs.has(path)) subs.set(path, new Set());
        subs.get(path).add(cb);
        setTimeout(() => { const v = read()[path]; cb(v ? clone(v) : null); }, 0);
        return () => subs.get(path).delete(cb);
      },
      async seeks(tc) {
        const db = read();
        return Object.keys(db).filter(k => k.startsWith('seeks/')).map(k => Object.assign({ id: k.slice(6) }, db[k])).filter(s => s.tc === tc);
      },
      async mySeeks(uid) {
        const db = read();
        return Object.keys(db).filter(k => k.startsWith('seeks/')).map(k => Object.assign({ id: k.slice(6) }, db[k])).filter(s => s.uid === uid);
      },
    };
  }

  // ------------------------------------------------------------------ Firebase backend
  function FirebaseBackend() {
    const fb = global.firebase;
    const db = fb.firestore();
    const ref = path => db.doc(path);
    return {
      kind: 'firebase',
      async uid() {
        const auth = fb.auth();
        if (auth.currentUser) return auth.currentUser.uid;
        // play as a guest: no pop-up needed (enable "Anonymous" sign-in in the Firebase console)
        const cred = await auth.signInAnonymously();
        return cred.user.uid;
      },
      async get(path) { const s = await ref(path).get(); return s.exists ? s.data() : null; },
      async create(path, data) {
        await db.runTransaction(async t => {
          const s = await t.get(ref(path));
          if (s.exists) throw new Error('exists');
          t.set(ref(path), data);
        });
      },
      async tx(path, fn) {
        let out = null;
        await db.runTransaction(async t => {
          const s = await t.get(ref(path));
          const next = fn(s.exists ? s.data() : null);
          if (!next) throw new Error(ABORT);
          t.set(ref(path), next);
          out = next;
        });
        return out;
      },
      async del(path) { await ref(path).delete(); },
      listen(path, cb) {
        return ref(path).onSnapshot(s => cb(s.exists ? s.data() : null), err => cb(null, err));
      },
      async seeks(tc) {
        // only recently refreshed seeks; a single-field filter needs no custom index
        const q = await db.collection('seeks').where('updatedAt', '>', Date.now() - SEEK_FRESH).limit(50).get();
        return q.docs.map(d => Object.assign({ id: d.id }, d.data())).filter(s => s.tc === tc);
      },
      async mySeeks(uid) {
        const q = await db.collection('seeks').where('uid', '==', uid).limit(20).get();
        return q.docs.map(d => Object.assign({ id: d.id }, d.data()));
      },
    };
  }

  // ------------------------------------------------------------------ public API
  let backend = null, backendErr = '';
  async function ready() {
    if (backend) return backend;
    if (LOCAL) { backend = LocalBackend(); return backend; }
    if (!(cfg.firebase && cfg.firebase.apiKey)) throw new Error('Online play is not set up yet. Add your Firebase settings to js/config.js (see docs/ONLINE_SETUP.md).');
    if (global.Account && Account.whenCloud) await Account.whenCloud();
    if (!global.firebase || !global.firebase.firestore) throw new Error(backendErr || 'Could not reach the online service. Check your internet connection.');
    backend = FirebaseBackend();
    return backend;
  }

  const friendly = e => {
    const m = String(e && (e.code || e.message) || e);
    if (/resource-exhausted|quota/i.test(m)) return 'Online play has reached today\'s free limit. It will be back after the daily reset. Everything else still works.';
    if (/permission/i.test(m)) return 'The online service refused the request (check firestore.rules and that Anonymous sign-in is enabled).';
    if (/admin-restricted|operation-not-allowed/i.test(m)) return 'Guest sign-in is turned off. In the Firebase console, enable Authentication > Sign-in method > Anonymous.';
    if (/unavailable|network|offline/i.test(m)) return 'Could not reach the online service. Check your internet connection.';
    return m;
  };

  async function me() {
    const b = await ready();
    const uid = await b.uid();
    const prof = (() => { try { return JSON.parse(localStorage.getItem('checkmate.profile.v1')) || {}; } catch (e) { return {}; } })();
    const name = (global.Account && Account.user && Account.user.name) || 'Guest';
    return { uid, name: String(name).slice(0, 24), rating: prof.rating || 400 };
  }

  function tcInfo(tc) {
    const [m, i] = String(tc).split('+').map(Number);
    return { base: m * 60000, inc: (i || 0) * 1000 };
  }

  function newGameDoc(code, tc, white, black, status) {
    const t = tcInfo(tc);
    return { code, status, tc, base: t.base, inc: t.inc, white, black, moves: [], clock: [t.base, t.base], drawOffer: null, result: null, rematch: null, createdAt: Date.now(), updatedAt: Date.now() };
  }

  const colorOf = (g, uid) => (g.white && g.white.uid === uid ? 0 : g.black && g.black.uid === uid ? 1 : -1);

  // create a private game and wait for a friend. color: 'w' | 'b' | 'r'
  async function createFriendGame(tc, color) {
    try {
      const b = await ready();
      const p = await me();
      const side = color === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : color;
      for (let tries = 0; tries < 5; tries++) {
        const code = newCode();
        const doc = newGameDoc(code, tc, side === 'w' ? p : null, side === 'b' ? p : null, 'waiting');
        try { await b.create('games/' + code, doc); return { code, color: side === 'w' ? 0 : 1 }; } catch (e) { if (!/exists/.test(e.message)) throw e; }
      }
      throw new Error('Could not create a game code, please try again.');
    } catch (e) { throw new Error(friendly(e)); }
  }

  async function joinByCode(code) {
    code = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    try {
      const b = await ready();
      const p = await me();
      let color = -1;
      const g = await b.tx('games/' + code, g0 => {
        if (!g0) throw new Error('No game with that code.');
        const c = colorOf(g0, p.uid);
        if (c >= 0) { color = c; return g0; } // already in it (rejoining)
        if (g0.status !== 'waiting') throw new Error('That game has already started.');
        if (!g0.white) { g0.white = p; color = 0; } else { g0.black = p; color = 1; }
        g0.status = 'active'; g0.updatedAt = Date.now();
        return g0;
      });
      return { code, color, game: g };
    } catch (e) { throw new Error(friendly(e)); }
  }

  // quick match: join someone waiting with the same time control, or wait for someone.
  // onStatus(text), resolves with { code, color } when a game is found. Returns { promise, cancel }.
  function quickMatch(tc, onStatus) {
    let cancelled = false, unsub = null, timer = null, mySeek = null;
    const cleanup = async () => {
      if (unsub) unsub(); if (timer) clearInterval(timer);
      if (mySeek) { try { const b = await ready(); await b.del('seeks/' + mySeek); } catch (e) { /* ignore */ } }
      mySeek = null;
    };
    const promise = (async () => {
      const b = await ready();
      const p = await me();
      onStatus && onStatus('Looking for an opponent...');
      // Tidy up my earlier searches first. If one of them was already matched (for example the tab was
      // closed or the phone locked while waiting), go straight to that game instead of searching again.
      try {
        for (const old of await b.mySeeks(p.uid)) {
          if (old.gameId) {
            const g = await b.get('games/' + old.gameId);
            await b.del('seeks/' + old.id).catch(() => {});
            if (g && g.status === 'active' && !g.result && Date.now() - g.createdAt < 120000 && colorOf(g, p.uid) >= 0) return { code: g.code, color: colorOf(g, p.uid) };
          } else await b.del('seeks/' + old.id).catch(() => {});
        }
      } catch (e) { /* tidying is best effort */ }
      if (cancelled) return null;
      const list = (await b.seeks(tc)).filter(s => s.uid !== p.uid && !s.gameId && Date.now() - s.updatedAt < SEEK_FRESH)
        .sort((a, c) => Math.abs(a.rating - p.rating) - Math.abs(c.rating - p.rating));
      for (const s of list) {
        if (cancelled) return null;
        const code = newCode();
        try {
          await b.tx('seeks/' + s.id, s0 => (s0 && !s0.gameId && Date.now() - s0.updatedAt < SEEK_FRESH ? Object.assign(s0, { gameId: code }) : null));
        } catch (e) { continue; } // someone else took it
        const meWhite = Math.random() < 0.5;
        const other = { uid: s.uid, name: s.name, rating: s.rating };
        await b.create('games/' + code, newGameDoc(code, tc, meWhite ? p : other, meWhite ? other : p, 'active'));
        return { code, color: meWhite ? 0 : 1 };
      }
      // nobody waiting: post a seek and wait for someone to take it
      if (cancelled) return null;
      mySeek = p.uid + '-' + Date.now().toString(36);
      await b.create('seeks/' + mySeek, { uid: p.uid, name: p.name, rating: p.rating, tc, updatedAt: Date.now(), gameId: null });
      onStatus && onStatus('Waiting for an opponent...');
      const refresh = () => { if (mySeek) b.tx('seeks/' + mySeek, s0 => (s0 && !s0.gameId ? Object.assign(s0, { updatedAt: Date.now() }) : null)).catch(() => {}); };
      timer = setInterval(refresh, SEEK_REFRESH);
      const code = await new Promise((resolve, reject) => {
        unsub = b.listen('seeks/' + mySeek, (s, err) => {
          if (err) { reject(err); return; }
          if (cancelled) { resolve(null); return; }
          if (s && s.gameId) resolve(s.gameId);
        });
      });
      if (!code || cancelled) { await cleanup(); return null; }
      await cleanup();
      // the other player creates the game; wait for it to appear
      for (let i = 0; i < 40; i++) {
        const g = await b.get('games/' + code);
        if (g) return { code, color: colorOf(g, p.uid) };
        await new Promise(r => setTimeout(r, 250));
      }
      throw new Error('The opponent left before the game started.');
    })().catch(async e => { await cleanup(); if (cancelled) return null; throw new Error(friendly(e)); });
    return { promise, cancel: async () => { cancelled = true; await cleanup(); } };
  }

  function watch(code, cb) {
    let unsub = () => {};
    ready().then(b => { unsub = b.listen('games/' + code, (g, err) => cb(g, err ? friendly(err) : null)); }).catch(e => cb(null, friendly(e)));
    return () => unsub();
  }

  // apply a change to a game inside a transaction; fn returns the new doc or null to give up
  async function change(code, fn) {
    try { const b = await ready(); return await b.tx('games/' + code, g => (g ? fn(g) : null)); }
    catch (e) { if (e.message === ABORT) return null; throw new Error(friendly(e)); }
  }

  // send my move. ply = number of moves before it; result is set when the move ends the game
  const sendMove = (code, ply, uci, clock, result) => change(code, g => {
    if (g.status !== 'active' || g.result || g.moves.length !== ply) return null;
    g.moves = g.moves.concat([uci]);
    g.clock = clock;
    g.drawOffer = null;
    g.updatedAt = Date.now();
    if (result) { g.result = result; g.status = 'over'; }
    return g;
  });
  const finish = (code, result, onlyIfPly) => change(code, g => {
    if (g.result || (onlyIfPly != null && g.moves.length !== onlyIfPly)) return null;
    g.result = result; g.status = 'over'; g.updatedAt = Date.now();
    return g;
  });
  const offerDraw = (code, color) => change(code, g => (g.result || g.drawOffer === color ? null : Object.assign(g, { drawOffer: color, updatedAt: Date.now() })));
  const answerDraw = (code, accept) => change(code, g => {
    if (g.result || g.drawOffer == null) return null;
    if (accept) { g.result = { winner: -1, reason: 'agreement' }; g.status = 'over'; }
    g.drawOffer = null; g.updatedAt = Date.now();
    return g;
  });
  const askRematch = (code, color) => change(code, g => (g.rematch ? null : Object.assign(g, { rematch: { by: color, gameId: null }, updatedAt: Date.now() })));
  // accept a rematch: create the next game with colours swapped and point the old game at it
  async function acceptRematch(code) {
    const b = await ready();
    const old = await b.get('games/' + code);
    if (!old || !old.rematch || old.rematch.gameId) return null;
    const next = newCode();
    await b.create('games/' + next, newGameDoc(next, old.tc, old.black, old.white, 'active'));
    await change(code, g => (g.rematch && !g.rematch.gameId ? Object.assign(g, { rematch: Object.assign(g.rematch, { gameId: next }) }) : null));
    return next;
  }
  const declineRematch = code => change(code, g => (g.rematch && !g.rematch.gameId ? Object.assign(g, { rematch: Object.assign(g.rematch, { declined: true }) }) : null));

  global.Net = {
    get mode() { return LOCAL ? 'local' : (cfg.firebase && cfg.firebase.apiKey ? 'firebase' : null); },
    available: () => LOCAL || !!(cfg.firebase && cfg.firebase.apiKey),
    ready, me, createFriendGame, joinByCode, quickMatch, watch, sendMove, finish, offerDraw, answerDraw,
    askRematch, acceptRematch, declineRematch, colorOf, friendly, tcInfo,
  };
})(window);
