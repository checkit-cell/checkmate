/*
 * openings.js — real opening theory: names (with ECO codes), move orders,
 * and short explanations for the opening library.
 *
 * Used for: naming the opening during a game, marking "Book" moves in the
 * game review, letting bots play known theory, and the Learn > Openings course.
 *
 * Each entry: { eco, name, moves (SAN), group, gambit?, desc?, ideas? }
 * Entries with a desc appear in the opening library.
 */
(function (global) {
  'use strict';

  const E4E5 = 'Open Games (1.e4 e5)', SIC = 'Sicilian Defense', FR = 'French Defense', CK = 'Caro-Kann Defense',
    OE4 = 'Other replies to 1.e4', QG = "Queen's Gambit", IND = 'Indian Defenses', OD4 = 'Other 1.d4 openings', FL = 'Flank openings';

  const LINES = [
    // ---------------- first moves ----------------
    { eco: 'B00', name: "King's Pawn Opening", moves: 'e4', group: OE4 },
    { eco: 'A40', name: "Queen's Pawn Opening", moves: 'd4', group: OD4 },
    { eco: 'A10', name: 'English Opening', moves: 'c4', group: FL,
      desc: 'White grabs space on the queenside and controls d5 from the side instead of occupying the center with pawns. It is flexible and often transposes into d4 openings.',
      ideas: ['Fianchetto the king\'s bishop with g3 and Bg2 to pressure the long diagonal.', 'Use Nc3 and the c-pawn to fight for d5.', 'Expand on the queenside with a3, b4 and Rb1.'] },
    { eco: 'A04', name: 'Zukertort Opening', moves: 'Nf3', group: FL },
    { eco: 'A02', name: "Bird's Opening", moves: 'f4', group: FL,
      desc: 'White controls e5 with the f-pawn, aiming for a kind of reversed Dutch Defense. It leads to unbalanced, attacking positions.',
      ideas: ['Develop with Nf3, e3, Be2 or b3 and Bb2 to aim at e5.', 'Watch out for From\'s Gambit (1...e5), which targets the weakened king.'] },
    { eco: 'A00', name: 'Polish Opening', moves: 'b4', group: FL },
    { eco: 'A01', name: 'Nimzo-Larsen Attack', moves: 'b3', group: FL },
    { eco: 'A00', name: 'Grob Opening', moves: 'g4', group: FL },
    { eco: 'A00', name: 'Hungarian Opening', moves: 'g3', group: FL },
    { eco: 'A00', name: "Van't Kruijs Opening", moves: 'e3', group: FL },
    { eco: 'A00', name: 'Mieses Opening', moves: 'd3', group: FL },
    { eco: 'A00', name: 'Amar Opening', moves: 'Nh3', group: FL },
    { eco: 'A00', name: 'Saragossa Opening', moves: 'c3', group: FL },
    { eco: 'A00', name: 'Clemenz Opening', moves: 'h3', group: FL },

    // ---------------- 1.e4 e5 ----------------
    { eco: 'C20', name: "King's Pawn Game", moves: 'e4 e5', group: E4E5 },
    { eco: 'C20', name: "King's Pawn Game: Wayward Queen Attack", moves: 'e4 e5 Qh5', group: E4E5 },
    { eco: 'C20', name: "King's Pawn Game: Napoleon Attack", moves: 'e4 e5 Qf3', group: E4E5 },
    { eco: 'C20', name: "King's Pawn Game: Bongcloud Attack", moves: 'e4 e5 Ke2', group: E4E5,
      desc: 'The internet\'s favorite joke opening. The king walks up on move two, blocking its own pieces and giving up castling. Hikaru Nakamura made it a meme, and Carlsen played it against him in a real event.',
      ideas: ['Black should open the center with ...d5 and develop quickly.', 'For White, the lesson is what not to do: develop, control the center and castle.'] },
    { eco: 'C40', name: "King's Knight Opening", moves: 'e4 e5 Nf3', group: E4E5 },
    { eco: 'C60', name: 'Ruy Lopez', moves: 'e4 e5 Nf3 Nc6 Bb5', group: E4E5,
      desc: 'Also called the Spanish Game, one of the oldest and most respected openings. White attacks the knight that defends e5, building long-term pressure rather than a quick attack.',
      ideas: ['Castle quickly and play c3 and d4 to build a big pawn center.', 'The bishop often retreats to a4 and b3, eyeing f7.', 'Black usually answers with ...a6 (the Morphy Defense) to ask the bishop where it is going.'] },
    { eco: 'C65', name: 'Ruy Lopez: Berlin Defense', moves: 'e4 e5 Nf3 Nc6 Bb5 Nf6', group: E4E5,
      desc: 'Black counterattacks e4 instead of defending e5. Famous for its solidity: Kramnik used it to beat Kasparov for the 2000 world title.',
      ideas: ['After 4.O-O Nxe4 5.d4 Nd6 6.Bxc6 dxc6 7.dxe5 Nf5 8.Qxd8+ Kxd8, the queens are off early: the "Berlin Wall" endgame.', 'Black gives up castling rights but has the two bishops and a very solid position.'] },
    { eco: 'C67', name: 'Ruy Lopez: Berlin Defense, Berlin Wall', moves: 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8', group: E4E5 },
    { eco: 'C68', name: 'Ruy Lopez: Exchange Variation', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6', group: E4E5,
      desc: 'White gives up the bishop pair to damage Black\'s pawns. Fischer used it with great success.',
      ideas: ['After ...dxc6 White has a healthy 4-vs-3 kingside majority, Black has doubled c-pawns.', 'White aims for an endgame where the extra kingside pawn can make a passed pawn.'] },
    { eco: 'C70', name: 'Ruy Lopez: Morphy Defense', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4', group: E4E5 },
    { eco: 'C78', name: 'Ruy Lopez: Morphy Defense', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O', group: E4E5 },
    { eco: 'C84', name: 'Ruy Lopez: Closed', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7', group: E4E5 },
    { eco: 'C88', name: 'Ruy Lopez: Closed', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3', group: E4E5 },
    { eco: 'C92', name: 'Ruy Lopez: Closed, Main Line', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3', group: E4E5 },
    { eco: 'C89', name: 'Ruy Lopez: Marshall Attack', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d5', group: E4E5, gambit: true,
      desc: 'A famous pawn sacrifice by Frank Marshall. Black gives up the d-pawn for a fast attack against White\'s king.',
      ideas: ['After 9.exd5 Nxd5 10.Nxe5 Nxe5 11.Rxe5, Black brings pieces to the kingside with ...c6, ...Bd6 and ...Qh4.', 'White is a pawn up but must defend accurately for many moves.'] },
    { eco: 'C80', name: 'Ruy Lopez: Open', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Nxe4', group: E4E5 },
    { eco: 'C63', name: 'Ruy Lopez: Schliemann Defense', moves: 'e4 e5 Nf3 Nc6 Bb5 f5', group: E4E5, gambit: true,
      desc: 'Also called the Jaenisch Gambit. Black strikes at e4 immediately with the f-pawn, like a King\'s Gambit with colors reversed.',
      ideas: ['Black wants open lines against White\'s king.', 'The main answer 4.Nc3 fights for e4 and keeps the position under control.'] },
    { eco: 'C64', name: 'Ruy Lopez: Classical Variation', moves: 'e4 e5 Nf3 Nc6 Bb5 Bc5', group: E4E5 },
    { eco: 'C61', name: "Ruy Lopez: Bird's Defense", moves: 'e4 e5 Nf3 Nc6 Bb5 Nd4', group: E4E5 },
    { eco: 'C62', name: 'Ruy Lopez: Steinitz Defense', moves: 'e4 e5 Nf3 Nc6 Bb5 d6', group: E4E5 },
    { eco: 'C71', name: "Ruy Lopez: Noah's Ark Trap", moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 d6 d4 b5 Bb3 Nxd4 Nxd4 exd4 Qxd4 c5', group: E4E5 },
    { eco: 'C50', name: 'Italian Game', moves: 'e4 e5 Nf3 Nc6 Bc4', group: E4E5,
      desc: 'One of the most natural openings: White develops quickly and aims the bishop at f7, the weakest square in Black\'s camp.',
      ideas: ['Follow the opening principles: control the center, develop knights and bishops, castle early.', 'Modern players often go for a slow build-up with c3, d3, O-O, Re1 and Nbd2-f1-g3.', 'Black\'s main replies are 3...Bc5 (Giuoco Piano) and 3...Nf6 (Two Knights Defense).'] },
    { eco: 'C50', name: 'Italian Game: Giuoco Piano', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5', group: E4E5,
      desc: '"The quiet game" in Italian. Both sides develop bishops to their most active squares, aiming at f7 and f2.',
      ideas: ['4.c3 prepares d4 to take over the center.', '4.d3 (the Giuoco Pianissimo) keeps things slow and maneuvering.', '4.b4 is the aggressive Evans Gambit.'] },
    { eco: 'C53', name: 'Italian Game: Classical Variation', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3', group: E4E5 },
    { eco: 'C50', name: 'Italian Game: Giuoco Pianissimo', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 d3', group: E4E5 },
    { eco: 'C51', name: 'Italian Game: Evans Gambit', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4', group: E4E5, gambit: true,
      desc: 'Invented by Captain William Evans around 1827. White gives a pawn to gain time for c3 and d4 and a fast attack.',
      ideas: ['After 4...Bxb4 5.c3, White hits the bishop and prepares d4 with tempo.', 'White\'s pieces flood toward Black\'s king while Black\'s pieces are still undeveloped.'] },
    { eco: 'C52', name: 'Italian Game: Evans Gambit Accepted', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3', group: E4E5, gambit: true },
    { eco: 'C55', name: 'Italian Game: Two Knights Defense', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6', group: E4E5,
      desc: 'Black counterattacks e4 at once. This invites the sharp 4.Ng5 lines where both sides must know their moves.',
      ideas: ['4.Ng5 attacks f7 twice; Black usually answers 4...d5.', 'After 5.exd5, the safe move is 5...Na5. 5...Nxd5? allows the Fried Liver Attack with 6.Nxf7!'] },
    { eco: 'C58', name: 'Italian Game: Two Knights Defense, Knight Attack', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5', group: E4E5 },
    { eco: 'C59', name: 'Italian Game: Two Knights Defense, Polerio Defense', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5', group: E4E5 },
    { eco: 'C57', name: 'Italian Game: Two Knights Defense, Fried Liver Attack', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7', group: E4E5,
      desc: 'White sacrifices a knight on f7 to drag Black\'s king into the open. A classic attacking line every player should know.',
      ideas: ['After 6...Kxf7 7.Qf3+ Ke6 8.Nc3, White piles up on the pinned d5 knight.', 'Black\'s king stays stuck in the middle of the board.', 'To avoid it, Black plays 5...Na5 instead of 5...Nxd5.'] },
    { eco: 'C57', name: 'Italian Game: Two Knights Defense, Traxler Counterattack', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 Bc5', group: E4E5, gambit: true,
      desc: 'Black ignores the threat on f7 and counterattacks f2 with wild complications.',
      ideas: ['After 5.Nxf7 Bxf2+! Black\'s pieces swarm White\'s king.', 'Very sharp: both kings come under fire.'] },
    { eco: 'C50', name: 'Italian Game: Hungarian Defense', moves: 'e4 e5 Nf3 Nc6 Bc4 Be7', group: E4E5 },
    { eco: 'C50', name: 'Italian Game: Blackburne Shilling Gambit', moves: 'e4 e5 Nf3 Nc6 Bc4 Nd4', group: E4E5, gambit: true,
      desc: 'A trappy, objectively dubious line. If White greedily takes on e5, Black can win quickly.',
      ideas: ['4.Nxe5? Qg5! attacks the knight and g2 at the same time.', 'After 5.Nxf7?? Qxg2 6.Rf1 Qxe4+ 7.Be2 Nf3# is a smothered-style mate.', 'The calm 4.Nxd4 or 4.O-O leaves White better.'] },
    { eco: 'C44', name: 'Scotch Game', moves: 'e4 e5 Nf3 Nc6 d4', group: E4E5,
      desc: 'White opens the center right away. Garry Kasparov revived it at the top level in the 1990s.',
      ideas: ['After 3...exd4 4.Nxd4 White has a free, active position and pressure on d-file.', 'Black usually hits back with 4...Bc5 or 4...Nf6.'] },
    { eco: 'C45', name: 'Scotch Game', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4', group: E4E5 },
    { eco: 'C45', name: 'Scotch Game: Classical Variation', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5', group: E4E5 },
    { eco: 'C45', name: 'Scotch Game: Schmidt Variation', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6', group: E4E5 },
    { eco: 'C44', name: 'Scotch Gambit', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Bc4', group: E4E5, gambit: true,
      desc: 'Instead of taking back on d4, White develops the bishop toward f7 and plays for quick development.',
      ideas: ['Often transposes to Two Knights lines after ...Nf6.', 'White aims for e5 and fast piece activity.'] },
    { eco: 'C44', name: 'Scotch Game: Göring Gambit', moves: 'e4 e5 Nf3 Nc6 d4 exd4 c3', group: E4E5, gambit: true,
      desc: 'A Scotch where White offers a pawn (or two) for rapid development, similar in spirit to the Danish Gambit.',
      ideas: ['After 4...dxc3 5.Nxc3, White has a big lead in development for the pawn.', 'Black can decline safely with 4...d5.'] },
    { eco: 'C46', name: 'Three Knights Opening', moves: 'e4 e5 Nf3 Nc6 Nc3', group: E4E5 },
    { eco: 'C47', name: 'Four Knights Game', moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6', group: E4E5,
      desc: 'A symmetrical, classical opening where all four knights come out first. Solid and easy to learn.',
      ideas: ['4.Bb5 (Spanish Four Knights) and 4.d4 (Scotch Four Knights) are the main tries.', 'Good for practising the principles: knights before bishops, castle early.'] },
    { eco: 'C48', name: 'Four Knights Game: Spanish Variation', moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5', group: E4E5 },
    { eco: 'C47', name: 'Four Knights Game: Scotch Variation', moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6 d4', group: E4E5 },
    { eco: 'C44', name: 'Ponziani Opening', moves: 'e4 e5 Nf3 Nc6 c3', group: E4E5 },
    { eco: 'C42', name: "Petrov's Defense", moves: 'e4 e5 Nf3 Nf6', group: E4E5,
      desc: 'Also called the Russian Game. Black copies White\'s attack on the center pawn. Extremely solid and a favorite of top players looking for safety.',
      ideas: ['After 3.Nxe5, Black must not copy with 3...Nxe4?: 4.Qe2! wins material. The right move is 3...d6 first.', 'Leads to symmetrical, balanced positions.'] },
    { eco: 'C42', name: "Petrov's Defense: Classical Attack", moves: 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4', group: E4E5 },
    { eco: 'C42', name: "Petrov's Defense: Stafford Gambit", moves: 'e4 e5 Nf3 Nf6 Nxe5 Nc6', group: E4E5, gambit: true,
      desc: 'A tricky online favorite. Black gives a pawn and sets many traps, though correct play leaves White better.',
      ideas: ['After 4.Nxc6 dxc6, Black develops fast with ...Bc5 and ...Ng4 ideas against f2.', 'White should play calmly with d3 and avoid greedy grabs.'] },
    { eco: 'C41', name: 'Philidor Defense', moves: 'e4 e5 Nf3 d6', group: E4E5,
      desc: 'Named after the 18th-century master François-André Danican Philidor. Black defends e5 with a pawn, keeping a solid but slightly passive position.',
      ideas: ['Black often aims for ...Nf6, ...Nbd7, ...Be7 and ...c6 (the Hanham setup).', 'White gets easy development and more space.'] },
    { eco: 'C41', name: "Philidor Defense: Légal's Trap", moves: 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6', group: E4E5 },
    { eco: 'C40', name: 'Latvian Gambit', moves: 'e4 e5 Nf3 f5', group: E4E5, gambit: true,
      desc: 'A very aggressive and risky counter-gambit. Black hits e4 at once, accepting weaknesses around the king.',
      ideas: ['3.Nxe5 is the main answer, threatening Qh5+ ideas.', 'Played mostly for surprise value.'] },
    { eco: 'C40', name: 'Elephant Gambit', moves: 'e4 e5 Nf3 d5', group: E4E5, gambit: true },
    { eco: 'C40', name: 'Damiano Defense', moves: 'e4 e5 Nf3 f6', group: E4E5 },
    { eco: 'C30', name: "King's Gambit", moves: 'e4 e5 f4', group: E4E5, gambit: true,
      desc: 'The great romantic opening of the 19th century. White sacrifices the f-pawn to open the f-file and build a huge center.',
      ideas: ['If 2...exf4, White plays Nf3 to stop ...Qh4+, then d4 and Bxf4.', 'White\'s king is a bit exposed, so play must be energetic.', 'Black can decline with 2...Bc5 or counter-gambit with 2...d5 (Falkbeer).'] },
    { eco: 'C33', name: "King's Gambit Accepted", moves: 'e4 e5 f4 exf4', group: E4E5, gambit: true },
    { eco: 'C34', name: "King's Gambit Accepted: Fischer Defense", moves: 'e4 e5 f4 exf4 Nf3 d6', group: E4E5, gambit: true },
    { eco: 'C33', name: "King's Gambit Accepted: Bishop's Gambit", moves: 'e4 e5 f4 exf4 Bc4', group: E4E5, gambit: true },
    { eco: 'C39', name: "King's Gambit Accepted: Kieseritzky Gambit", moves: 'e4 e5 f4 exf4 Nf3 g5 h4 g4 Ne5', group: E4E5, gambit: true },
    { eco: 'C37', name: "King's Gambit Accepted: Muzio Gambit", moves: 'e4 e5 f4 exf4 Nf3 g5 Bc4 g4 O-O', group: E4E5, gambit: true },
    { eco: 'C30', name: "King's Gambit Declined: Classical Variation", moves: 'e4 e5 f4 Bc5', group: E4E5 },
    { eco: 'C31', name: "King's Gambit Declined: Falkbeer Countergambit", moves: 'e4 e5 f4 d5', group: E4E5, gambit: true },
    { eco: 'C25', name: 'Vienna Game', moves: 'e4 e5 Nc3', group: E4E5,
      desc: 'White develops the queen\'s knight first, keeping the option of a later f4 push (the Vienna Gambit).',
      ideas: ['2...Nf6 3.f4 is the Vienna Gambit.', '2...Nf6 3.Bc4 Nxe4! leads to the wild Frankenstein-Dracula Variation.'] },
    { eco: 'C29', name: 'Vienna Gambit', moves: 'e4 e5 Nc3 Nf6 f4', group: E4E5, gambit: true },
    { eco: 'C27', name: 'Vienna Game: Frankenstein-Dracula Variation', moves: 'e4 e5 Nc3 Nf6 Bc4 Nxe4 Qh5 Nd6 Bb3 Nc6 Nb5 g6 Qf3 f5 Qd5 Qe7 Nxc7+ Kd8 Nxa8 b6', group: E4E5 },
    { eco: 'C23', name: "Bishop's Opening", moves: 'e4 e5 Bc4', group: E4E5 },
    { eco: 'C21', name: 'Center Game', moves: 'e4 e5 d4 exd4 Qxd4', group: E4E5 },
    { eco: 'C21', name: 'Danish Gambit', moves: 'e4 e5 d4 exd4 c3', group: E4E5, gambit: true,
      desc: 'White offers up to two pawns for two powerful bishops aimed at Black\'s king.',
      ideas: ['After 3...dxc3 4.Bc4 cxb2 5.Bxb2, White\'s bishops on c4 and b2 rake the board.', 'Black can return material with an early ...d5 to catch up in development.'] },
    { eco: 'C21', name: 'Danish Gambit Accepted', moves: 'e4 e5 d4 exd4 c3 dxc3 Bc4 cxb2 Bxb2', group: E4E5, gambit: true },

    // ---------------- Sicilian ----------------
    { eco: 'B20', name: 'Sicilian Defense', moves: 'e4 c5', group: SIC,
      desc: 'The most popular reply to 1.e4 at every level. Black fights for d4 from the side and creates an unbalanced position with chances for both sides.',
      ideas: ['After 2.Nf3 and 3.d4 cxd4 4.Nxd4 (the Open Sicilian), Black has a central pawn majority and the half-open c-file.', 'White often attacks on the kingside while Black counterattacks on the queenside.', 'Main systems: Najdorf, Dragon, Scheveningen, Sveshnikov, Taimanov.'] },
    { eco: 'B27', name: 'Sicilian Defense', moves: 'e4 c5 Nf3', group: SIC },
    { eco: 'B54', name: 'Sicilian Defense: Open', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4', group: SIC },
    { eco: 'B90', name: 'Sicilian Defense: Najdorf Variation', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6', group: SIC,
      desc: 'The most famous Sicilian, played by Fischer and Kasparov. The little move ...a6 keeps White\'s pieces off b5 and prepares ...e5 or ...b5.',
      ideas: ['Black is flexible: ...e5 grabs space, ...e6 builds a Scheveningen-style center.', 'White tries the sharp 6.Bg5, 6.Be3 (English Attack) or the quiet 6.Be2.'] },
    { eco: 'B70', name: 'Sicilian Defense: Dragon Variation', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6', group: SIC,
      desc: 'Black fianchettoes the bishop to g7, where it breathes fire down the long diagonal like a dragon.',
      ideas: ['Black attacks on the queenside with ...Rc8, ...Ne5-c4 and sometimes the exchange sacrifice ...Rxc3.', 'White\'s main weapon is the Yugoslav Attack: Be3, f3, Qd2, O-O-O and a pawn storm with h4-h5.'] },
    { eco: 'B76', name: 'Sicilian Defense: Dragon, Yugoslav Attack', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3', group: SIC },
    { eco: 'B80', name: 'Sicilian Defense: Scheveningen Variation', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6', group: SIC },
    { eco: 'B56', name: 'Sicilian Defense: Classical Variation', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6', group: SIC },
    { eco: 'B33', name: 'Sicilian Defense: Sveshnikov Variation', moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5', group: SIC,
      desc: 'Black accepts a hole on d5 and a backward d-pawn in return for active pieces and tempo. A favorite of Magnus Carlsen.',
      ideas: ['After 6.Ndb5 d6 7.Bg5 a6 8.Na3 b5, Black chases White\'s pieces.', 'The fight revolves around the d5 square.'] },
    { eco: 'B32', name: 'Sicilian Defense: Kalashnikov Variation', moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 e5 Nb5 d6', group: SIC },
    { eco: 'B35', name: 'Sicilian Defense: Accelerated Dragon', moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6', group: SIC },
    { eco: 'B40', name: 'Sicilian Defense: French Variation', moves: 'e4 c5 Nf3 e6', group: SIC },
    { eco: 'B44', name: 'Sicilian Defense: Taimanov Variation', moves: 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6', group: SIC },
    { eco: 'B42', name: 'Sicilian Defense: Kan Variation', moves: 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6', group: SIC },
    { eco: 'B22', name: 'Sicilian Defense: Alapin Variation', moves: 'e4 c5 c3', group: SIC,
      desc: 'White prepares d4 so that, after an exchange, a pawn can recapture and keep a full center. A popular way to avoid heavy Sicilian theory.',
      ideas: ['Black\'s best replies are 2...Nf6 (attacking e4) and 2...d5.', 'Positions are calmer than the Open Sicilian.'] },
    { eco: 'B23', name: 'Sicilian Defense: Closed', moves: 'e4 c5 Nc3', group: SIC },
    { eco: 'B23', name: 'Sicilian Defense: Grand Prix Attack', moves: 'e4 c5 Nc3 Nc6 f4', group: SIC },
    { eco: 'B21', name: 'Sicilian Defense: Smith-Morra Gambit', moves: 'e4 c5 d4 cxd4 c3', group: SIC, gambit: true,
      desc: 'White gives a pawn for quick development and open lines, a dangerous weapon at club level.',
      ideas: ['After 3...dxc3 4.Nxc3, White develops with Nf3, Bc4, O-O, Qe2 and Rd1.', 'Black must be careful: in the Siberian Trap it is White who gets mated if he is careless, and many traps exist on both sides.'] },
    { eco: 'B21', name: 'Sicilian Defense: Smith-Morra Gambit Accepted', moves: 'e4 c5 d4 cxd4 c3 dxc3 Nxc3', group: SIC, gambit: true },
    { eco: 'B51', name: 'Sicilian Defense: Moscow Variation', moves: 'e4 c5 Nf3 d6 Bb5+', group: SIC },
    { eco: 'B30', name: 'Sicilian Defense: Rossolimo Variation', moves: 'e4 c5 Nf3 Nc6 Bb5', group: SIC },
    { eco: 'B20', name: 'Sicilian Defense: Wing Gambit', moves: 'e4 c5 b4', group: SIC, gambit: true },
    { eco: 'B20', name: 'Sicilian Defense: Bowdler Attack', moves: 'e4 c5 Bc4', group: SIC },

    // ---------------- French ----------------
    { eco: 'C00', name: 'French Defense', moves: 'e4 e6', group: FR,
      desc: 'Black prepares ...d5 with a solid pawn chain. Solid and strategic: Black accepts a cramped position to counterattack White\'s center.',
      ideas: ['Black\'s problem piece is the light-squared bishop on c8, blocked by the e6 pawn.', 'Black strikes at the White center with ...c5 and ...f6.'] },
    { eco: 'C01', name: 'French Defense: Exchange Variation', moves: 'e4 e6 d4 d5 exd5', group: FR },
    { eco: 'C02', name: 'French Defense: Advance Variation', moves: 'e4 e6 d4 d5 e5', group: FR,
      desc: 'White grabs space with e5 and locks the center. The battle is about the pawn chain d4-e5.',
      ideas: ['Black attacks the base of the chain with ...c5, ...Nc6 and ...Qb6 against d4.', 'White supports d4 with c3 and Nf3.'] },
    { eco: 'C03', name: 'French Defense: Tarrasch Variation', moves: 'e4 e6 d4 d5 Nd2', group: FR },
    { eco: 'C10', name: 'French Defense: Rubinstein Variation', moves: 'e4 e6 d4 d5 Nc3 dxe4', group: FR },
    { eco: 'C11', name: 'French Defense: Classical Variation', moves: 'e4 e6 d4 d5 Nc3 Nf6', group: FR },
    { eco: 'C15', name: 'French Defense: Winawer Variation', moves: 'e4 e6 d4 d5 Nc3 Bb4', group: FR,
      desc: 'Black pins the knight and is ready to give up the bishop to double White\'s pawns. Very sharp and double-edged.',
      ideas: ['Main line: 4.e5 c5 5.a3 Bxc3+ 6.bxc3.', 'White gets the bishop pair and dark-square chances; Black targets the weak c-pawns.'] },

    // ---------------- Caro-Kann ----------------
    { eco: 'B10', name: 'Caro-Kann Defense', moves: 'e4 c6', group: CK,
      desc: 'Like the French, Black prepares ...d5, but keeps the light-squared bishop free to come out to f5 or g4. Known for being solid and reliable.',
      ideas: ['Black\'s structure is very healthy, so endgames are often good for Black.', 'Main lines: Classical (4...Bf5), Advance (3.e5) and Exchange/Panov.'] },
    { eco: 'B12', name: 'Caro-Kann Defense: Advance Variation', moves: 'e4 c6 d4 d5 e5', group: CK },
    { eco: 'B13', name: 'Caro-Kann Defense: Exchange Variation', moves: 'e4 c6 d4 d5 exd5 cxd5', group: CK },
    { eco: 'B14', name: 'Caro-Kann Defense: Panov Attack', moves: 'e4 c6 d4 d5 exd5 cxd5 c4', group: CK },
    { eco: 'B18', name: 'Caro-Kann Defense: Classical Variation', moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5', group: CK },
    { eco: 'B17', name: 'Caro-Kann Defense: Karpov Variation', moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7', group: CK },
    { eco: 'B11', name: 'Caro-Kann Defense: Two Knights Attack', moves: 'e4 c6 Nc3 d5 Nf3', group: CK },

    // ---------------- other 1.e4 ----------------
    { eco: 'B01', name: 'Scandinavian Defense', moves: 'e4 d5', group: OE4,
      desc: 'Black challenges e4 immediately. After 2.exd5 Qxd5 the queen comes out early but Black gets a simple, solid position.',
      ideas: ['3.Nc3 gains time on the queen; the main retreat is 3...Qa5.', '2...Nf6 (the Modern Variation) recaptures with the knight instead.'] },
    { eco: 'B01', name: 'Scandinavian Defense: Main Line', moves: 'e4 d5 exd5 Qxd5 Nc3 Qa5', group: OE4 },
    { eco: 'B01', name: 'Scandinavian Defense: Modern Variation', moves: 'e4 d5 exd5 Nf6', group: OE4 },
    { eco: 'B02', name: 'Alekhine Defense', moves: 'e4 Nf6', group: OE4,
      desc: 'Black provokes White\'s pawns forward, planning to attack them later. Named after world champion Alexander Alekhine.',
      ideas: ['2.e5 Nd5 3.d4 d6 and Black hits the pawn center.', 'The Four Pawns Attack (c4 and f4) tries to punish Black directly.'] },
    { eco: 'B03', name: 'Alekhine Defense: Four Pawns Attack', moves: 'e4 Nf6 e5 Nd5 d4 d6 c4 Nb6 f4', group: OE4 },
    { eco: 'B07', name: 'Pirc Defense', moves: 'e4 d6 d4 Nf6 Nc3 g6', group: OE4,
      desc: 'A hypermodern defense: Black lets White build a center and plans to undermine it later with ...e5 or ...c5.',
      ideas: ['Black fianchettoes on g7 and castles quickly.', 'White can attack with the Austrian Attack (f4) or the 150 Attack (Be3, Qd2).'] },
    { eco: 'B06', name: 'Modern Defense', moves: 'e4 g6', group: OE4 },
    { eco: 'B00', name: 'Owen Defense', moves: 'e4 b6', group: OE4 },
    { eco: 'B00', name: 'Nimzowitsch Defense', moves: 'e4 Nc6', group: OE4 },
    { eco: 'B15', name: 'Caro-Kann Defense: Smothered Mate Trap', moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7 Qe2 Ngf6', group: CK },

    // ---------------- 1.d4 d5 ----------------
    { eco: 'D00', name: "Queen's Pawn Game", moves: 'd4 d5', group: QG },
    { eco: 'D06', name: "Queen's Gambit", moves: 'd4 d5 c4', group: QG, gambit: true,
      desc: 'White offers the c-pawn to lure Black\'s d-pawn away from the center. It is not a true gambit: White can usually win the pawn back.',
      ideas: ['If 2...dxc4, White plays e3 and Bxc4, getting a strong center.', '2...e6 (Declined) and 2...c6 (Slav) keep a pawn on d5.'] },
    { eco: 'D20', name: "Queen's Gambit Accepted", moves: 'd4 d5 c4 dxc4', group: QG },
    { eco: 'D30', name: "Queen's Gambit Declined", moves: 'd4 d5 c4 e6', group: QG,
      desc: 'Black supports d5 with ...e6, a rock-solid classical setup used in countless world championship matches.',
      ideas: ['Black\'s challenge is developing the light-squared bishop.', 'Black frees the position with ...c5 or ...e5 at the right moment.'] },
    { eco: 'D35', name: "Queen's Gambit Declined: Exchange Variation", moves: 'd4 d5 c4 e6 Nc3 Nf6 cxd5 exd5', group: QG },
    { eco: 'D63', name: "Queen's Gambit Declined: Orthodox Defense", moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7', group: QG },
    { eco: 'D52', name: "Queen's Gambit Declined: Cambridge Springs Defense", moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 e3 c6 Nf3 Qa5', group: QG },
    { eco: 'D51', name: "Queen's Gambit Declined: Elephant Trap", moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 cxd5 exd5 Nxd5', group: QG },
    { eco: 'D32', name: "Queen's Gambit Declined: Tarrasch Defense", moves: 'd4 d5 c4 e6 Nc3 c5', group: QG },
    { eco: 'D10', name: 'Slav Defense', moves: 'd4 d5 c4 c6', group: QG,
      desc: 'Black supports d5 with the c-pawn, keeping the c8 bishop free to develop to f5 or g4.',
      ideas: ['Black can take on c4 and hold the pawn with ...b5 in some lines.', 'With ...e6 it becomes the Semi-Slav, a sharp and rich defense.'] },
    { eco: 'D43', name: 'Semi-Slav Defense', moves: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6', group: QG },
    { eco: 'D08', name: "Queen's Gambit Declined: Albin Countergambit", moves: 'd4 d5 c4 e5', group: QG, gambit: true,
      desc: 'Black answers the gambit with a gambit, sacrificing the e-pawn for a cramping pawn on d4.',
      ideas: ['After 3.dxe5 d4, the d4 pawn is a thorn in White\'s side.', 'Watch out for the Lasker Trap: 4.e3? Bb4+ 5.Bd2 dxe3! 6.Bxb4?? exf2+ 7.Ke2 fxg1=N+!'] },
    { eco: 'D08', name: "Queen's Gambit Declined: Albin Countergambit, Lasker Trap", moves: 'd4 d5 c4 e5 dxe5 d4 e3 Bb4+ Bd2 dxe3 Bxb4', group: QG },
    { eco: 'D07', name: "Queen's Gambit Declined: Chigorin Defense", moves: 'd4 d5 c4 Nc6', group: QG },
    { eco: 'D00', name: 'Blackmar-Diemer Gambit', moves: 'd4 d5 e4', group: OD4, gambit: true,
      desc: 'White sacrifices the e-pawn (and often the f-pawn) for fast development and attacking chances against the king.',
      ideas: ['After 2...dxe4 3.Nc3 Nf6 4.f3, White opens the f-file.', 'White aims for Bc4, Qe1-h4 and kingside attacks.'] },
    { eco: 'D00', name: 'Blackmar-Diemer Gambit', moves: 'd4 d5 e4 dxe4 Nc3 Nf6 f3', group: OD4, gambit: true },
    { eco: 'D02', name: 'London System', moves: 'd4 d5 Bf4', group: OD4,
      desc: 'A system opening: White sets up the same structure (d4, Bf4, e3, Nf3, c3, Bd3, Nbd2) against almost anything. Easy to learn and very solid.',
      ideas: ['The bishop goes out to f4 before e3 locks it in.', 'A common plan is Ne5 with f4, or a kingside attack after Black castles.'] },
    { eco: 'D02', name: "Queen's Pawn Game: London System", moves: 'd4 d5 Nf3 Nf6 Bf4', group: OD4 },
    { eco: 'A48', name: 'London System', moves: 'd4 Nf6 Nf3 g6 Bf4', group: OD4 },
    { eco: 'D05', name: 'Colle System', moves: 'd4 d5 Nf3 Nf6 e3 e6 Bd3', group: OD4 },
    { eco: 'D01', name: 'Richter-Veresov Attack', moves: 'd4 Nf6 Nc3 d5 Bg5', group: OD4 },

    // ---------------- Indian defenses ----------------
    { eco: 'A45', name: 'Indian Defense', moves: 'd4 Nf6', group: IND },
    { eco: 'A45', name: 'Trompowsky Attack', moves: 'd4 Nf6 Bg5', group: OD4 },
    { eco: 'E20', name: 'Nimzo-Indian Defense', moves: 'd4 Nf6 c4 e6 Nc3 Bb4', group: IND,
      desc: 'Named after Aron Nimzowitsch. Black pins the knight to stop e4 and is happy to give the bishop for the knight to damage White\'s pawns.',
      ideas: ['Black fights for the e4 square with pieces rather than pawns.', 'Main tries for White: 4.Qc2, 4.e3 (Rubinstein) and 4.a3 (Sämisch).'] },
    { eco: 'E12', name: "Queen's Indian Defense", moves: 'd4 Nf6 c4 e6 Nf3 b6', group: IND },
    { eco: 'E11', name: 'Bogo-Indian Defense', moves: 'd4 Nf6 c4 e6 Nf3 Bb4+', group: IND },
    { eco: 'E00', name: 'Catalan Opening', moves: 'd4 Nf6 c4 e6 g3', group: IND,
      desc: 'A Queen\'s Gambit combined with a kingside fianchetto. The g2 bishop puts long-term pressure on Black\'s queenside.',
      ideas: ['White often gives the c4 pawn temporarily, winning it back with Qa4 or Qc2.', 'A favorite of Kramnik and Carlsen.'] },
    { eco: 'E60', name: "King's Indian Defense", moves: 'd4 Nf6 c4 g6', group: IND,
      desc: 'A fighting defense: Black lets White build a big center, then attacks it, often with a kingside pawn storm. Fischer and Kasparov played it.',
      ideas: ['Black fianchettoes on g7, castles, and plays ...d6 and ...e5.', 'In the main lines White attacks on the queenside, Black on the kingside with ...f5-f4.'] },
    { eco: 'E61', name: "King's Indian Defense", moves: 'd4 Nf6 c4 g6 Nc3 Bg7', group: IND },
    { eco: 'E90', name: "King's Indian Defense: Normal Variation", moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3', group: IND },
    { eco: 'E97', name: "King's Indian Defense: Classical Variation", moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6', group: IND },
    { eco: 'E80', name: "King's Indian Defense: Sämisch Variation", moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3', group: IND },
    { eco: 'D80', name: 'Grünfeld Defense', moves: 'd4 Nf6 c4 g6 Nc3 d5', group: IND,
      desc: 'Black lets White build a big pawn center and then attacks it with pieces and ...c5. Very dynamic.',
      ideas: ['Exchange Variation: 4.cxd5 Nxd5 5.e4 Nxc3 6.bxc3 gives White a huge center.', 'Black hits back with ...Bg7, ...c5 and ...Nc6 against d4.'] },
    { eco: 'D85', name: 'Grünfeld Defense: Exchange Variation', moves: 'd4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3', group: IND },
    { eco: 'A56', name: 'Benoni Defense', moves: 'd4 Nf6 c4 c5 d5', group: IND },
    { eco: 'A60', name: 'Benoni Defense: Modern Variation', moves: 'd4 Nf6 c4 c5 d5 e6', group: IND },
    { eco: 'A57', name: 'Benko Gambit', moves: 'd4 Nf6 c4 c5 d5 b5', group: IND, gambit: true,
      desc: 'Black sacrifices a queenside pawn for long-term pressure on the a- and b-files.',
      ideas: ['After 4.cxb5 a6 5.bxa6 Bxa6, Black\'s rooks use the open files.', 'The fianchettoed bishop on g7 adds pressure on the long diagonal.'] },
    { eco: 'A51', name: 'Budapest Gambit', moves: 'd4 Nf6 c4 e5', group: IND, gambit: true,
      desc: 'Black offers the e-pawn to get active pieces quickly. The knight goes to g4 to win the pawn back.',
      ideas: ['After 3.dxe5 Ng4, Black attacks e5 with ...Nc6 and ...Bb4+.', 'Watch for the Kieninger Trap: 4.Nf3 Nc6 5.Bf4 Bb4+ 6.Nbd2 Qe7 7.a3 Ngxe5 8.axb4?? Nd3#.'] },
    { eco: 'A52', name: 'Budapest Gambit', moves: 'd4 Nf6 c4 e5 dxe5 Ng4', group: IND, gambit: true },
    { eco: 'A52', name: 'Budapest Gambit: Kieninger Trap', moves: 'd4 Nf6 c4 e5 dxe5 Ng4 Nf3 Nc6 Bf4 Bb4+ Nbd2 Qe7 a3 Ngxe5 axb4', group: IND },
    { eco: 'A80', name: 'Dutch Defense', moves: 'd4 f5', group: OD4,
      desc: 'Black controls e4 with the f-pawn and aims for kingside play. Unbalanced and ambitious.',
      ideas: ['Setups: Leningrad (...g6, ...Bg7) and Stonewall (...e6, ...d5, ...c6).', 'White can try the Staunton Gambit (2.e4) to punish it.'] },
    { eco: 'A87', name: 'Dutch Defense: Leningrad Variation', moves: 'd4 f5 c4 Nf6 g3 g6 Bg2 Bg7', group: OD4 },
    { eco: 'A90', name: 'Dutch Defense: Stonewall Variation', moves: 'd4 f5 c4 Nf6 g3 e6 Bg2 d5', group: OD4 },
    { eco: 'A82', name: 'Dutch Defense: Staunton Gambit', moves: 'd4 f5 e4', group: OD4, gambit: true },
    { eco: 'A40', name: 'Englund Gambit', moves: 'd4 e5', group: OD4, gambit: true,
      desc: 'A dubious but tricky gambit. Black gives a pawn hoping White falls into a trap.',
      ideas: ['The Englund Trap: 2.dxe5 Nc6 3.Nf3 Qe7 4.Bf4? Qb4+ 5.Bd2 Qxb2 6.Bc3? Bb4! wins.', 'White is better with calm development.'] },
    { eco: 'A43', name: 'Old Benoni Defense', moves: 'd4 c5', group: OD4 },

    // ---------------- flank ----------------
    { eco: 'A20', name: "English Opening: King's English Variation", moves: 'c4 e5', group: FL },
    { eco: 'A30', name: 'English Opening: Symmetrical Variation', moves: 'c4 c5', group: FL },
    { eco: 'A15', name: 'English Opening: Anglo-Indian Defense', moves: 'c4 Nf6', group: FL },
    { eco: 'A07', name: "King's Indian Attack", moves: 'Nf3 d5 g3', group: FL,
      desc: 'A system where White sets up Nf3, g3, Bg2, O-O, d3 and later e4. Bobby Fischer used it often.',
      ideas: ['White plays e4-e5 to cramp Black and then attacks on the kingside.', 'Works against the French, Sicilian and Caro-Kann setups.'] },
    { eco: 'A09', name: 'Réti Opening', moves: 'Nf3 d5 c4', group: FL },
    { eco: 'A02', name: "Bird's Opening: From's Gambit", moves: 'f4 e5', group: FL, gambit: true },
    // ---------------- modern & streamer gambits ----------------
    { eco: 'B15', name: 'Caro-Kann Defense: Alien Gambit', moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Ng5 h6 Nxf7', group: CK, gambit: true,
      desc: 'A knight sacrifice on f7 popularized online by CM Volen Dyulgerov (Witty_Alien). Black\'s king loses the right to castle and gets stuck in the open.',
      ideas: ['White follows with Nf3, Bc4+, O-O, Re1 and Ne5+ to keep checking.', 'Black is better with calm defense. Avoid it with 5...Bf5 or 5...e6 instead of 5...h6.'] },
    { eco: 'B18', name: 'Caro-Kann Defense: Martian Gambit', moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng5 Bg6 N1f3 h6 Ne6', group: CK, gambit: true,
      desc: 'Witty_Alien\'s other Caro-Kann gambit: the knight lands on e6 to wreck Black\'s light squares after ...fxe6.',
      ideas: ['After 7...fxe6 8.Ne5, the best defense is 8...Bf5.', 'Beware 8...Bh7? 9.Qh5+ g6 10.Nxg6, which wins material back with a strong attack.'] },
    { eco: 'A06', name: 'Tennison Gambit', moves: 'e4 d5 Nf3 dxe4 Ng5', group: OE4, gambit: true,
      desc: 'White gives the e-pawn against the Scandinavian and chases it with the knight. It is objectively dubious but full of traps.',
      ideas: ['3...e5 is Black\'s most solid answer.', 'Watch out for the knight sacrifice on f7.'] },
    { eco: 'A06', name: 'Tennison Gambit: ICBM Variation', moves: 'e4 d5 Nf3 dxe4 Ng5 Nf6 d3 exd3 Bxd3 h6 Nxf7 Kxf7 Bg6+ Kxg6 Qxd8', group: OE4, gambit: true,
      desc: 'The "Intercontinental Ballistic Missile" trap made famous by GothamChess: after ...h6, Nxf7 and Bg6+ open the d-file and win Black\'s queen.',
      ideas: ['The trap only works after ...h6. Black should play ...Nc6 or ...e5 instead.'] },
    { eco: 'C50', name: 'Italian Game: Jerome Gambit', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 Bxf7+ Kxf7 Nxe5+ Nxe5', group: E4E5, gambit: true,
      desc: 'A 19th-century double sacrifice on f7 and e5, now a streamer favorite. It is unsound: Black should take everything and counter-attack.',
      ideas: ['After 6.Qh5+ g6 7.Qxe5 d6 8.Qxh8 Qh4!, Black\'s attack on f2 is crushing (Blackburne, 1884).'] },
    { eco: 'C47', name: 'Four Knights Game: Halloween Gambit', moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6 Nxe5 Nxe5 d4', group: E4E5, gambit: true,
      desc: 'White gives a knight for a pawn in the normally quiet Four Knights, then chases Black\'s knights with d4 and e5.',
      ideas: ['5...Ng6 6.e5 Ng8 7.Bc4 aims straight at f7.', 'The strongest antidote is 5...Nc6 6.d5 Bb4!, pinning the c3 knight.'] },
    { eco: 'C65', name: 'Ruy Lopez: Berlin Defense, Fishing Pole', moves: 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Ng4 h3 h5', group: E4E5, gambit: true,
      desc: 'Black offers a knight on g4. If White takes with hxg4, the h-file opens and ...Qh4 leads to a fast mate.',
      ideas: ['6.hxg4? hxg4 7.Ne1 Qh4 and mate is coming down the h-file.', 'White should simply ignore the knight with 6.d4 or 6.Bxc6.'] },
  ];

  // ---------- build position index ----------
  let C = null;
  const byKey = new Map();     // position key -> { eco, name } (deepest name reaching it)
  const next = new Map();      // position key -> Map(uci -> weight)
  const library = [];          // entries with descriptions

  const posKey = fen => fen.split(' ').slice(0, 4).join(' ');

  function parseSan(pos, san) {
    const clean = san.replace(/[+#!?]/g, '');
    const legal = pos.legalMoves();
    for (const m of legal) if (pos.san(m, legal).replace(/[+#]/g, '') === clean) return m;
    return 0;
  }

  function build(api) {
    C = api;
    const bad = [];
    LINES.forEach(line => {
      const pos = new C.Position();
      const ucis = [];
      const tokens = line.moves.split(/\s+/);
      let ok = true;
      for (let i = 0; i < tokens.length; i++) {
        const before = posKey(pos.fen());
        const m = parseSan(pos, tokens[i]);
        if (!m) { bad.push(line.name + ' @ ' + tokens[i]); ok = false; break; }
        const u = C.moveToUci(m);
        ucis.push(u);
        if (!next.has(before)) next.set(before, new Map());
        const nx = next.get(before);
        nx.set(u, (nx.get(u) || 0) + 1);
        pos.make(m);
        const k = posKey(pos.fen());
        const cur = byKey.get(k);
        // name each position after the shortest line that ends there, else the line passing through
        if (i === tokens.length - 1) {
          if (!cur || cur.end > tokens.length || !cur.exact) byKey.set(k, { eco: line.eco, name: line.name, end: tokens.length, exact: true });
        } else if (!cur) byKey.set(k, { eco: line.eco, name: line.name, end: tokens.length, exact: false, partial: true });
      }
      line.uci = ok ? ucis : null;
      if (ok && line.desc) library.push(line);
    });
    // partial matches should fall back to the parent's name, so remove "through" names
    for (const [k, v] of byKey) if (v.partial) byKey.delete(k);
    if (bad.length && typeof console !== 'undefined') console.warn('Opening lines with illegal moves:', bad);
    return bad;
  }

  // name of the opening for a game (list of uci moves from the standard start)
  function identify(startFen, ucis) {
    if (!C) return null;
    if (startFen && posKey(startFen) !== posKey(C.START_FEN)) return null;
    const pos = new C.Position();
    let found = null, bookPly = 0;
    for (let i = 0; i < ucis.length; i++) {
      const m = pos.uciToMove(ucis[i]);
      if (!m) break;
      pos.make(m);
      const k = posKey(pos.fen());
      if (!next.has(k) && !byKey.has(k)) { if (i - bookPly > 2) break; continue; }
      bookPly = i + 1;
      if (byKey.has(k)) found = Object.assign({ ply: i + 1 }, byKey.get(k));
    }
    return found;
  }

  // is the position after this move part of known theory?
  function isBookPosition(fen) { const k = posKey(fen); return byKey.has(k) || next.has(k); }

  // book continuations from a position: [{ uci, weight }]
  function bookMoves(fen) {
    const nx = next.get(posKey(fen));
    if (!nx) return [];
    return [...nx.entries()].map(([uci, weight]) => ({ uci, weight }));
  }

  global.Openings = { LINES, build, identify, isBookPosition, bookMoves, library, parseSan, posKey };
})(typeof window !== 'undefined' ? window : globalThis);
