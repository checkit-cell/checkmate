/*
 * speech.js — reading squares and moves aloud, and understanding spoken moves.
 * Uses the browser's built-in speech (no network calls of our own). Listening needs a browser with
 * speech recognition (Chrome, Edge, Safari); everywhere else the buttons simply don't appear.
 */
(function (global) {
  'use strict';
  const synth = global.speechSynthesis || null;
  const Rec = global.SpeechRecognition || global.webkitSpeechRecognition || null;
  const PIECE_WORD = { K: 'king', Q: 'queen', R: 'rook', B: 'bishop', N: 'knight', P: 'pawn' };

  let voice = null;
  const pickVoice = () => {
    if (!synth) return;
    const vs = synth.getVoices();
    voice = vs.find(v => /^en(-|_)(US|GB)/i.test(v.lang) && /natural|google|samantha|daniel|aria|jenny/i.test(v.name))
      || vs.find(v => /^en/i.test(v.lang)) || null;
  };
  if (synth) { pickVoice(); if ('onvoiceschanged' in synth) synth.onvoiceschanged = pickVoice; }

  // "e4" -> "E 4": a capital letter and a space make every voice say the letter name ("ee four")
  const squareWords = sq => `${sq[0].toUpperCase()} ${sq[1]}`;

  // SAN -> how a person says it: "Nbxd7+" -> "knight from B takes D 7, check"
  function sanWords(san) {
    if (!san) return '';
    let s = san.replace(/[!?]+/g, '');
    const check = /#$/.test(s) ? ', checkmate' : /\+$/.test(s) ? ', check' : '';
    s = s.replace(/[+#]$/, '');
    if (/^O-O-O/.test(s)) return 'castles queenside' + check;
    if (/^O-O/.test(s)) return 'castles kingside' + check;
    const m = s.match(/^([KQRBN])?([a-h])?([1-8])?(x)?([a-h][1-8])(=([QRBN]))?$/);
    if (!m) return s;
    const [, pc, df, dr, x, to, , promo] = m;
    let out = pc ? PIECE_WORD[pc] : (x ? `${df.toUpperCase()} pawn` : 'pawn');
    if (pc && (df || dr)) out += ' from ' + [df ? df.toUpperCase() : '', dr || ''].join(' ').trim();
    out += x ? ' takes ' : ' to ';
    out += squareWords(to);
    if (promo) out += ', promotes to ' + PIECE_WORD[promo];
    return out + check;
  }

  function say(text, opts) {
    if (!synth || !text) return;
    try {
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      if (voice) u.voice = voice;
      u.lang = (voice && voice.lang) || 'en-US';
      u.rate = (opts && opts.rate) || 0.95;
      synth.speak(u);
    } catch (e) { /* speech unavailable */ }
  }

  // ---- understanding what someone said -----------------------------------------------------------
  const NUM = { one: '1', won: '1', two: '2', to: null, too: '2', three: '3', tree: '3', free: '3', four: '4', for: '4', fore: '4', five: '5', six: '6', sicks: '6', seven: '7', eight: '8', ate: '8' };
  const LETTER = { a: 'a', ay: 'a', eh: 'a', b: 'b', be: 'b', bee: 'b', c: 'c', see: 'c', sea: 'c', d: 'd', dee: 'd', e: 'e', ee: 'e', f: 'f', ef: 'f', eff: 'f', g: 'g', gee: 'g', jee: 'g', h: 'h', aitch: 'h', age: 'h' };
  const PIECES = { king: 'K', queen: 'Q', rook: 'R', castle: 'R', bishop: 'B', knight: 'N', night: 'N', nite: 'N', horse: 'N', pawn: 'P', porn: 'P', ponds: 'P', pond: 'P' };

  // Returns { piece: 'N'|..|'P'|null, to: 'f3'|null, castle: 'K'|'Q'|null, capture: bool } or null.
  function parseMove(text) {
    if (!text) return null;
    let t = ' ' + String(text).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ') + ' ';
    if (/castle[sd]? (king|short)|short castle|king ?side castle|o o(?! o)/.test(t) || /castles? kingside/.test(t)) return { castle: 'K', piece: 'K', to: null };
    if (/castle[sd]? (queen|long)|long castle|queen ?side castle|o o o/.test(t) || /castles? queenside/.test(t)) return { castle: 'Q', piece: 'K', to: null };
    let piece = null;
    for (const [w, p] of Object.entries(PIECES)) if (new RegExp(` ${w}s? `).test(t)) { piece = p; break; }
    const capture = / (takes|take|captures|capture|x) /.test(t);
    // squares spoken as one token: "e4", "f3"
    const tokens = t.trim().split(' ');
    const squares = [];
    for (let i = 0; i < tokens.length; i++) {
      const w = tokens[i];
      let m = w.match(/^([a-h])([1-8])$/);
      if (m) { squares.push(m[1] + m[2]); continue; }
      // letter word followed by number word: "e four", "bee three"
      const L = LETTER[w];
      const nxt = tokens[i + 1];
      const N = nxt != null ? (/^[1-8]$/.test(nxt) ? nxt : NUM[nxt]) : null;
      if (L && N) { squares.push(L + N); i++; continue; }
      // "f2"-like but merged oddly ("ef3")
      m = w.match(/^(ef|ee|bee|see|dee|gee|aitch)([1-8])$/);
      if (m) squares.push(LETTER[m[1]] + m[2]);
    }
    const to = squares.length ? squares[squares.length - 1] : null;
    if (!to && !piece) return null;
    return { piece, to, capture, castle: null };
  }

  // Pick the legal move a spoken/typed answer refers to. legal: [{ san, piece, to }]. Returns the item,
  // 'ambiguous', or null.
  function matchMove(parsed, legal) {
    if (!parsed) return null;
    if (parsed.castle) return legal.find(l => /^O-O(-O)?/.test(l.san) && (parsed.castle === 'Q') === /^O-O-O/.test(l.san)) || null;
    let c = legal.filter(l => (!parsed.to || l.to === parsed.to) && (!parsed.piece || l.piece === parsed.piece));
    if (!parsed.to) return null;
    if (c.length > 1 && !parsed.piece) c = c.filter(l => l.piece === 'P').length === 1 ? c.filter(l => l.piece === 'P') : c;
    if (c.length === 1) return c[0];
    return c.length ? 'ambiguous' : null;
  }

  // Listen once. onText(text) gets the best guess; returns a stop() function.
  function listen(onText, onEnd) {
    if (!Rec) { if (onEnd) onEnd('unsupported'); return () => {}; }
    const r = new Rec();
    r.lang = 'en-US'; r.interimResults = false; r.maxAlternatives = 4;
    let done = false;
    r.onresult = e => {
      const alts = [...e.results[0]].map(a => a.transcript);
      done = true; onText(alts);
    };
    r.onerror = e => { if (onEnd) onEnd(e.error || 'error'); };
    r.onend = () => { if (!done && onEnd) onEnd('nothing'); };
    try { r.start(); } catch (e) { if (onEnd) onEnd('error'); }
    return () => { try { r.abort(); } catch (e) { /* ignore */ } };
  }

  global.Speech = {
    get canSpeak() { return !!synth; },
    get canListen() { return !!Rec; },
    say, sanWords, squareWords, parseMove, matchMove, listen, PIECE_WORD,
    stop() { try { if (synth) synth.cancel(); } catch (e) { /* ignore */ } },
  };
})(window);
