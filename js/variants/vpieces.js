/*
 * vpieces.js — artwork for the variant pieces, drawn in the same outlined Staunton style
 * and with the same finishes (steel, ivory, ...) as the regular set in pieces.js.
 * Regular pieces keep using pieces.js; this file only adds the new ones as CSS classes .vpc-w-<art> / .vpc-b-<art>.
 */
(function (global) {
  'use strict';

  const BASE = (w) => `<rect x="${50 - w}" y="83" width="${w * 2}" height="10" rx="3.5"/>` +
    `<path d="M${50 - w + 6} 85 Q${50 - w + 6} 77.5 ${50 - w + 13} 76 H${50 + w - 13} Q${50 + w - 6} 77.5 ${50 + w - 6} 85 Z"/>`;
  // bodies (bottom part of a piece)
  const TALL = '<path d="M31 77 C34 68 37.5 59 38.5 53 H61.5 C62.5 59 66 68 69 77 Z"/><ellipse cx="50" cy="52.5" rx="15" ry="4.6"/>';
  const SHORT = '<path d="M36 77 C39.5 70 41.5 63 41.5 57 H58.5 C58.5 63 60.5 70 64 77 Z"/><ellipse cx="50" cy="56.5" rx="14" ry="4.4"/>';
  // the knight silhouette from the regular set (used as a base for horse-type pieces)
  const KNIGHT = 'M27 77 C26 66 30.5 58 38.5 52 C32.5 54.5 26 56.5 21 59 C15.5 61.5 10.5 57.5 11.5 52 C12.3 48 15.5 45.5 18.5 42.5 L32.5 26.5 C34.5 22.5 38 19.5 41.5 18 L42.5 7 L49.5 13.5 L54.5 6 L57.5 15.5 C71 20.5 80 32.5 80.5 49 C81 61 77.5 70 74.5 77 Z';
  const knightAt = (sx, sy, tx, ty) => `<path transform="translate(${tx} ${ty}) scale(${sx} ${sy})" d="${KNIGHT}"/>`;
  const KNIGHT_LINES = (t) => `<path transform="${t}" d="M57.5 16.5 C68.5 23 74.5 35 74.5 53"/><path transform="${t}" d="M15.5 54.5 L24 52.5"/>`;
  const KNIGHT_EYE = (t) => `<ellipse transform="${t} rotate(30 39.5 31)" cx="39.5" cy="31" rx="3.4" ry="4.2"/>`;

  // a knight shrunk a little so a hat fits on top
  const KT = 'translate(5 13) scale(0.9 0.84)';
  const horse = (hat, extraLines) => ({
    body: BASE(32) + knightAt(0.9, 0.84, 5, 13) + hat,
    lines: KNIGHT_LINES(KT) + (extraLines || ''),
    dots: KNIGHT_EYE(KT),
  });

  const SHAPES = {
    // ---------------- compound pieces built on the knight
    archbishop: horse('<path d="M38.5 20 C37 13 42 7 47 4.5 C52.5 7 56.5 12 55 20 Z"/>', ''),
    chancellor: horse('<path d="M35 20 V9 H40 V13 H44.5 V8 H49.5 V13 H54 V9 H59 V20 Z"/>', ''),
    amazon: horse('<path d="M35.5 21 L31.5 10 L39.5 15 L46.5 7 L52.5 15 L60.5 10 L57.5 21 Z"/><circle cx="31.5" cy="9" r="3.2"/><circle cx="46.5" cy="6.2" r="3.2"/><circle cx="60.5" cy="9" r="3.2"/>', ''),
    centaur: horse('<path d="M38 21 C38.5 16 42.5 13.5 47 13.5 C51.5 13.5 55.5 16 56 21 Z"/><path d="M44.5 1 H49.5 V5 H53.5 V10 H49.5 V14 H44.5 V10 H40.5 V5 H44.5 Z"/>', ''),
    lancer: {
      body: BASE(32) + '<path d="M70 79 L84 8 L88 9 L74.5 79 Z"/><path d="M84.5 7 L97 13 L85.5 19 Z"/>' + knightAt(0.86, 0.86, 3, 11),
      lines: KNIGHT_LINES('translate(3 11) scale(0.86 0.86)'),
      dots: KNIGHT_EYE('translate(3 11) scale(0.86 0.86)'),
    },
    archer: {
      body: BASE(32) + knightAt(0.86, 0.86, 7, 11) + '<path d="M80 18 C96 34 96 62 80 78 L83 80 C101 61 101 33 83 15 Z"/>',
      lines: KNIGHT_LINES('translate(7 11) scale(0.86 0.86)') + '<path d="M81 17 L81 79"/>',
      dots: KNIGHT_EYE('translate(7 11) scale(0.86 0.86)'),
    },
    whorse: {
      // wooden horse: blocky carved head on a rocker
      body: '<path d="M14 88 C30 96 70 96 86 88 L86 84 C70 91 30 91 14 84 Z"/>' +
        '<path d="M30 84 L33 56 L20 62 L13 55 L30 30 L38 18 L41 8 L48 15 L55 7 L58 18 C70 24 76 38 74 56 L70 84 Z"/>',
      lines: '<path d="M58 20 C66 28 69 40 68 54"/><path d="M36 70 H64"/>',
      dots: '<rect x="37" y="28" width="6" height="5" rx="1"/>',
    },
    // ---------------- tall-body pieces with a headpiece
    commoner: { body: BASE(31) + TALL + '<path d="M36 50 C33 43 33.5 35 38 29 H62 C66.5 35 67 43 64 50 Z"/><ellipse cx="50" cy="29" rx="15" ry="4"/><path d="M39 29 C40 20 45 16.5 50 16.5 C55 16.5 60 20 61 29 Z"/><circle cx="50" cy="12" r="5.5"/>', lines: '<path d="M37 41 H63"/>' },
    divine: {
      body: BASE(32) + TALL + '<path d="M35 50 C30.5 42 30.5 34 34 28.5 H66 C69.5 34 69.5 42 65 50 Z"/><ellipse cx="50" cy="28.5" rx="17.5" ry="4.2"/>' +
        '<circle cx="50" cy="16" r="9"/>' +
        '<path d="M50 4 L53 8 L47 8 Z"/><path d="M37 7 L42.5 10.5 L38.5 13.5 Z"/><path d="M63 7 L61.5 13.5 L57.5 10.5 Z"/><path d="M29 17 L37 17 L35 21 Z"/><path d="M71 17 L65 21 L63 17 Z"/>',
      lines: '<path d="M37 40 H63"/>', dots: '<circle cx="50" cy="16" r="3.2"/>',
    },
    duke: { body: BASE(31) + TALL + '<path d="M36 50 C33 43 33 36 36 31 H64 C67 36 67 43 64 50 Z"/><path d="M33 31 L35 18 L42 25 L50 13 L58 25 L65 18 L67 31 Z"/><circle cx="50" cy="10" r="4"/><circle cx="34.5" cy="16" r="3"/><circle cx="65.5" cy="16" r="3"/>', lines: '<path d="M37 42 H63"/><path d="M35 31 H65"/>' },
    ecardinal: { body: BASE(31) + TALL + '<path d="M37 50 C35 44 35.5 38 39 33 H61 C64.5 38 65 44 63 50 Z"/><ellipse cx="50" cy="32" rx="27" ry="6"/><path d="M38 31 C38 18 44 12 50 12 C56 12 62 18 62 31 Z"/><path d="M46.5 2 H53.5 V6 H57 V11 H53.5 V14 H46.5 V11 H43 V6 H46.5 Z"/>', lines: '<path d="M38 42 H62"/>' },
    eagle: {
      body: BASE(31) + TALL + '<path d="M37 51 C31 42 29 30 34 20 C38 12 46 7 55 7 C63 7 70 11 74 17 C77 21 77 26 73 28 L64 31 C66 36 67 43 64 51 Z"/><path d="M73 18 C80 19 84 23 82 30 C79 27 76 26 72 27 Z"/>',
      lines: '<path d="M36 26 C42 30 47 36 50 46"/><path d="M41 18 C46 22 51 28 54 36"/>', dots: '<circle cx="60" cy="17" r="3.4"/>',
    },
    falcon: {
      body: BASE(31) + TALL + '<path d="M38 51 C33 43 32 32 36 23 C40 15 47 10 55 10 C62 10 68 14 71 19 L77 22 L71 25 C70 30 66 33 63 35 C65 40 65 46 63 51 Z"/><path d="M40 16 L34 4 L46 12 Z"/>',
      lines: '<path d="M39 30 C45 34 49 40 51 47"/>', dots: '<circle cx="60" cy="19" r="3.2"/>',
    },
    quetzal: {
      body: BASE(31) + TALL + '<path d="M38 51 C35 44 36 36 40 30 C42 25 46 21 51 20 L47 12 L55 18 L56 9 L61 19 C66 21 69 25 69 30 L76 31 L69 34 C67 40 64 46 62 51 Z"/>' +
        '<path d="M38 50 C24 50 14 58 9 72 C17 64 26 59 36 58 Z"/>',
      lines: '<path d="M41 38 C47 40 52 45 54 50"/>', dots: '<circle cx="61" cy="27" r="3"/>',
    },
    dragon: {
      body: BASE(32) + TALL + '<path d="M36 51 C31 43 30 33 33 25 L24 22 L33 19 C35 14 40 10 46 9 L44 1 L52 8 L58 2 L58 10 C66 13 73 20 76 28 L82 33 L74 35 L76 40 L68 37 C66 42 65 47 63 51 Z"/>',
      lines: '<path d="M60 22 C66 26 70 31 72 36"/><path d="M38 31 C44 34 48 40 50 47"/>', dots: '<circle cx="57" cy="20" r="3.2"/>',
    },
    fox: {
      body: BASE(31) + TALL + '<path d="M37 51 C33 44 33 36 36 31 L28 20 L30 6 L42 18 C46 17 54 17 58 18 L70 6 L72 20 L64 31 C67 36 67 44 63 51 Z"/>',
      lines: '<path d="M44 36 L50 42 L56 36"/><path d="M32 12 L38 18"/><path d="M68 12 L62 18"/>', dots: '<circle cx="42.5" cy="29" r="2.8"/><circle cx="57.5" cy="29" r="2.8"/><circle cx="50" cy="44" r="2.4"/>',
    },
    khatun: { body: BASE(31) + TALL + '<path d="M37 51 C34 45 34.5 39 38 34 C40 32 43 31 46 31 H54 C57 31 60 32 62 34 C65.5 39 66 45 63 51 Z"/><path d="M42 32 L46 8 C47 4 53 4 54 8 L58 32 Z"/><ellipse cx="50" cy="8" rx="7" ry="3"/><path d="M50 6 C54 2 60 2 63 5 C58 4.5 54 6 52 8 Z"/>', lines: '<path d="M38 43 H62"/><path d="M45 20 H55"/>' },
    shaman: { body: BASE(31) + TALL + '<circle cx="50" cy="37" r="13"/><path d="M36 30 L24 10 L39 24 Z"/><path d="M43 25 L40 3 L48 23 Z"/><path d="M52 23 L60 3 L57 25 Z"/><path d="M61 24 L76 10 L64 30 Z"/>', lines: '<path d="M37 33 H63"/>' },
    general: { body: BASE(31) + TALL + '<path d="M36 51 C34 43 34 34 37 27 C40 20 45 17 50 17 C55 17 60 20 63 27 C66 34 66 43 64 51 Z"/><path d="M30 22 C34 8 66 8 70 22 C64 16 36 16 30 22 Z"/><path d="M44 18 C42 9 46 3 50 2 C54 3 58 9 56 18 Z"/>', lines: '<path d="M42 31 V45 M58 31 V45 M42 31 H58"/>' },
    scaptain: { body: BASE(31) + TALL + '<path d="M37 51 C35 44 35 36 38 29 C41 23 45 20 50 20 C55 20 59 23 62 29 C65 36 65 44 63 51 Z"/><path d="M50 21 C40 15 30 15 24 20 C27 9 40 3 52 5 C60 6 66 10 70 16 C62 14 56 16 50 21 Z"/>', lines: '<path d="M43 33 V46 M57 33 V46 M43 33 H57"/>' },
    tower: { body: BASE(33) + '<path d="M30 77 L36 22 H64 L70 77 Z"/><rect x="33" y="14" width="34" height="10" rx="1.5"/><path d="M48 14 V5 H50 V14 Z"/><path d="M50 5 L60 8.5 L50 12 Z"/>', lines: '<path d="M40 30 L38 72 M60 30 L62 72"/><path d="M39 42 H61 M38.5 54 H61.5 M38 66 H62"/>' },
    // ---------------- short-body pieces
    fers: { body: BASE(30) + SHORT + '<path d="M50 14 L65 32 L50 50 L35 32 Z"/>', lines: '<path d="M42 32 H58"/>' },
    duchess: { body: BASE(30) + SHORT + '<path d="M50 14 L65 32 L50 50 L35 32 Z"/><circle cx="50" cy="10" r="4.5"/>', lines: '<path d="M42 32 H58"/>' },
    monk: { body: BASE(30) + SHORT + '<path d="M36 55 C32 42 35 28 43 21 C40 18 41 13 45 12 C47 9 53 9 55 12 C59 13 60 18 57 21 C65 28 68 42 64 55 Z"/>', lines: '<path d="M45 30 C47 34 53 34 55 30"/>' },
    soldier: { body: BASE(30) + SHORT + '<circle cx="50" cy="38" r="13"/><ellipse cx="50" cy="27" rx="21" ry="4.5"/><path d="M39 26 C40 17 45 13 50 13 C55 13 60 17 61 26 Z"/>', lines: '' },
    warrior: { body: BASE(30) + SHORT + '<circle cx="50" cy="38" r="13"/><path d="M40 28 L33 8 L45 25 Z"/><path d="M60 28 L67 8 L55 25 Z"/>', lines: '<path d="M37 32 H63"/>' },
    scout: { body: BASE(30) + SHORT + '<circle cx="50" cy="38" r="13"/><path d="M36 33 C35 22 42 15 52 15 C60 15 66 20 67 26 L80 30 L65 33 Z"/>', lines: '' },
    hoplite: { body: BASE(30) + SHORT + '<path d="M38 52 C35 44 36 33 41 27 C44 24 47 23 50 23 C53 23 56 24 59 27 C64 33 65 44 62 52 Z"/><path d="M50 24 C42 18 36 17 30 20 C33 11 44 7 54 9 C60 10 64 13 67 18 C61 16 56 18 50 24 Z"/><circle cx="35" cy="56" r="14"/>', lines: '<circle cx="35" cy="56" r="7.5"/>' },
    lieutenant: { body: BASE(30) + SHORT + '<path d="M38 52 C35 44 36 34 41 28 C44 25 47 24 50 24 C53 24 56 25 59 28 C64 34 65 44 62 52 Z"/><path d="M44 25 C42 16 45 10 50 9 C55 10 58 16 56 25 Z"/>', lines: '<path d="M44 36 V48 M56 36 V48 M44 36 H56"/>' },
    elephant: {
      body: BASE(31) + SHORT + '<path d="M33 56 C28 46 28 35 33 27 C37 20 44 16 52 16 C61 16 68 21 71 29 C73 35 72 41 69 45 C68 52 70 60 75 66 L68 68 C63 62 61 55 61 50 C58 52 56 55 55 57 Z"/>' +
        '<path d="M36 30 C27 28 20 34 21 43 C22 50 28 53 34 51 Z"/>',
      lines: '<path d="M60 44 C64 40 66 34 64 28"/>', dots: '<circle cx="57" cy="31" r="3"/>',
    },
    yurt: { body: BASE(33) + '<path d="M22 78 V52 C22 38 36 26 50 22 C64 26 78 38 78 52 V78 Z"/><path d="M44 23 L50 12 L56 23 Z"/>', lines: '<path d="M24 52 H76"/><path d="M34 34 C40 40 44 46 45 52 M66 34 C60 40 56 46 55 52"/>', cut: '<path d="M44 78 V62 C44 58 56 58 56 62 V78"/>' },
    cannon: {
      body: BASE(33) + '<path d="M24 64 L72 18 C75 15 80 15 82 18 C85 21 85 25 82 28 L38 76 Z"/><circle cx="36" cy="66" r="14"/>',
      lines: '<circle cx="36" cy="66" r="6"/><path d="M58 32 L68 42"/>', dots: '<circle cx="80" cy="22" r="2.6"/>',
    },
    lance: { body: BASE(30) + '<path d="M45 78 L46.5 28 H53.5 L55 78 Z"/><rect x="37" y="26" width="26" height="6" rx="2"/><path d="M50 5 L58 26 H42 Z"/>', lines: '<path d="M50 34 V74"/>' },
    offering: {
      body: BASE(34) + '<path d="M22 54 H78 C78 66 68 76 50 76 C32 76 22 66 22 54 Z"/><ellipse cx="50" cy="54" rx="28" ry="5"/>' +
        '<path d="M50 50 C40 44 38 34 44 24 C45 31 48 33 50 33 C50 26 53 19 58 14 C58 24 64 30 62 40 C61 46 56 49 50 50 Z"/>',
      lines: '<path d="M30 64 H70"/>',
    },
  };

  // promoted pieces get a small badge so you can tell them apart
  const BADGE = '<circle cx="84" cy="15" r="10" fill="#c8102e" stroke="#fff" stroke-width="2.5"/><path d="M84 9 V21 M78 15 H90" stroke="#fff" stroke-width="3" stroke-linecap="round"/>';

  function svg(art, side, set) {
    const s = SHAPES[art], c = set[side];
    if (!s) return null;
    const body = s.body;
    const clipSafe = body; // shapes only, transforms are on the elements themselves
    let out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs>` +
      (set.gloss ? `<radialGradient id="gl" cx=".35" cy=".18" r=".55"><stop offset="0" stop-color="#fff" stop-opacity="${set.gloss}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>` : '') +
      `<linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.g[0]}"/><stop offset=".55" stop-color="${c.g[1]}"/><stop offset="1" stop-color="${c.g[2]}"/></linearGradient>` +
      `<linearGradient id="s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".22" stop-color="#fff" stop-opacity="${c.sh}"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${c.sh * 0.5}"/></linearGradient>` +
      `<clipPath id="c">${clipSafe}</clipPath></defs>` +
      // chunky sets (Frost): a little wider; variant pieces are wider already, so less than the standard ones
      (set.chunky ? '<g transform="translate(50 93) scale(1.08 1) translate(-50 -93)">' : '') +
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
  let appliedSet = null;
  function apply(setKey) {
    setKey = setKey || 'steel';
    const key = setKey + '/' + (global.Pieces && Pieces.shape ? Pieces.shape() : '');
    if (appliedSet === key) return;
    appliedSet = key;
    const set = (global.Pieces && Pieces.SETS[setKey]) || Pieces.SETS.steel;
    let css = '';
    for (const art of Object.keys(SHAPES)) for (const side of ['w', 'b']) css += `.vpc-${side}-${art}{background-image:url("${uri(svg(art, side, set))}")}\n`;
    css += `.vpromo::after{content:"";position:absolute;inset:0;background:url("${uri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' + BADGE + '</svg>')}") no-repeat center/100% 100%;pointer-events:none}\n`;
    let el = document.getElementById('vpiece-css');
    if (!el) { el = document.createElement('style'); el.id = 'vpiece-css'; document.head.appendChild(el); }
    el.textContent = css;
  }

  // default artwork for each engine piece type (variants may override)
  const ART = {
    P: 'P', N: 'N', B: 'B', R: 'R', Q: 'Q', K: 'K',
    ARCH: 'archbishop', CHAN: 'chancellor', AMAZON: 'amazon', CENTAUR: 'centaur', COMMONER: 'commoner',
    FERS: 'fers', ALFIL: 'elephant', FA: 'elephant', CANNON: 'cannon', JCANNON: 'cannon', SOLDIER: 'soldier',
    LANCE: 'lance', SKNIGHT: 'whorse', SPAWN: 'P', BERS: 'dragon', DHORSE: 'fox', SILVER: 'yurt',
    KNIBIS: 'archer', BISKNI: 'B', KNIROO: 'lancer', EAGLE: 'eagle', ECARD: 'ecardinal', TOWER: 'tower',
    DUKE: 'duke', KHATUN: 'khatun', SCOUT: 'scout', HOPLITE: 'hoplite', LIEUT: 'lieutenant', SCAPT: 'scaptain',
    SHAMAN: 'shaman', QUETZAL: 'quetzal', DIVINE: 'divine', CPAWN: 'P', WARRIOR: 'warrior', OFFERING: 'offering',
    NPAWN: 'P', BNW: 'archbishop', RNF: 'chancellor',
  };
  // art names used only as variant-specific aliases
  const ALIAS = {
    captain: 'commoner', mayor: 'commoner', advisor: 'commoner', general: 'general', mortar: 'chancellor',
    ninja: 'archbishop', warlord: 'archbishop', jaguar: 'centaur', vulture: 'N', serpent: 'R', chariot: 'R',
  };
  function artFor(VC, v, type) {
    let a = (v.artOf && v.artOf[type]) || ART[VC.DEFS[type].key] || 'commoner';
    if (ALIAS[a]) a = ALIAS[a];
    return a;
  }
  // CSS class for a piece code
  function classFor(VC, v, code) {
    const t = VC.pType(code), side = VC.pColor(code) ? 'b' : 'w';
    const art = artFor(VC, v, t);
    const promoted = (code & VC.PROM) && (v.pmap || v.flip) ? ' vpromo' : '';
    if (art.length === 1) return `piece pc-${side}${art}${promoted}`;
    return `piece vpc-${side}-${art}${promoted}`;
  }

  // CSS class for an art name (aliases resolved)
  function artClass(art, side) {
    if (ALIAS[art]) art = ALIAS[art];
    return art.length === 1 ? `piece pc-${side}${art}` : `piece vpc-${side}-${art}`;
  }
  global.VPieces = { SHAPES, svg, apply, artFor, classFor, artClass, ART };
})(window);
