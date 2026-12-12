/*
 * icons.js — original two-tone "sticker" icons (no system emoji).
 * Usage: Icons.html('hint', 22) -> '<svg ...>'.
 */
(function (global) {
  'use strict';

  const I = {
    // ---- navigation ----
    play: '<path d="M6 27h20v3H6z" fill="#5c7f34"/><path d="M8 22h16l2 5H6z" fill="#81b64c"/><path d="M12 13h8l1.5 9h-11z" fill="#81b64c"/><circle cx="16" cy="9" r="5" fill="#81b64c"/><path d="M10 12h12v2.5H10z" fill="#5c7f34"/><circle cx="14.3" cy="7.4" r="1.6" fill="#c6e59f"/><path d="M13 15h2l-.8 6h-2z" fill="#c6e59f" opacity=".7"/>',
    puzzle: '<path d="M5 11h6a3.5 3.5 0 1 1 7 0h6v6a3.5 3.5 0 1 0 0 7v5H5v-6a3.5 3.5 0 1 0 0-7z" fill="#c2621b" transform="translate(0 1)"/><path d="M5 10h6a3.5 3.5 0 1 1 7 0h6v6a3.5 3.5 0 1 0 0 7v5H5v-6a3.5 3.5 0 1 0 0-7z" fill="#f48a2e"/><path d="M7 12h3v3H7z" fill="#ffc48a"/>',
    learn: '<path d="M8 16v7c0 2 4 4 8 4s8-2 8-4v-7z" fill="#1d6fb8"/><path d="M2 12l14-7 14 7-14 7z" fill="#3fa1f0"/><path d="M2 12l14 7 14-7v2l-14 7-14-7z" fill="#1d6fb8"/><path d="M26 13v9" stroke="#f5c542" stroke-width="2"/><circle cx="26" cy="23.5" r="2" fill="#f5c542"/><path d="M10 10l6-3 3 1.5-6 3z" fill="#a8d6ff"/>',
    settings: '<g transform="translate(0 1.5)"><circle cx="16" cy="16" r="12" fill="none" stroke="#6e6c68" stroke-width="5" stroke-dasharray="4.71 4.71"/><circle cx="16" cy="16" r="10" fill="#6e6c68"/></g><circle cx="16" cy="16" r="12" fill="none" stroke="#bdbbb7" stroke-width="5" stroke-dasharray="4.71 4.71"/><circle cx="16" cy="16" r="10" fill="#bdbbb7"/><circle cx="16" cy="16" r="4.5" fill="#3d3b38"/>',
    bot: '<rect x="4" y="8" width="24" height="18" rx="4" fill="#5a83a8"/><rect x="4" y="7" width="24" height="17" rx="4" fill="#8fb8dc"/><rect x="8" y="10.5" width="16" height="10" rx="2" fill="#dff0ff"/><circle cx="12.5" cy="15" r="1.8" fill="#24476b"/><circle cx="19.5" cy="15" r="1.8" fill="#24476b"/><path d="M13 18h6" stroke="#24476b" stroke-width="1.6" stroke-linecap="round"/><path d="M16 7V3" stroke="#5a83a8" stroke-width="2"/><circle cx="16" cy="3" r="2" fill="#f48a2e"/><rect x="11" y="26" width="10" height="3" rx="1" fill="#5a83a8"/>',
    // ---- game controls ----
    takeback: '<path d="M13 6L4 13l9 7v-4.5c6 0 10 2 12.5 7.5C25 15 21 10 13 10z" fill="#8c8a86" transform="translate(0 2)"/><path d="M13 5L4 12l9 7v-4.5c6 0 10 2 12.5 7.5C25 14 21 9 13 9z" fill="#dcdad6"/>',
    hint: '<circle cx="16" cy="13" r="10" fill="#f5c542" opacity=".25"/><path d="M11 21h10v3H11z" fill="#9a9894"/><path d="M12 24h8v2.5a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2z" fill="#6e6c68"/><path d="M16 4a8 8 0 0 0-5 14.3V21h10v-2.7A8 8 0 0 0 16 4z" fill="#e0a514"/><path d="M16 4a8 8 0 0 0-5 14.3V20h10v-1.7A8 8 0 0 0 16 4z" fill="#ffd24a"/><path d="M12 9a4.5 4.5 0 0 1 4-3" stroke="#fff3c4" stroke-width="2" stroke-linecap="round" fill="none"/>',
    flip: '<path d="M10 3l6 7h-4v14H8V10H4z" fill="#dcdad6"/><path d="M22 29l-6-7h4V8h4v14h4z" fill="#a8a6a2"/>',
    resign: '<rect x="6" y="3" width="3" height="27" rx="1.5" fill="#8c8a86"/><path d="M9 5h16l-4 6 4 6H9z" fill="#c9c7c3"/><path d="M9 4h16l-4 6 4 6H9z" fill="#ffffff"/>',
    copy: '<rect x="9" y="5" width="16" height="22" rx="3" fill="#8c8a86"/><rect x="7" y="4" width="16" height="22" rx="3" fill="#dcdad6"/><rect x="11" y="2" width="8" height="5" rx="1.5" fill="#6e6c68"/><path d="M11 13h8M11 17h8M11 21h5" stroke="#8c8a86" stroke-width="2" stroke-linecap="round"/>',
    plus: '<circle cx="16" cy="17" r="13" fill="#5c7f34"/><circle cx="16" cy="16" r="13" fill="#81b64c"/><path d="M16 9v14M9 16h14" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/>',
    // ---- sound ----
    soundOn: '<path d="M4 12h6l7-6v20l-7-6H4z" fill="#a8a6a2"/><path d="M21 11a6 6 0 0 1 0 10M24 7a11 11 0 0 1 0 18" stroke="#dcdad6" stroke-width="2.5" fill="none" stroke-linecap="round"/>',
    soundOff: '<path d="M4 12h6l7-6v20l-7-6H4z" fill="#a8a6a2"/><path d="M21 12l7 8M28 12l-7 8" stroke="#e5534b" stroke-width="2.8" stroke-linecap="round"/>',
    // ---- results / choices ----
    trophy: '<path d="M8 6H3v4c0 4 3 7 7 7M24 6h5v4c0 4-3 7-7 7" stroke="#c98d10" stroke-width="2.6" fill="none"/><path d="M8 3h16v9a8 8 0 0 1-16 0z" fill="#e0a514"/><path d="M8 3h16v8a8 8 0 0 1-16 0z" fill="#ffd24a"/><path d="M14 19h4v5h-4z" fill="#c98d10"/><rect x="9" y="24" width="14" height="5" rx="1.5" fill="#8a5a12"/><path d="M11 6v5" stroke="#fff3c4" stroke-width="2.2" stroke-linecap="round"/>',
    draw: '<circle cx="16" cy="17" r="13" fill="#6e6c68"/><circle cx="16" cy="16" r="13" fill="#a8a6a2"/><path d="M16 3a13 13 0 0 1 0 26z" fill="#e9e7e3"/><text x="16" y="21" text-anchor="middle" font-family="Arial" font-weight="900" font-size="13" fill="#3d3b38">&#189;</text>',
    lose: '<circle cx="16" cy="17" r="13" fill="#8a2a24"/><circle cx="16" cy="16" r="13" fill="#d9534a"/><path d="M11 11l10 10M21 11l-10 10" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/>',
    dice: '<rect x="5" y="6" width="22" height="22" rx="5" fill="#a8a6a2"/><rect x="5" y="4" width="22" height="22" rx="5" fill="#f4f3f0"/><circle cx="11" cy="10" r="2" fill="#3d3b38"/><circle cx="16" cy="15" r="2" fill="#3d3b38"/><circle cx="21" cy="20" r="2" fill="#3d3b38"/>',
    close: '<path d="M8 8l16 16M24 8L8 24" stroke="#bababa" stroke-width="3" stroke-linecap="round"/>',
    // ---- settings tabs ----
    board: '<rect x="4" y="5" width="24" height="24" rx="3" fill="#3d3b38"/><rect x="4" y="4" width="24" height="24" rx="3" fill="#e9e7e3"/><path d="M4 7a3 3 0 0 1 3-3h5v8H4zM12 12h8v8h-8zM20 4h5a3 3 0 0 1 3 3v5h-8zM4 20h8v8H7a3 3 0 0 1-3-3zM20 20h8v5a3 3 0 0 1-3 3h-5z" fill="#5b5956"/>',
    gameplay: '<path d="M7 27h18v3H7z" fill="#5b5956"/><path d="M9 21h14l2 6H7z" fill="#a8a6a2"/><path d="M11 21c0-6 1-8 3-10l-4-1c-1-3 2-7 7-7 6 0 9 5 8 10-1 4-3 5-3 8z" fill="#dcdad6"/><circle cx="16" cy="8" r="1.4" fill="#3d3b38"/>',
    interface: '<rect x="3" y="5" width="26" height="18" rx="2.5" fill="#5b5956"/><rect x="5.5" y="7.5" width="21" height="13" rx="1" fill="#8fb8dc"/><path d="M12 23h8l1 4h-10z" fill="#5b5956"/><rect x="8" y="27" width="16" height="2.5" rx="1.2" fill="#a8a6a2"/><path d="M8 10h7v2H8z" fill="#dff0ff"/>',
    analysis: '<rect x="4" y="18" width="5" height="10" rx="1" fill="#81b64c"/><rect x="11.5" y="12" width="5" height="16" rx="1" fill="#3fa1f0"/><rect x="19" y="6" width="5" height="22" rx="1" fill="#f48a2e"/><path d="M3 29h26" stroke="#a8a6a2" stroke-width="2"/>',
    sound: '<path d="M4 12h6l7-6v20l-7-6H4z" fill="#a8a6a2"/><path d="M21 11a6 6 0 0 1 0 10M24 7a11 11 0 0 1 0 18" stroke="#dcdad6" stroke-width="2.5" fill="none" stroke-linecap="round"/>',
    check: '<circle cx="16" cy="16" r="13" fill="#81b64c"/><path d="M10 16.5l4 4 8-9" stroke="#fff" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  };

  // move-classification badges (shown in the move list)
  // move-classification badges (shown in the move list and on the board)
  const T = (txt, size) => `<text x="16" y="${size > 15 ? 22 : 21.5}" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="${size}" fill="#fff">${txt}</text>`;
  const BADGES = {
    brilliant: { color: '#1fb5a8', label: 'Brilliant', glyph: T('!!', 15) },
    great: { color: '#5b8bd6', label: 'Great move', glyph: T('!', 18) },
    best: { color: '#7cb342', label: 'Best move', glyph: '<path d="M16 7l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6-4.5-4.1 6-.7z" fill="#fff"/>' },
    excellent: { color: '#8fbf4f', label: 'Excellent', glyph: '<path d="M9 16.5l3.5 3.5 7-8" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M15.5 20l7-8" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>' },
    good: { color: '#8aa68a', label: 'Good', glyph: '<path d="M10 16.5l4 4 8-9" stroke="#fff" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' },
    book: { color: '#a27c5b', label: 'Book move', glyph: '<path d="M8 10c3-1 6-1 8 1v11c-2-2-5-2-8-1zM24 10c-3-1-6-1-8 1v11c2-2 5-2 8-1z" fill="#fff"/>' },
    inaccuracy: { color: '#e9b72c', label: 'Inaccuracy', glyph: T('?!', 14) },
    mistake: { color: '#ea8a2e', label: 'Mistake', glyph: T('?', 17) },
    miss: { color: '#e5615a', label: 'Miss', glyph: '<path d="M11 11l10 10M21 11l-10 10" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/>' },
    blunder: { color: '#d23a2f', label: 'Blunder', glyph: T('??', 14) },
  };
  const ORDER = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder'];

  function html(name, size, cls) {
    const body = I[name] || '';
    return `<svg class="ic ${cls || ''}" width="${size || 24}" height="${size || 24}" viewBox="0 0 32 32" aria-hidden="true">${body}</svg>`;
  }

  function badge(kind, size) {
    const b = BADGES[kind];
    if (!b) return '';
    return `<svg class="badge" width="${size || 18}" height="${size || 18}" viewBox="0 0 32 32"><title>${b.label}</title><circle cx="16" cy="17" r="14" fill="rgba(0,0,0,.25)"/><circle cx="16" cy="16" r="14" fill="${b.color}"/>${b.glyph}</svg>`;
  }

  // replace every <i data-icon="name" data-size="22"></i> in the page
  function hydrate(root) {
    (root || document).querySelectorAll('i[data-icon]').forEach(el => {
      el.outerHTML = html(el.dataset.icon, +el.dataset.size || 24, el.className);
    });
  }

  global.Icons = { html, badge, hydrate, BADGES, ORDER, names: Object.keys(I) };
})(window);
