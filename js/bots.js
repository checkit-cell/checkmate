/*
 * bots.js — the bot roster: names, ratings, personalities, chat lines and
 * generated portrait avatars (original SVG busts, no external images).
 */
(function (global) {
  'use strict';

  // opts: bg, skin, hair ('short'|'long'|'bald'|'bun'|'curly'|'cap'|'none'), hairColor, beard, glasses, shirt, collar, frown,
  //       robot (+ eye), or placeholder: true for the plain grey "no picture" silhouette
  const hexRgb = h => { h = String(h).replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  // mix a colour toward white (amt > 0) or black (amt < 0)
  const shade = (hex, amt) => {
    const t = amt < 0 ? 0 : 255, a = Math.abs(amt);
    return '#' + hexRgb(hex).map(v => Math.round(v + (t - v) * a).toString(16).padStart(2, '0')).join('');
  };

  function placeholder(size) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">` +
      '<rect width="64" height="64" fill="#a7adb4"/>' +
      '<circle cx="32" cy="25" r="11.5" fill="#e9ecef"/>' +
      '<path d="M9 64 C10 49 20 41.5 32 41.5 C44 41.5 54 49 55 64 Z" fill="#e9ecef"/></svg>';
  }

  // every drawn portrait gets its own gradient ids: copies sharing an id lose their colours when the
  // copy that defined it is hidden or removed (e.g. in Game Review)
  let seq = 0;
  const uid = (p, o) => p + String(o.id || 'x').replace(/[^\w-]/g, '') + '_' + (++seq).toString(36);

  function robot(o, size) {
    const id = uid('r', o), eye = o.eye || '#3fd07a';
    return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><defs>` +
      `<radialGradient id="bg${id}" cx=".5" cy=".3" r=".85"><stop offset="0" stop-color="${shade(o.bg, 0.18)}"/><stop offset="1" stop-color="${shade(o.bg, -0.55)}"/></radialGradient>` +
      `<linearGradient id="m${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfe4e8"/><stop offset="1" stop-color="#8e979f"/></linearGradient>` +
      `<radialGradient id="g${id}"><stop offset="0" stop-color="${eye}" stop-opacity=".55"/><stop offset="1" stop-color="${eye}" stop-opacity="0"/></radialGradient></defs>` +
      `<rect width="64" height="64" fill="url(#bg${id})"/>` +
      // body and neck
      `<path d="M8 64 C9 54 16 49 24 48 H40 C48 49 55 54 56 64 Z" fill="url(#m${id})"/>` +
      '<rect x="27" y="42" width="10" height="7" fill="#6d757c"/><path d="M27 44.5 H37 M27 46.5 H37" stroke="#555c62" stroke-width=".8"/>' +
      `<rect x="24" y="53" width="16" height="8" rx="2" fill="#2a3036"/><circle cx="28.5" cy="57" r="1.4" fill="${eye}"/><rect x="31.5" y="56" width="6" height="2" rx="1" fill="#59626a"/>` +
      // antenna
      '<path d="M32 13 V7.5" stroke="#5d656c" stroke-width="2"/>' +
      `<circle cx="32" cy="6.5" r="5" fill="url(#g${id})"/><circle cx="32" cy="6.5" r="2.3" fill="${eye}"/>` +
      // head
      '<rect x="12.5" y="23" width="5" height="10" rx="2" fill="#7c858d"/><rect x="46.5" y="23" width="5" height="10" rx="2" fill="#7c858d"/>' +
      `<rect x="16" y="12.5" width="32" height="30" rx="8" fill="url(#m${id})"/>` +
      '<path d="M19 16.5 Q32 13.5 45 16.5" stroke="#fff" stroke-opacity=".55" stroke-width="1.4" fill="none" stroke-linecap="round"/>' +
      // visor and eyes
      '<rect x="19.5" y="20" width="25" height="13" rx="5" fill="#161a1e"/>' +
      `<ellipse cx="32" cy="26.5" rx="13" ry="7" fill="url(#g${id})"/>` +
      `<rect x="23" y="24.5" width="6" height="4" rx="2" fill="${eye}"/><rect x="35" y="24.5" width="6" height="4" rx="2" fill="${eye}"/>` +
      '<path d="M21.5 22 Q24 21 26.5 21" stroke="#fff" stroke-opacity=".35" stroke-width="1" fill="none" stroke-linecap="round"/>' +
      // grille mouth
      '<g fill="#3d444a"><rect x="25" y="36" width="2.4" height="3.2" rx=".8"/><rect x="28.6" y="36" width="2.4" height="3.2" rx=".8"/><rect x="32.2" y="36" width="2.4" height="3.2" rx=".8"/><rect x="35.8" y="36" width="2.4" height="3.2" rx=".8"/></g></svg>';
  }

  function avatar(o, size) {
    size = size || 64;
    if (!o || o.placeholder) return placeholder(size);
    if (o.robot) return robot(o, size);
    const id = uid('a', o);
    const skin = o.skin || '#e0b48f', hc = o.hairColor || '#3b2a1e', shirt = o.shirt || '#4a5560';
    const skinD = shade(skin, -0.16), skinDD = shade(skin, -0.3), hcL = shade(hc, 0.28), hcD = shade(hc, -0.25);
    const brow = shade(hc, -0.15), h = o.hair;
    let s = `<svg width="${size}" height="${size}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><defs>` +
      `<radialGradient id="bg${id}" cx=".5" cy=".32" r=".85"><stop offset="0" stop-color="${shade(o.bg, 0.22)}"/><stop offset=".7" stop-color="${o.bg}"/><stop offset="1" stop-color="${shade(o.bg, -0.45)}"/></radialGradient>` +
      `<linearGradient id="sh${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(shirt, 0.12)}"/><stop offset="1" stop-color="${shade(shirt, -0.3)}"/></linearGradient>` +
      `<linearGradient id="fc${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${skin}"/><stop offset=".72" stop-color="${skin}"/><stop offset="1" stop-color="${skinD}"/></linearGradient>` +
      `</defs><rect width="64" height="64" fill="url(#bg${id})"/>`;

    // hair that sits behind the head
    if (h === 'long') s += `<path d="M17.5 50 C13.5 37 14.5 12.5 32 12 C49.5 12.5 50.5 37 46.5 50 C43.5 51.5 40.5 50 40 47 H24 C23.5 50 20.5 51.5 17.5 50 Z" fill="${hcD}"/>`;
    if (h === 'bun') s += `<circle cx="32" cy="10.5" r="6" fill="${hc}"/><path d="M28 8.5 Q32 6 36 8.5" stroke="${hcL}" stroke-width="1" fill="none" stroke-linecap="round"/>`;
    if (h === 'curly') s += `<g fill="${hcD}"><circle cx="18.5" cy="33" r="4.5"/><circle cx="45.5" cy="33" r="4.5"/></g>`;

    // shoulders and shirt
    s += `<path d="M7 64 C8 53 15 48.5 25 47.5 H39 C49 48.5 56 53 57 64 Z" fill="url(#sh${id})"/>`;
    s += `<path d="M16 52.5 C19 50 22 49 25 48.5" stroke="${shade(shirt, 0.3)}" stroke-opacity=".6" stroke-width="1.2" fill="none" stroke-linecap="round"/>`;
    // neck with a shadow under the chin
    s += `<path d="M26.5 38 H37.5 V47.5 C35.5 50.5 28.5 50.5 26.5 47.5 Z" fill="${skinD}"/>`;
    s += `<path d="M26.5 41 C29 44 35 44 37.5 41 V38 H26.5 Z" fill="${skinDD}" opacity=".55"/>`;
    // neckline / collar
    if (o.collar) s += `<path d="M25 47.5 L32 55 L39 47.5 L36.5 46.5 L32 51 L27.5 46.5 Z" fill="${o.collar}"/><path d="M32 55 V64" stroke="${shade(shirt, -0.35)}" stroke-width="1"/>`;
    else s += `<path d="M26 47.5 C28 51 36 51 38 47.5" stroke="${shade(shirt, -0.35)}" stroke-width="1.3" fill="none"/>`;

    // ears
    s += `<ellipse cx="19.6" cy="31" rx="2.6" ry="3.6" fill="${skin}"/><ellipse cx="44.4" cy="31" rx="2.6" ry="3.6" fill="${skinD}"/>` +
      `<path d="M19.4 29.5 Q18.6 31 19.6 32.6" stroke="${skinDD}" stroke-width=".8" fill="none"/><path d="M44.6 29.5 Q45.4 31 44.4 32.6" stroke="${skinDD}" stroke-width=".8" fill="none"/>`;
    // head
    s += `<path d="M32 14.5 C40.8 14.5 44.8 20.5 44.8 29 C44.8 37.8 39.2 44.2 32 44.2 C24.8 44.2 19.2 37.8 19.2 29 C19.2 20.5 23.2 14.5 32 14.5 Z" fill="url(#fc${id})"/>`;
    // cheeks
    s += '<ellipse cx="24.8" cy="35.4" rx="2.6" ry="1.6" fill="#e0706a" opacity=".22"/><ellipse cx="39.2" cy="35.4" rx="2.6" ry="1.6" fill="#e0706a" opacity=".22"/>';

    // eyes: white, iris, highlight
    const eye = (x) => `<ellipse cx="${x}" cy="30.6" rx="2.5" ry="1.85" fill="#fbf8f4"/><circle cx="${x + 0.2}" cy="30.7" r="1.45" fill="#3a2a20"/><circle cx="${x + 0.2}" cy="30.7" r=".7" fill="#120c08"/><circle cx="${x + 0.75}" cy="30.1" r=".45" fill="#fff"/>` +
      `<path d="M${x - 2.6} 30.2 Q${x} 28.4 ${x + 2.6} 30.2" stroke="${skinDD}" stroke-width=".55" fill="none"/>`;
    s += eye(26.6) + eye(37.4);
    // eyebrows
    s += o.frown
      ? `<path d="M23.6 26.6 L29.4 27.8 M40.4 26.6 L34.6 27.8" stroke="${brow}" stroke-width="1.5" stroke-linecap="round"/>`
      : `<path d="M23.8 27.3 Q26.6 25.6 29.4 26.8 M34.6 26.8 Q37.4 25.6 40.2 27.3" stroke="${brow}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
    // nose
    s += `<path d="M32.4 31.5 Q31 34.6 31.4 35.3 Q32.4 35.9 33.6 35.3" stroke="${skinDD}" stroke-width=".9" fill="none" stroke-linecap="round"/>`;

    // beard (drawn before the mouth so the mouth stays visible)
    if (o.beard) {
      s += `<path d="M19.4 30 C19.4 40 25 45.6 32 45.6 C39 45.6 44.6 40 44.6 30 C43.4 35 41 37.4 38 37.2 C36 36.4 34 36.2 32 36.6 C30 36.2 28 36.4 26 37.2 C23 37.4 20.6 35 19.4 30 Z" fill="${hc}"/>` +
        `<path d="M27 36.9 Q32 35.2 37 36.9 Q32 37.9 27 36.9 Z" fill="${hcD}"/>` +
        `<ellipse cx="32" cy="39.2" rx="3.6" ry="1.5" fill="${skinD}"/>`;
    }
    // mouth
    s += o.frown
      ? `<path d="M29 39.6 Q32 38.6 35 39.6" stroke="#7a3a30" stroke-width="1.3" fill="none" stroke-linecap="round"/>`
      : `<path d="M28.6 38.6 Q32 41.6 35.4 38.6 Q32 39.6 28.6 38.6 Z" fill="#8a3b33" stroke="#7a3a30" stroke-width=".7" stroke-linejoin="round"/>`;

    // hair on top of the head
    if (h === 'short') s += `<path d="M19 30 C17.8 19 23.6 12.8 32 12.8 C40.6 12.8 46.2 19 45 30 C44.2 25.4 42.4 22.4 40.4 21 C36 23.2 28.8 23 24.2 20.2 C21.6 22.6 19.8 25.8 19 30 Z" fill="${hc}"/>` +
      `<path d="M25 17 Q31 14.6 38 16.4" stroke="${hcL}" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".8"/>`;
    if (h === 'long') s += `<path d="M18.6 33 C17.4 19.5 23.4 12.4 32 12.4 C40.6 12.4 46.6 19.5 45.4 33 C44.2 26 41.6 21.6 37.2 19.6 C33 23.6 25.6 25 21 26 C19.8 28.2 19 30.4 18.6 33 Z" fill="${hc}"/>` +
      `<path d="M24.5 16.8 Q31 13.8 38.5 16" stroke="${hcL}" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".8"/>`;
    if (h === 'bun') s += `<path d="M19.4 29 C18.8 19.2 24.4 13.6 32 13.6 C39.6 13.6 45.2 19.2 44.6 29 C43.4 22.6 39 18.8 32 18.8 C25 18.8 20.6 22.6 19.4 29 Z" fill="${hc}"/>` +
      `<path d="M25 17.4 Q32 15.2 39 17.4" stroke="${hcL}" stroke-width="1" fill="none" stroke-linecap="round" opacity=".8"/>`;
    if (h === 'curly') s += `<g fill="${hc}"><circle cx="21" cy="24" r="4.6"/><circle cx="24.2" cy="18.2" r="5"/><circle cx="30" cy="14.8" r="5.2"/><circle cx="36.4" cy="15" r="5.2"/><circle cx="41.4" cy="18.8" r="5"/><circle cx="43.6" cy="24.4" r="4.4"/><circle cx="27.4" cy="20.6" r="3.6"/><circle cx="34.8" cy="20.4" r="3.6"/></g>` +
      `<g fill="${hcL}" opacity=".55"><circle cx="29" cy="13.4" r="1.4"/><circle cx="36" cy="13.6" r="1.2"/><circle cx="23.2" cy="17" r="1.1"/></g>`;
    if (h === 'cap') s += `<path d="M19.6 30 C19 26 19.6 24 20.6 23 L23 23 C22 25 21.6 27 21.6 30 Z M44.4 30 C45 26 44.4 24 43.4 23 L41 23 C42 25 42.4 27 42.4 30 Z" fill="#5a3a24"/>` +
      `<path d="M18.8 24.5 C18.8 15 24.6 10.8 32 10.8 C39.4 10.8 45.2 15 45.2 24.5 Z" fill="${hc}"/>` +
      `<path d="M18.8 24.5 H45.2 V22.6 H18.8 Z" fill="${hcD}"/>` +
      `<path d="M32 24.5 H50.5 C51.6 24.5 51.6 27.4 49.4 27.6 C44 28 37 27.6 32 26.6 Z" fill="${hcD}"/>` +
      `<path d="M23 15.6 Q29 12.4 36 13.4" stroke="${hcL}" stroke-width="1.2" fill="none" stroke-linecap="round" opacity=".7"/>` +
      `<circle cx="32" cy="11" r="1.4" fill="${hcD}"/>`;
    if (h === 'bald') s += `<path d="M19.6 31 C19 27 19.4 24.4 20.6 22.8 M44.4 31 C45 27 44.6 24.4 43.4 22.8" stroke="${hc}" stroke-width="2.6" fill="none" stroke-linecap="round"/>` +
      '<path d="M26 17.2 Q30 15.6 34 16.2" stroke="#fff" stroke-opacity=".35" stroke-width="1.4" fill="none" stroke-linecap="round"/>';

    // glasses
    if (o.glasses) s += '<g fill="#fff" fill-opacity=".14" stroke="#1d1d1f" stroke-width="1.2"><rect x="22.3" y="27.4" width="8.8" height="6.6" rx="2.8"/><rect x="32.9" y="27.4" width="8.8" height="6.6" rx="2.8"/></g>' +
      '<path d="M31.1 30 Q32 29.2 32.9 30 M22.3 29.6 L19.8 28.8 M41.7 29.6 L44.2 28.8" stroke="#1d1d1f" stroke-width="1.1" fill="none"/>';
    return s + '</svg>';
  }

  const GENERIC = {
    capture: ['Thanks for that.', 'I\'ll take it.', 'Free material!', 'Don\'t mind if I do.'],
    captured: ['Hey, I needed that.', 'Ouch.', 'Hmm. Didn\'t see that.', 'Fine. Take it.'],
    check: ['Check.', 'Check!', 'Watch your king.'],
    youBlunder: ['Are you sure about that?', 'That looked like a mistake.', 'Interesting choice...'],
    youGreat: ['Whoa, nice move!', 'I didn\'t see that coming.', 'Strong move.'],
    takeback: ['Changing your mind?', 'Sure, take it back.', 'Second thoughts?'],
    hint: ['Asking for help?', 'Peeking at the answers, huh?'],
    drawYes: ['Fine, a draw it is.', 'Agreed. Good game.'],
    drawNo: ['No thanks, I\'m playing on.', 'A draw? Not yet.', 'Let\'s keep playing.'],
    win: ['Good game!', 'Better luck next time.', 'That was fun.'],
    lose: ['Well played.', 'You got me.', 'Nice game.'],
    draw: ['A draw. Fair enough.', 'Even match.'],
    lowTime: ['Tick tock.', 'Your clock is running low...'],
  };

  const BOTS = [
    { id: 'sam', name: 'Sam', elo: 400, group: 'Beginner', title: 'Total beginner', blurb: 'Just learned how the pieces move. Leaves things hanging.',
      look: { bg: '#4f7a3a', skin: '#f0c9a8', hair: 'cap', hairColor: '#c0392b', shirt: '#2f6fa8' },
      chat: { greet: ['Hi! I just learned the rules.', 'Go easy on me, okay?'], win: ['Wait... did I win?!'], lose: ['I\'ll get you next time!'] } },
    { id: 'ana', name: 'Ana', elo: 600, group: 'Beginner', title: 'Weekend player', blurb: 'Plays for fun. Knows a few openings by heart.',
      look: { bg: '#7a4a6b', skin: '#d9a77f', hair: 'long', hairColor: '#3b2416', shirt: '#e2a33a' },
      chat: { greet: ['Ready for a relaxed game?', 'I only know one opening. Let\'s see if it works.'] } },
    { id: 'leo', name: 'Leo', elo: 800, group: 'Beginner', title: 'Eager attacker', blurb: 'Attacks everything. Forgets to defend.',
      look: { bg: '#a0522d', skin: '#c58c64', hair: 'curly', hairColor: '#1e1410', shirt: '#2e2e2e' },
      chat: { greet: ['Charge! ...I mean, good luck.', 'I like attacking. A lot.'] } },
    { id: 'priya', name: 'Priya', elo: 1000, group: 'Intermediate', title: 'Puzzle fan', blurb: 'Careful and tidy. Likes simple, solid moves.',
      look: { bg: '#4a5f8a', skin: '#b07a55', hair: 'bun', hairColor: '#1c120c', shirt: '#7b4ea3', glasses: true },
      chat: { greet: ['I solve puzzles every morning. Let\'s play!', 'Good luck, have fun.'] } },
    { id: 'marcus', name: 'Marcus', elo: 1200, group: 'Intermediate', title: 'Club player', blurb: 'Builds strong pawn structures. Hates loose pieces.',
      look: { bg: '#6b5a2a', skin: '#8a5a3c', hair: 'short', hairColor: '#1a1a1a', shirt: '#2f7a5a', beard: true },
      chat: { greet: ['Alright, let\'s see what you\'ve got.', 'Structure first. Then we talk.'] } },
    { id: 'helena', name: 'Helena', elo: 1400, group: 'Intermediate', title: 'Chess coach', blurb: 'Calculates carefully. Spots most tactics.',
      look: { bg: '#3c6b6b', skin: '#e8c3a3', hair: 'short', hairColor: '#9a9a9a', shirt: '#33475b', glasses: true },
      chat: { greet: ['Show me what you\'ve learned.', 'Remember: check every capture.'], youBlunder: ['Careful. Look again before you move.'] } },
    { id: 'viktor', name: 'Viktor', elo: 1600, group: 'Advanced', title: 'Tournament regular', blurb: 'Patient and methodical. Punishes every slip.',
      look: { bg: '#3a3a4a', skin: '#e3bc9a', hair: 'short', hairColor: '#6b4a2a', shirt: '#1e2833', collar: '#c9c9c9', frown: true },
      chat: { greet: ['Let\'s not waste each other\'s time.', 'Good luck. You\'ll need it.'], win: ['As expected.'], lose: ['...Well played.'] } },
    { id: 'ingrid', name: 'Ingrid', elo: 1800, group: 'Advanced', title: 'Former junior champion', blurb: 'Sharp attacker who loves the initiative.',
      look: { bg: '#8a2a2a', skin: '#f2d2b8', hair: 'long', hairColor: '#e0c070', shirt: '#2a2a2a' },
      chat: { greet: ['I hope you brought your A game.', 'Let\'s make this interesting.'] } },
    { id: 'rafael', name: 'Rafael', elo: 2000, group: 'Advanced', title: 'Expert', blurb: 'Deep calculator. Rarely misses a tactic.',
      look: { bg: '#2a4a3a', skin: '#a8754f', hair: 'short', hairColor: '#111', shirt: '#5a2a6b', beard: true },
      chat: { greet: ['I\'ve been studying. Let\'s play.', 'May the best player win.'] } },
    { id: 'yuki', name: 'Yuki', elo: 2200, group: 'Master', title: 'Master', blurb: 'Precise and calm. Very hard to beat.',
      look: { bg: '#2a2f4a', skin: '#f0d0b0', hair: 'bun', hairColor: '#111', shirt: '#b03a3a', glasses: true },
      chat: { greet: ['Let\'s have a good game.', 'I\'m looking forward to this.'] } },
    { id: 'engine', name: 'Deep Pawn', elo: 2400, group: 'Master', title: 'Chess engine', blurb: 'The strongest bot here. Thinks hard on every move.',
      look: { robot: true, bg: '#3a3f46', eye: '#3fd07a' },
      chat: { greet: ['Engine ready. Good luck.', 'Calculating... let\'s begin.'], win: ['Game over. Well tried.'], lose: ['Impressive. Recalculating.'], capture: ['Material gained.'] } },
  ];
  BOTS.forEach(b => { b.look.id = b.id; });

  function custom(elo) {
    return { id: 'custom', name: 'Custom Bot', elo, group: 'Custom', title: 'Training bot', blurb: 'A bot tuned to the strength you pick.',
      look: { robot: true, bg: '#2f3a44', eye: '#4fc3ff', id: 'custom' }, chat: { greet: ['Training mode ready.'] } };
  }

  function byId(id, elo) { return BOTS.find(b => b.id === id) || custom(elo || 1200); }
  function nearest(elo) { return BOTS.reduce((a, b) => Math.abs(b.elo - elo) < Math.abs(a.elo - elo) ? b : a); }

  function line(bot, key) {
    const pool = (bot.chat && bot.chat[key]) || GENERIC[key] || [];
    return pool.length ? pool[Math.floor(Math.random() * pool.length)] : '';
  }

  global.Bots = { BOTS, avatar, byId, custom, nearest, line };
})(window);
