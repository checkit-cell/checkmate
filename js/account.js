/*
 * account.js — who is playing, and where their data lives.
 *
 * Offline (default): a local guest. Ratings, history, puzzle and lesson progress
 *   are kept in this browser's storage.
 * Online (when config.firebase is set): "Sign in with Google" through Firebase
 *   Authentication. The player's data is saved to Firestore (users/{uid}) so it
 *   follows them to any device. Admin rights come from the "role" field of that
 *   document, which only an admin (or you, in the Firebase console) can change;
 *   see firestore.rules.
 */
(function () {
  'use strict';
  const cfg = window.CHECKMATE_CONFIG || {};
  const LKEY = 'checkmate.account.v1';
  // browser data that belongs to a player and is synced to their account
  const SYNC_KEYS = { profile: 'checkmate.profile.v1', puzzles: 'checkmate.puzzles.v1', learn: 'checkmate.learn.v1', settings: 'checkmate.settings.v4' };
  const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';

  const local = (() => { try { return JSON.parse(localStorage.getItem(LKEY)) || {}; } catch (e) { return {}; } })();
  const saveLocal = () => { try { localStorage.setItem(LKEY, JSON.stringify(local)); } catch (e) { /* ignore */ } };
  const isLocalFile = location.protocol === 'file:';

  const A = {
    cloudConfigured: !!(cfg.firebase && cfg.firebase.apiKey),
    ready: false,
    user: { uid: null, name: local.name || 'Guest', photo: null, provider: 'guest', role: local.offlineAdmin ? 'admin' : 'user' },
    status: '',
    listeners: [],
  };
  const emit = () => A.listeners.forEach(fn => { try { fn(A.user); } catch (e) { console.error(e); } });
  A.onChange = fn => A.listeners.push(fn);
  A.isAdmin = () => A.user.role === 'admin';
  // signed in with Google (guests who play online get an anonymous id, which is not "signed in")
  A.signedIn = () => !!A.user.uid && A.user.provider === 'google';

  // ---------- offline admin (for testing on your own machine) ----------
  A.canUnlockOffline = () => !A.signedIn() && (isLocalFile || !!cfg.offlineAdminCode);
  A.unlockOfflineAdmin = code => {
    if (!A.canUnlockOffline()) return false;
    if (!isLocalFile && code !== cfg.offlineAdminCode) return false;
    local.offlineAdmin = true; saveLocal();
    A.user.role = 'admin'; emit();
    return true;
  };
  A.lockAdmin = () => { local.offlineAdmin = false; saveLocal(); if (!A.signedIn()) { A.user.role = 'user'; emit(); } };
  A.setName = name => { local.name = name; saveLocal(); if (!A.signedIn()) { A.user.name = name; emit(); } };

  // ---------- Firebase (only loaded when configured) ----------
  let fb = null, userDoc = null, lastPushed = '';
  const loadScript = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src)); document.head.appendChild(s); });

  let cloudDone;
  const cloudPromise = new Promise(r => { cloudDone = r; });
  A.whenCloud = () => cloudPromise;

  async function initCloud() {
    try {
      for (const f of ['firebase-app-compat.js', 'firebase-auth-compat.js', 'firebase-firestore-compat.js']) await loadScript(SDK + f);
      fb = window.firebase;
      fb.initializeApp(cfg.firebase);
      fb.auth().onAuthStateChanged(onAuth);
      A.ready = true;
      A.status = isLocalFile ? 'Google sign-in needs the site to be served over http(s); see docs/ONLINE_SETUP.md.' : '';
    } catch (e) {
      A.status = 'Online services could not load (' + e.message + '). Playing offline.';
      A.ready = false;
    }
    cloudDone();
    emit();
  }

  function snapshotLocal() {
    const data = {};
    for (const [k, key] of Object.entries(SYNC_KEYS)) { const v = localStorage.getItem(key); if (v) data[k] = v; }
    return data;
  }

  async function onAuth(u) {
    if (!u) {
      A.user = { uid: null, name: local.name || 'Guest', photo: null, provider: 'guest', role: local.offlineAdmin ? 'admin' : 'user' };
      userDoc = null;
      emit();
      return;
    }
    if (u.isAnonymous) {
      // a guest playing online: no cloud save, progress stays in this browser
      A.user = { uid: u.uid, name: local.name || 'Guest', photo: null, provider: 'anonymous', role: local.offlineAdmin ? 'admin' : 'user' };
      userDoc = null;
      emit();
      return;
    }
    userDoc = fb.firestore().collection('users').doc(u.uid);
    let doc;
    try {
      let snap = await userDoc.get();
      if (!snap.exists) {
        // first sign-in: create the account from this browser's progress
        await userDoc.set({ name: u.displayName || 'Player', photo: u.photoURL || null, role: 'user', createdAt: Date.now(), updatedAt: Date.now(), data: snapshotLocal() });
        snap = await userDoc.get();
      }
      doc = snap.data();
    } catch (e) {
      // database unavailable (offline or over the daily limit): keep playing with local progress
      console.warn('Cloud save unavailable', e);
      A.user = { uid: u.uid, name: u.displayName || 'Player', photo: u.photoURL, provider: 'google', role: 'user', email: u.email };
      A.status = 'Cloud save is unavailable right now; progress is kept in this browser.';
      emit();
      return;
    }
    A.user = { uid: u.uid, name: doc.name || u.displayName, photo: u.photoURL, provider: 'google', role: doc.role || 'user', email: u.email };
    // bring the account's progress into this browser (once per sign-in)
    const data = doc.data || {};
    const changed = Object.entries(SYNC_KEYS).some(([k, key]) => data[k] && localStorage.getItem(key) !== data[k]);
    if (changed && sessionStorage.getItem('checkmate.synced') !== u.uid) {
      for (const [k, key] of Object.entries(SYNC_KEYS)) if (data[k]) localStorage.setItem(key, data[k]);
      sessionStorage.setItem('checkmate.synced', u.uid);
      location.reload();
      return;
    }
    sessionStorage.setItem('checkmate.synced', u.uid);
    lastPushed = JSON.stringify(data);
    emit();
  }

  // save this browser's progress to the account, only when something changed and at most once a minute
  // (keeps database writes low so the free daily limit is left for online games)
  let lastPushAt = 0, pausedUntil = 0;
  A.push = async (force) => {
    if (!userDoc || Date.now() < pausedUntil) return;
    if (!force && Date.now() - lastPushAt < 60000) return;
    const data = snapshotLocal();
    const json = JSON.stringify(data);
    if (json === lastPushed) return;
    lastPushed = json;
    lastPushAt = Date.now();
    let rating = null;
    try { rating = JSON.parse(data.profile || '{}').rating || null; } catch (e) { /* ignore */ }
    try { await userDoc.set({ data, rating, updatedAt: Date.now() }, { merge: true }); }
    catch (e) {
      console.warn('Cloud save failed; will retry later', e);
      lastPushed = '';
      if (/resource-exhausted|quota/i.test(String(e && (e.code || e.message)))) pausedUntil = Date.now() + 3600000;
    }
  };
  setInterval(() => A.push(), 30000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') A.push(true); });

  A.signInWithGoogle = async () => {
    if (!A.ready) throw new Error(A.status || 'Online accounts are not set up yet.');
    const provider = new fb.auth.GoogleAuthProvider();
    await fb.auth().signInWithPopup(provider);
  };
  A.signOut = async () => { if (fb) { await A.push(true); await fb.auth().signOut(); sessionStorage.removeItem('checkmate.synced'); } };

  window.Account = A;
  if (A.cloudConfigured) initCloud(); else { A.status = 'Offline mode: online accounts are not set up yet.'; A.ready = false; cloudDone(); }
})();
