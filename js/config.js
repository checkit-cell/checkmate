/*
 * config.js — site settings you fill in when you put Checkmate online.
 *
 * ONLINE PLAY and Google sign-in use Firebase (free). Until `firebase` is filled in,
 * "Play online" is switched off and everything else runs in the browser as usual.
 * See docs/ONLINE_SETUP.md for the step-by-step setup.
 */
window.CHECKMATE_CONFIG = {
  // Paste the config object from Firebase console > Project settings > Your apps > Web app.
  // Leave as null to stay offline.
  // These values only identify the project and are safe to publish; firestore.rules protects the data.
  firebase: {
    apiKey: 'AIzaSyBJ9UPtgn3O9NxsTQh5KTQLUJny9i2OV9Q',
    authDomain: 'checkmate-d014b.firebaseapp.com',
    projectId: 'checkmate-d014b',
    storageBucket: 'checkmate-d014b.firebasestorage.app',
    messagingSenderId: '901109105285',
    appId: '1:901109105285:web:beba8424e17e16081b9fec',
  },

  // Admin tools in OFFLINE mode. On your own computer (opening index.html directly)
  // you can always unlock them. On a hosted site, offline admin is only possible with
  // this code; leave it null there so visitors can't unlock it.
  // (Once Firebase is set up, admins are decided by the "role" field on the server instead.)
  offlineAdminCode: null,

  version: '1.0',
};

// Collect errors for the admin console's error log (loaded first so nothing is missed).
window.__errorLog = [];
window.addEventListener('error', e => {
  window.__errorLog.push({ t: Date.now(), msg: e.message, where: (e.filename || '').split('/').pop() + ':' + e.lineno });
});
window.addEventListener('unhandledrejection', e => {
  window.__errorLog.push({ t: Date.now(), msg: 'Promise: ' + (e.reason && e.reason.message || e.reason), where: '' });
});
