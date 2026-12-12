/*
 * pieces.js — original Staunton-style chess pieces drawn as SVG.
 * Each set = same silhouettes with a different finish (steel, ivory, flat...).
 * Pieces become data-URI images exposed as CSS classes (.pc-wK, .pc-bQ, ...).
 */
(function (global) {
  'use strict';

  // two-tier plinth shared by every piece
  const BASE = (w) => `<rect x="${50 - w}" y="83" width="${w * 2}" height="10" rx="3.5"/>` +
    `<path d="M${50 - w + 6} 85 Q${50 - w + 6} 77.5 ${50 - w + 13} 76 H${50 + w - 13} Q${50 + w - 6} 77.5 ${50 + w - 6} 85 Z"/>`;

  const SHAPES = {
    P: {
      body: BASE(31) +
        '<path d="M37 77 C40.5 69 42.5 61 42.5 54 H57.5 C57.5 61 59.5 69 63 77 Z"/>' +
        '<ellipse cx="50" cy="53.5" rx="14.5" ry="4.8"/>' +
        '<circle cx="50" cy="36" r="14"/>',
      lines: '',
    },
    R: {
      body: BASE(33) +
        '<path d="M30.5 77 C32.5 65 34.5 52 34.5 41 H65.5 C65.5 52 67.5 65 69.5 77 Z"/>' +
        '<rect x="29" y="34.5" width="42" height="8" rx="2.5"/>' +
        '<path d="M27 37 V16 Q27 14 29 14 H36 Q38 14 38 16 V22 H44.5 V16 Q44.5 14 46.5 14 H53.5 Q55.5 14 55.5 16 V22 H62 V16 Q62 14 64 14 H71 Q73 14 73 16 V37 Z"/>',
      lines: '<path d="M35 50 H65 M34 63 H66"/>',
    },
    N: {
      body: BASE(32) +
        '<path d="M27 77 C26 66 30.5 58 38.5 52 C32.5 54.5 26 56.5 21 59 C15.5 61.5 10.5 57.5 11.5 52 C12.3 48 15.5 45.5 18.5 42.5 L32.5 26.5 C34.5 22.5 38 19.5 41.5 18 L42.5 7 L49.5 13.5 L54.5 6 L57.5 15.5 C71 20.5 80 32.5 80.5 49 C81 61 77.5 70 74.5 77 Z"/>',
      lines: '<path d="M57.5 16.5 C68.5 23 74.5 35 74.5 53"/>' +
        '<path d="M61 22 l5 -2.5 M66 28 l5.5 -2 M70 35 l5.5 -1 M72 43 l5.5 0"/>' +
        '<path d="M15.5 54.5 L24 52.5"/><path d="M31 41 C34 45.5 38.5 47.5 43.5 47"/>',
      dots: '<ellipse cx="39.5" cy="31" rx="3.4" ry="4.2" transform="rotate(30 39.5 31)"/><circle cx="17.5" cy="49" r="1.9"/>',
    },
    B: {
      body: BASE(31) +
        '<path d="M30 77 C32 70.5 38 67.5 42 66.5 H58 C62 67.5 68 70.5 70 77 Z"/>' +
        '<ellipse cx="50" cy="65" rx="16" ry="4.6"/>' +
        '<ellipse cx="50" cy="58.5" rx="12" ry="3.8"/>' +
        '<path d="M50 18 C40 26.5 33.5 36.5 34.5 45.5 C35.5 52 40.5 55.5 44 57 H56 C59.5 55.5 64.5 52 65.5 45.5 C66.5 36.5 60 26.5 50 18 Z"/>' +
        '<circle cx="50" cy="13.5" r="5.8"/>',
      lines: '',
      cut: '<path d="M59 28 L47 42"/>',
    },
    Q: {
      body: BASE(32) +
        '<path d="M30 77 C33.5 68 37 58.5 38 52.5 H62 C63 58.5 66.5 68 70 77 Z"/>' +
        '<ellipse cx="50" cy="52.5" rx="15.5" ry="4.8"/>' +
        '<path d="M34 50 L22 25 L35 40 L37 19 L46 38 L50 15 L54 38 L63 19 L65 40 L78 25 L66 50 Z"/>' +
        '<circle cx="22" cy="23.5" r="4.8"/><circle cx="37" cy="17" r="4.8"/><circle cx="50" cy="12.5" r="5.2"/>' +
        '<circle cx="63" cy="17" r="4.8"/><circle cx="78" cy="23.5" r="4.8"/>',
      lines: '<path d="M36 45 H64"/>',
    },
    K: {
      body: BASE(32) +
        '<path d="M30 77 C33.5 68 37 58.5 38 52.5 H62 C63 58.5 66.5 68 70 77 Z"/>' +
        '<ellipse cx="50" cy="52.5" rx="15.5" ry="4.8"/>' +
        '<path d="M35 50 C30.5 42 30.5 34 34 28.5 H66 C69.5 34 69.5 42 65 50 Z"/>' +
        '<ellipse cx="50" cy="28.5" rx="17.5" ry="4.2"/>' +
        '<path d="M37.5 28 C38.5 20.5 44 17.5 50 17.5 C56 17.5 61.5 20.5 62.5 28 Z"/>' +
        '<path d="M47 2.5 H53 V7.5 H58 V13.5 H53 V19 H47 V13.5 H42 V7.5 H47 Z"/>',
      lines: '<path d="M37 40 H63"/>',
    },
  };

  // finish: g = gradient stops (top -> bottom), o = outline, l = engraved lines, e = eyes, hi = bevel highlight, sh = sheen
  const SETS = {
    steel: {
      name: 'Steel',
      w: { g: ['#ffffff', '#dcdcdc', '#a9a9a9'], o: '#1c1c1c', l: '#7d7d7d', e: '#1c1c1c', hi: 0.9, sh: 0.45 },
      b: { g: ['#7a7a7a', '#454545', '#232323'], o: '#0b0b0b', l: '#9a9a9a', e: '#d9d9d9', hi: 0.45, sh: 0.18 },
    },
    ivory: {
      name: 'Ivory & Ebony',
      w: { g: ['#fffaf0', '#efe2c8', '#cdb48b'], o: '#3a2a17', l: '#b0956a', e: '#3a2a17', hi: 0.9, sh: 0.4 },
      b: { g: ['#5a4636', '#2e2219', '#160f0a'], o: '#050302', l: '#8a705a', e: '#e9d8bd', hi: 0.35, sh: 0.15 },
    },
    copper: {
      name: 'Copper',
      w: { g: ['#f6efe4', '#d9cbb3', '#a99779'], o: '#2a241b', l: '#8f7f64', e: '#2a241b', hi: 0.85, sh: 0.35 },
      b: { g: ['#b5683c', '#7a3d1d', '#3f1d0c'], o: '#180904', l: '#d08a5e', e: '#f4dccb', hi: 0.4, sh: 0.18 },
    },
    gold: {
      name: 'Gold & Onyx',
      w: { g: ['#fff3c2', '#f2c94c', '#c9951a'], o: '#2a2008', l: '#a87c12', e: '#2a2008', hi: 0.85, sh: 0.35 },
      b: { g: ['#5d6670', '#353c44', '#1a1e23'], o: '#06080a', l: '#8c96a1', e: '#e8edf2', hi: 0.4, sh: 0.16 },
    },
    cobalt: {
      name: 'Cobalt',
      w: { g: ['#ffffff', '#dfe7ef', '#aebdcc'], o: '#17222e', l: '#8193a6', e: '#17222e', hi: 0.9, sh: 0.4 },
      b: { g: ['#4f7fb3', '#24476f', '#0f2238'], o: '#050c14', l: '#86acd6', e: '#e3efff', hi: 0.4, sh: 0.18 },
    },
    // Frost: chunkier proportions, a heavy outline and a glossy cap of light
    frost: {
      name: 'Frost',
      chunky: true, ow: 8.5, gloss: 0.7,
      w: { g: ['#ffffff', '#e1e8f0', '#a3b2c3'], o: '#1a2330', l: '#8797aa', e: '#1a2330', hi: 0.95, sh: 0.3 },
      b: { g: ['#6c7a8c', '#3d4858', '#1f2631'], o: '#0a0e14', l: '#a4b3c4', e: '#e6eef7', hi: 0.5, sh: 0.16 },
    },
    flat: {
      name: 'Flat',
      w: { g: ['#f5f5f5', '#f5f5f5', '#f5f5f5'], o: '#222222', l: '#bdbdbd', e: '#222222', hi: 0, sh: 0 },
      b: { g: ['#3b3b3b', '#3b3b3b', '#3b3b3b'], o: '#0d0d0d', l: '#6b6b6b', e: '#eeeeee', hi: 0, sh: 0 },
    },
  };

  function svg(type, side, set) {
    const s = SHAPES[type], c = set[side];
    const body = s.body;
    let out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs>` +
      (set.gloss ? `<radialGradient id="gl" cx=".35" cy=".18" r=".55"><stop offset="0" stop-color="#fff" stop-opacity="${set.gloss}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>` : '') +
      `<linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.g[0]}"/><stop offset=".55" stop-color="${c.g[1]}"/><stop offset="1" stop-color="${c.g[2]}"/></linearGradient>` +
      `<linearGradient id="s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".22" stop-color="#fff" stop-opacity="${c.sh}"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${c.sh * 0.5}"/></linearGradient>` +
      `<clipPath id="c">${body}</clipPath></defs>` +
      // chunky sets: wider and a little squatter, scaled about the middle of the base
      (set.chunky ? '<g transform="translate(50 94) scale(1.16 1.03) translate(-50 -93)">' : '') +
      `<g fill="${c.o}" stroke="${c.o}" stroke-width="${set.ow || 6}" stroke-linejoin="round">${body}</g>` +
      `<g fill="url(#f)">${body}</g>`;
    if (set.gloss) out += `<rect x="0" y="0" width="100" height="100" fill="url(#gl)" clip-path="url(#c)"/>`;
    if (c.sh) out += `<rect x="0" y="0" width="100" height="100" fill="url(#s)" clip-path="url(#c)"/>`;
    if (c.hi) {
      out += `<g clip-path="url(#c)" fill="none" stroke-width="2.6">` +
        `<g stroke="#fff" stroke-opacity="${c.hi}" transform="translate(0 1.6)">${body}</g>` +
        `<g stroke="#000" stroke-opacity=".22" transform="translate(0 -1.6)">${body}</g></g>`;
      out += `<g fill="none" stroke="${c.o}" stroke-opacity=".4" stroke-width="1.2">${body}</g>`;
    } else {
      out += `<g fill="none" stroke="${c.o}" stroke-width="1.5">${body}</g>`;
    }
    if (s.lines) out += `<g fill="none" stroke="${c.l}" stroke-width="2.4" stroke-linecap="round">${s.lines}</g>`;
    if (s.cut) out += `<g fill="none" stroke="${c.o}" stroke-width="4" stroke-linecap="round">${s.cut}</g>`;
    if (s.dots) out += `<g fill="${c.e}">${s.dots}</g>`;
    if (set.chunky) out += '</g>';
    return out + '</svg>';
  }

  const uri = str => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(str);
  const cache = {};
  function pieceURI(setKey, side, type) {
    const k = setKey + side + type;
    return cache[k] || (cache[k] = uri(svg(type, side, SETS[setKey] || SETS.steel)));
  }

  function applySet(setKey) {
    let css = '';
    for (const side of ['w', 'b']) {
      for (const t of 'PNBRQK') css += `.pc-${side}${t}{background-image:url("${pieceURI(setKey, side, t)}")}\n`;
    }
    let el = document.getElementById('piece-set-css');
    if (!el) { el = document.createElement('style'); el.id = 'piece-set-css'; document.head.appendChild(el); }
    el.textContent = css;
  }

  global.Pieces = { SETS, pieceURI, applySet, svg };
})(window);
