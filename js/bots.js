/*
 * bots.js — the bot roster: names, ratings, personalities, chat lines and
 * generated portrait avatars (original SVG busts, no external images).
 */
(function (global) {
  'use strict';

  // opts: bg, skin, hair ('short'|'long'|'bald'|'bun'|'curly'|'cap'|'none'), hairColor, beard, glasses, shirt, collar, robot
  function avatar(o, size) {
    size = size || 64;
    const skin = o.skin || '#e0b48f', hc = o.hairColor || '#3b2a1e', shirt = o.shirt || '#4a5560';
    let s = `<svg width="${size}" height="${size}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">` +
      `<defs><linearGradient id="bg${o.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${o.bg}"/><stop offset="1" stop-color="#151515"/></linearGradient></defs>` +
      `<rect width="64" height="64" fill="url(#bg${o.id})"/>`;
    if (o.robot) {
      return s + '<rect x="15" y="13" width="34" height="30" rx="6" fill="#b9c0c7" stroke="#2a2f33" stroke-width="2"/>' +
        '<rect x="20" y="20" width="24" height="12" rx="3" fill="#1d2226"/>' +
        `<circle cx="27" cy="26" r="2.6" fill="${o.eye}"/><circle cx="37" cy="26" r="2.6" fill="${o.eye}"/>` +
        '<path d="M32 13 V7" stroke="#2a2f33" stroke-width="2"/><circle cx="32" cy="6" r="2.5" fill="' + o.eye + '"/>' +
        '<path d="M26 37 H38" stroke="#2a2f33" stroke-width="2" stroke-linecap="round"/>' +
        '<rect x="11" y="48" width="42" height="16" rx="5" fill="#8f98a0" stroke="#2a2f33" stroke-width="2"/>' +
        '<path d="M27 54 l5 -3 l5 3 v4 h-10 z" fill="#2a2f33"/></svg>';
    }
    s += `<path d="M8 64 C9 51 19 46 32 46 C45 46 55 51 56 64 Z" fill="${shirt}"/>`;
    if (o.collar) s += `<path d="M26 47 L32 55 L38 47" fill="none" stroke="${o.collar}" stroke-width="3"/>`;
    s += `<rect x="27" y="38" width="10" height="10" fill="${skin}"/><ellipse cx="32" cy="29" rx="12" ry="14" fill="${skin}"/>`;
    const h = o.hair;
    if (h === 'short') s += `<path d="M20 27 C19 15 26 12 32 12 C40 12 45 16 44 27 C42 20 37 18 32 18 C26 18 22 21 20 27 Z" fill="${hc}"/>`;
    if (h === 'long') s += `<path d="M19 40 C16 22 22 12 32 12 C42 12 48 22 45 40 L42 40 C43 26 39 20 32 20 C25 20 21 26 22 40 Z" fill="${hc}"/><path d="M21 25 C24 17 40 15 43 25 C38 20 26 20 21 25 Z" fill="${hc}"/>`;
    if (h === 'bun') s += `<circle cx="32" cy="11" r="5" fill="${hc}"/><path d="M20 27 C19 16 26 13 32 13 C38 13 45 16 44 27 C41 20 37 18 32 18 C27 18 23 20 20 27 Z" fill="${hc}"/>`;
    if (h === 'curly') s += `<g fill="${hc}"><circle cx="22" cy="21" r="5"/><circle cx="28" cy="15" r="5.5"/><circle cx="36" cy="15" r="5.5"/><circle cx="42" cy="21" r="5"/><circle cx="20" cy="28" r="3.5"/><circle cx="44" cy="28" r="3.5"/></g>`;
    if (h === 'cap') s += `<path d="M19 24 C19 14 26 11 32 11 C38 11 45 14 45 24 Z" fill="${hc}"/><path d="M19 23 H50 Q50 26 46 26 H19 Z" fill="${hc}" opacity=".8"/>`;
    if (h === 'bald') s += `<path d="M20 30 C19 26 20 24 21 23 M44 30 C45 26 44 24 43 23" stroke="${hc}" stroke-width="3" fill="none"/>`;
    s += '<circle cx="27.5" cy="30" r="1.6" fill="#1c1c1c"/><circle cx="36.5" cy="30" r="1.6" fill="#1c1c1c"/>';
    s += `<path d="M28 37.5 Q32 ${o.frown ? 35.5 : 40} 36 37.5" stroke="#5a2e22" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
    if (o.beard) s += `<path d="M20.5 31 C21 41 26 45 32 45 C38 45 43 41 43.5 31 C41 38 37 40 32 40 C27 40 23 38 20.5 31 Z" fill="${hc}"/>`;
    if (o.glasses) s += '<g fill="none" stroke="#1c1c1c" stroke-width="1.6"><rect x="22.5" y="26.5" width="9" height="7" rx="2"/><rect x="32.5" y="26.5" width="9" height="7" rx="2"/><path d="M31.5 29.5 H32.5"/></g>';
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
