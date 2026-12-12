/*
 * opening-profiles.js — the "About this opening" overview shown before each opening course:
 * why it is played, what it sets up, the play style it supports, who it suits and how risky it is,
 * plus one or two key positions from the course line with arrows and square tags.
 *
 * frames[].ply = how many moves of the course line to play for the picture (default: the whole line).
 * Arrow colours: green = plan / good idea, red = threat or target, blue = line opened, orange = pressure.
 */
(function (global) {
  'use strict';
  const P = {
    italian: {
      why: 'Quick development, a bishop aimed at Black\'s weakest square (f7), then a slow build-up with c3 and d3 before the d4 break. One of the oldest and most natural openings.',
      sets: ['The c4 (later b3) bishop pressing on f7', 'A c3 + d3 pawn base that prepares d4 later', 'The Nbd2–f1–g3 knight route towards the kingside'],
      style: ['Classical', 'Positional', 'Slow build-up'], suits: 'Beginners and anyone who likes calm, understandable positions with a kingside attack later on.', risk: 1,
      frames: [{ arrows: [['b3', 'f7', 'red'], ['d3', 'd4', 'green'], ['d2', 'f1', 'green'], ['f1', 'g3', 'green']], tags: { f7: ['target', 'bad'], d4: ['break', 'good'], g3: ['route', 'info'] },
        text: 'The typical Italian setup: the bishop eyes f7, the knight heads for g3 via f1, and d3–d4 will open the center when White is ready.' }],
    },
    ruy: {
      why: 'White attacks the knight that defends e5 and builds a lasting, slowly growing advantage. Played by world champions for 150 years.',
      sets: ['Long-term pressure on e5', 'A big stable center with c3, h3 and d4', 'Slow kingside play with Nbd2–f1–g3'],
      style: ['Positional', 'Strategic', 'Long game'], suits: 'Players who enjoy manoeuvring and want an opening to keep for life.', risk: 1,
      frames: [{ ply: 5, arrows: [['b5', 'c6', 'red'], ['c6', 'e5', 'orange']], tags: { c6: ['defender', 'bad'], e5: ['pressure', 'bad'] },
        text: '3.Bb5: the bishop attacks the c6 knight, the piece that defends e5. Black\'s center is under pressure from move three.' },
      { arrows: [['d2', 'd4', 'green'], ['b3', 'f7', 'orange'], ['b1', 'd2', 'green']], tags: { d4: ['break', 'good'], h3: ['no ...Bg4', 'info'] },
        text: 'The main-line setup: c3 and h3 prepare d4 (h3 stops ...Bg4 pinning the f3 knight). White plays for a big center and a slow squeeze.' }],
    },
    scotch: {
      why: 'White breaks in the center on move three to get open, active play without the long theory of the Ruy Lopez.',
      sets: ['An early d4 that opens the center', 'A strong central knight on d4', 'Open diagonals for both bishops'],
      style: ['Open', 'Active', 'Low theory'], suits: 'Players who want open positions right away and clear plans.', risk: 1,
      frames: [{ arrows: [['c4', 'f7', 'red'], ['d4', 'f5', 'green'], ['d4', 'b5', 'green']], tags: { d4: ['central', 'good'], f7: ['target', 'bad'] },
        text: 'The knight on d4 controls the center and can jump to b5 or f5. The c4 bishop joins the pressure on f7.' }],
    },
    vienna: {
      why: 'Nc3 first keeps the f4 push in reserve. White gets a King\'s-Gambit-style kingside attack with a safer king.',
      sets: ['The f4 push that opens the f-file', 'A space-grabbing pawn on e5', 'Bd3 aiming at h7, then castling and Rf1'],
      style: ['Aggressive', 'Kingside attack', 'Flexible'], suits: 'Attacking players who want sharp play without the risks of a full gambit.', risk: 2,
      frames: [{ arrows: [['d3', 'h7', 'red'], ['c3', 'e4', 'orange'], ['e1', 'g1', 'green']], tags: { e5: ['space', 'good'], h7: ['target', 'bad'] },
        text: 'The e5 pawn cramps Black\'s kingside (no knight on f6), the bishop aims at h7, and after castling the rook lands on the open f-file.' }],
    },
    london: {
      why: 'The same setup against almost anything: quick to learn, very solid, and you rarely lose in the opening.',
      sets: ['A rock-solid pawn pyramid c3–d4–e3', 'The dark-squared bishop developed outside the chain', 'Ne5 and a kingside attack with Qf3 or h4 later'],
      style: ['Solid', 'System', 'Low theory'], suits: 'Busy players who want one reliable setup and to spend their time on the middlegame.', risk: 1,
      frames: [{ arrows: [['f3', 'e5', 'green'], ['d3', 'h7', 'red'], ['g3', 'c7', 'orange']], tags: { d4: ['pyramid', 'info'], e5: ['outpost', 'good'] },
        text: 'Pawns on c3, d4 and e3 make a wall. The bishops point at Black\'s kingside and queenside, and Ne5 is the typical next step.' }],
    },
    'qgd-w': {
      why: 'White offers a pawn that Black can\'t really keep, to pull Black\'s d-pawn away from the center. The classical path to a small, lasting edge.',
      sets: ['Pressure on d5 from c4 and Nc3', 'The Bg5 pin on the f6 knight', 'Later: Rc1 and play on the c-file (often a "minority attack")'],
      style: ['Classical', 'Positional', 'Strategic'], suits: 'Players who like strategic games and solid control of the center.', risk: 1,
      frames: [{ arrows: [['g5', 'f6', 'red'], ['c4', 'd5', 'orange'], ['c3', 'd5', 'orange'], ['c1', 'c6', 'blue']], tags: { d5: ['pressure', 'bad'], f6: ['pinned', 'bad'] },
        text: 'Three white pieces press on d5, the f6 knight is pinned, and the rook is already on the c-file waiting for it to open.' }],
    },
    'kings-gambit': {
      why: 'The romantic gambit: White gives the f-pawn to open the f-file and build a big center.',
      sets: ['A big pawn center with e4 and d4', 'The half-open f-file towards f7', 'Fast development and attacks on Black\'s king'],
      style: ['Gambit', 'Aggressive', 'Sharp'], suits: 'Fearless attackers who enjoy wild positions and are willing to learn some theory.', risk: 3,
      frames: [{ ply: 4, arrows: [['d2', 'd4', 'green'], ['c1', 'f4', 'green'], ['h1', 'f1', 'blue']], tags: { f4: ['gambit pawn', 'bad'], e4: ['center', 'good'] },
        text: 'After 2...exf4 White plays d4 for a full center and later wins the f4 pawn back (Bxf4). The f-file is half-open for the rook.' }],
    },
    evans: {
      why: 'White gives the b-pawn to gain time: c3 and d4 come with tempo against Black\'s bishop and build a big center.',
      sets: ['Tempo gains by chasing the bishop', 'A big center with c3 and d4', 'Rapid pressure on f7 and Black\'s uncastled king'],
      style: ['Gambit', 'Attacking', 'Open'], suits: 'Italian Game players who want more aggression.', risk: 2,
      frames: [{ ply: 7, arrows: [['b4', 'c5', 'red'], ['c2', 'c3', 'green'], ['d2', 'd4', 'green'], ['c4', 'f7', 'orange']], tags: { b4: ['gambit', 'info'] },
        text: '4.b4 offers a pawn. If Black takes, c3 and d4 follow with tempo on the bishop, and White\'s center rolls forward.' }],
    },
    morra: {
      why: 'White gives a pawn against the Sicilian to get fast development and open c- and d-files.',
      sets: ['A big lead in development', 'Open c- and d-files for White\'s rooks', 'Pressure on Black\'s d6 pawn and f7'],
      style: ['Gambit', 'Attacking', 'Anti-Sicilian'], suits: '1.e4 players who don\'t want to learn heavy Sicilian theory.', risk: 2,
      frames: [{ arrows: [['d1', 'd6', 'red'], ['c4', 'e6', 'orange'], ['c3', 'b5', 'green']], tags: { d6: ['target', 'bad'] },
        text: 'Every white piece is out. The rook stares down the open d-file at d6, and Nb5 or e5 can break in at the right moment.' }],
    },
    'sicilian-najdorf': {
      why: 'The most popular fighting defense: Black plays for a win with an unbalanced position from move one.',
      sets: ['Queenside counterattack with ...b5 and ...b4', 'The half-open c-file for Black\'s rooks', 'The freeing ...d5 break'],
      style: ['Sharp', 'Counterattacking', 'Theory-heavy'], suits: 'Ambitious players who want to play for a win with Black and enjoy studying.', risk: 3,
      frames: [{ arrows: [['b7', 'b5', 'green'], ['a8', 'c8', 'green'], ['c8', 'c3', 'orange'], ['d6', 'd5', 'green']], tags: { b5: ['expand', 'good'], d5: ['break', 'good'] },
        text: 'Black\'s plans: ...b5–b4 against the c3 knight, a rook to the c-file, and ...d5 to free the position. White castled long, so it is a race.' }],
    },
    'sicilian-dragon': {
      why: 'Black fianchettoes the bishop on the long diagonal and races White in attacks on opposite wings.',
      sets: ['The g7 bishop on the long diagonal towards b2', 'A rook on c8, with sacrifices on c3', 'A pawn-storm race: whoever attacks first wins'],
      style: ['Sharp', 'Attacking', 'Race'], suits: 'Players who love tactics and races to mate.', risk: 4,
      frames: [{ arrows: [['g7', 'b2', 'red'], ['c8', 'c3', 'orange'], ['b7', 'b5', 'green']], tags: { c3: ['...Rxc3!?', 'bad'], b2: ['target', 'bad'] },
        text: 'The Dragon bishop rakes the long diagonal at b2, next to White\'s king. ...Rxc3 sacrifices are a typical way to break through.' }],
    },
    french: {
      why: 'Black lets White take space, then attacks White\'s pawn chain from the side.',
      sets: ['Pressure on d4 with ...c5, ...Nc6 and ...Qb6', 'The ...f6 break against the e5 pawn', 'Queenside space and outposts'],
      style: ['Solid', 'Counterattacking', 'Strategic'], suits: 'Patient players who like closed positions and counterattacks.', risk: 2,
      frames: [{ arrows: [['b6', 'b2', 'red'], ['a5', 'b3', 'green'], ['f7', 'f6', 'green']], tags: { b3: ['outpost', 'good'], e5: ['chain', 'info'] },
        text: 'Black has locked the queenside with ...c4. The queen hits b2, the knight eyes b3, and ...f6 will strike at the head of White\'s pawn chain.' }],
    },
    caro: {
      why: 'A solid defense: Black develops the light-squared bishop before playing ...e6, so it never gets locked in.',
      sets: ['A sturdy pawn chain c6–d5–e6', 'A light-squared bishop developed early', 'A later ...c5 break and good endgames'],
      style: ['Solid', 'Positional', 'Endgame-friendly'], suits: 'Players who want safety with Black and like to outplay people later.', risk: 1,
      frames: [{ ply: 8, arrows: [['f5', 'e4', 'orange']], tags: { f5: ['active', 'good'], e7: ['...e6 next', 'info'] },
        text: '4...Bf5: the bishop comes out <b>before</b> ...e6 closes its diagonal. That is the whole idea of the Caro-Kann.' },
      { arrows: [['c6', 'c5', 'green'], ['g8', 'f6', 'green']], tags: { e6: ['solid', 'good'], h5: ['White space', 'info'] },
        text: 'Later Black plays ...Ngf6, castles and breaks with ...c5. Black\'s position has no weaknesses.' }],
    },
    scandi: {
      why: 'Black challenges e4 on move one and steers the game onto familiar paths.',
      sets: ['Quick development and a simple pawn structure', 'The a5 queen pinning and pressuring', 'A solid setup with ...c6, ...e6 and ...Bf5'],
      style: ['Direct', 'Solid', 'Low theory'], suits: 'Players who want their own setup against 1.e4 with little to memorise.', risk: 1,
      frames: [{ arrows: [['f8', 'b4', 'green'], ['b8', 'd7', 'green'], ['a5', 'c3', 'orange']], tags: { f5: ['active', 'good'] },
        text: 'Black has a Caro-Kann-like structure with an active bishop on f5. ...Bb4 and ...Nbd7 finish development.' }],
    },
    stafford: {
      why: 'A gambit full of traps against f2. Objectively dubious, but very dangerous in fast games.',
      sets: ['A bishop on c5 aiming at f2', 'A knight to g4 and the queen to h4 for quick attacks', '...h5 to support the knight on g4'],
      style: ['Gambit', 'Tricky', 'Trappy'], suits: 'Blitz players who like quick knockouts.', risk: 3,
      frames: [{ arrows: [['c5', 'f2', 'red'], ['f6', 'g4', 'orange'], ['d8', 'h4', 'orange']], tags: { f2: ['target', 'bad'], h5: ['hook', 'info'] },
        text: 'Everything points at f2: the bishop on c5, the knight jumping to g4, the queen to h4. The h5 pawn supports ...Ng4.' }],
    },
    slav: {
      why: 'Black supports d5 with the c-pawn, which keeps the c8 bishop free to develop.',
      sets: ['A solid center that doesn\'t lock in the bishop', 'The bishop out to f5 before ...e6', 'Counterplay with ...c5 or ...e5 later'],
      style: ['Solid', 'Classical', 'Positional'], suits: 'Players who want a reliable answer to 1.d4.', risk: 1,
      frames: [{ arrows: [['b4', 'c3', 'orange'], ['c6', 'c5', 'green']], tags: { f5: ['active', 'good'], b4: ['pin', 'info'] },
        text: 'The f5 bishop is outside the pawn chain, the b4 bishop pins the c3 knight, and Black can break with ...c5 later.' }],
    },
    kid: {
      why: 'Black lets White build a big center, then attacks it and White\'s king.',
      sets: ['The g7 bishop behind the e5 pawn', 'A kingside pawn storm with ...f5, ...f4 and ...g5', 'Races on opposite wings: Black attacks the king, White the queenside'],
      style: ['Dynamic', 'Attacking', 'Counterattacking'], suits: 'Attacking players who don\'t mind being under pressure for a while.', risk: 3,
      frames: [{ arrows: [['f5', 'f4', 'green'], ['g6', 'g5', 'green'], ['c4', 'c5', 'orange']], tags: { f4: ['storm', 'good'], c5: ['White\'s plan', 'info'] },
        text: 'The center is locked, so both sides attack where they have space: Black with ...f4 and ...g5 on the kingside, White with c5 on the queenside.' }],
    },
    benko: {
      why: 'Black gives a queenside pawn for long-lasting pressure on the open a- and b-files.',
      sets: ['Open a- and b-files for the rooks', 'The g7 bishop raking the long diagonal', 'Pressure that often lasts into the endgame'],
      style: ['Gambit', 'Positional', 'Long-term'], suits: 'Players who like pressure more than material.', risk: 2,
      frames: [{ arrows: [['a8', 'a2', 'orange'], ['f8', 'b8', 'green'], ['d8', 'a5', 'green'], ['g7', 'b2', 'red']], tags: { a2: ['pressure', 'bad'], b2: ['target', 'bad'] },
        text: 'Rooks on a8 and b8, the queen on a5 and the g7 bishop all aim at White\'s queenside. Black is a pawn down but White is tied up.' }],
    },
    alien: {
      why: 'A shock knight sacrifice against the Caro-Kann that drags Black\'s king out into the open.',
      sets: ['Black\'s king stuck on f7, unable to castle', 'Weak e6 and g6 squares', 'Checks with Bc4+, Ne5+ and Qf3'],
      style: ['Gambit', 'Tricky', 'Attacking'], suits: 'Blitz players who love surprise attacks. Avoid it in long games.', risk: 4,
      frames: [{ ply: 12, arrows: [['f1', 'c4', 'green'], ['g1', 'f3', 'green'], ['f3', 'e5', 'green']], tags: { f7: ['stuck', 'bad'], e6: ['weak', 'bad'] },
        text: 'After 6.Nxf7 Kxf7 White is a knight down, but Black\'s king can\'t castle. Bc4+, Nf3 and Ne5+ bring every piece with check or threat.' }],
    },
    martian: {
      why: 'Witty_Alien\'s second Caro-Kann shock: a knight lands on e6 to wreck Black\'s light squares.',
      sets: ['Broken black pawns after ...fxe6', 'Weak light squares around Black\'s king', 'A knight on e5 and the queen heading for h5'],
      style: ['Gambit', 'Tricky', 'Attacking'], suits: 'Blitz players who want an all-out attack against the Caro-Kann.', risk: 4,
      frames: [{ ply: 14, arrows: [['f3', 'e5', 'green'], ['d1', 'h5', 'orange'], ['f1', 'c4', 'green']], tags: { e6: ['weak', 'bad'], f7: ['hole', 'bad'] },
        text: 'After ...fxe6, Black\'s light squares are full of holes. Ne5, Bc4 and Qh5 all aim at e6, f7 and g6.' }],
    },
    icbm: {
      why: 'A trap-heavy gambit against the Scandinavian, made famous by GothamChess as the "ICBM".',
      sets: ['A knight on g5 eyeing f7', 'The d3 bishop aiming at g6', 'Queens facing each other on the d-file'],
      style: ['Gambit', 'Trappy', 'Fun'], suits: 'Players who want a surprise weapon against 1...d5 in fast games.', risk: 3,
      frames: [{ ply: 9, arrows: [['g5', 'f7', 'red'], ['d3', 'g6', 'orange'], ['d1', 'd8', 'blue']], tags: { f7: ['target', 'bad'], g6: ['missile', 'bad'] },
        text: 'Everything is ready: if Black plays ...h6, Nxf7 and Bg6+ open the d-file and the queens come off with White winning Black\'s.' }],
    },
    jerome: {
      why: 'For White it is a shock double sacrifice. For you as Black it is a chance to win quickly by taking everything and counterattacking.',
      sets: ['Accept both pieces', 'Give back the h8 rook if needed', 'Attack f2 with the queen and bishop'],
      style: ['Refutation', 'Counterattacking'], suits: 'Anyone who answers 1.e4 with 1...e5 and meets the Italian with ...Bc5.', risk: 1,
      frames: [{ ply: 14, arrows: [['c5', 'f2', 'red'], ['d8', 'h4', 'green']], tags: { h8: ['bait', 'info'], f2: ['target', 'bad'] },
        text: 'White wants the h8 rook. Let it go: while the queen is in the corner, ...Qh4 and ...Bc5 crash into f2.' }],
    },
    halloween: {
      why: 'A "scary" knight sacrifice in the quiet Four Knights Game, followed by pawns chasing Black\'s knights.',
      sets: ['A pawn center on d4 and e5 that kicks the knights back', 'A big lead in development', 'Pressure on f7 with Bc4 and Qf3'],
      style: ['Gambit', 'Aggressive', 'Shock'], suits: 'Players who want to surprise Four Knights players in fast games.', risk: 3,
      frames: [{ arrows: [['c4', 'f7', 'red'], ['f3', 'f7', 'red']], tags: { e5: ['space', 'good'], g8: ['kicked back', 'bad'] },
        text: 'Black is a piece up, but White\'s pawns have pushed both knights back and the bishop and queen both hit f7.' }],
    },
    'fishing-pole': {
      why: 'A cheeky trap in the Berlin Ruy Lopez: Black offers a knight, and if White takes it the h-file opens for a quick mate.',
      sets: ['A knight on g4 as bait', '...h5 to open the h-file', '...Qh4 with the h8 rook behind it'],
      style: ['Trap', 'Tricky', 'Fun'], suits: 'Blitz players who like to set traps. Not for serious games.', risk: 3,
      frames: [{ ply: 10, arrows: [['h8', 'h1', 'orange'], ['d8', 'h4', 'green']], tags: { g4: ['bait', 'info'], h5: ['hook', 'info'] },
        text: 'If White takes on g4, ...hxg4 opens the h-file for the h8 rook and the queen joins on h4.' }],
    },
    bongcloud: {
      why: 'A meme. The king walks up on move two, blocking its own pieces and giving up castling.',
      sets: ['Nothing good: blocked bishop and queen', 'A king in the center', 'A lesson in what not to do'],
      style: ['Joke', 'Meme'], suits: 'Laughs with friends, and learning why opening principles matter.', risk: 3,
      frames: [{ ply: 3, arrows: [['f1', 'e2', 'red'], ['d1', 'e2', 'red']], marks: { e2: 'bad' }, tags: { e2: ['king?!', 'bad'] },
        text: 'Ke2 blocks the f1 bishop and the queen, and the king can no longer castle. Every opening principle, broken in one move.' }],
    },
  };
  global.OpeningProfiles = P;
})(typeof window !== 'undefined' ? window : globalThis);
