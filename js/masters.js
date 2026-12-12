/*
 * masters.js — "Play like the greats": courses on the principles behind famous players' styles.
 *
 * Each master has a short course: who they were, the principles of their style (each shown on a board),
 * then exercises. Exercise types:
 *   find      a hand-made position: play the move that fits the principle (the engine also accepts
 *             any other move that is just as good)
 *   classify  tap a category (worker / lazy / traitor) for each highlighted piece
 *   puzzle    a real-game position from the puzzle set (sacrifices, short combinations)
 *   prophy    prophylaxis: a real-game position where the opponent has a strong idea; stop it
 *   book      opening theory: play the main-line move in a real opening
 *
 * Every hand-made position was checked with the engine (see /tmp/gb/ex.js in the build notes).
 */
(function () {
  'use strict';
  const C = window.Chess;
  const { h } = VGUI;
  const FILES = 'abcdefgh';
  const sqName = s => FILES[s & 7] + (8 - (s >> 3));
  const sqIdx = n => (8 - +n[1]) * 8 + FILES.indexOf(n[0]);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const later = fn => setTimeout(() => { if (V) fn(); }, 30);
  const strip = s => s.replace(/[+#!?]/g, '');

  const STYLES = { positional: 'Positional', attack: 'Attacking', defence: 'Defensive', endgame: 'Endgames', openings: 'Openings & preparation' };

  // ------------------------------------------------------------------ the masters
  const MASTERS = [
    {
      id: 'capablanca', name: 'José Raúl Capablanca', short: 'Capablanca', initials: 'JC', hue: 205,
      title: 'World Champion 1921–1927', styles: ['positional', 'endgame'],
      tagline: 'Clear, simple chess. Short, exact calculation, easy trades and won endgames.',
      steps: [
        { page: 'Who was Capablanca?', intro: true, text: [
          'The Cuban champion was famous for games that looked <b>effortless</b>. He rarely went into long, messy calculations. He picked the clear move, traded into endgames he understood, and won them. His book <i>Chess Fundamentals</i> (1921) teaches the same approach.'],
          glance: { for: 'Players who like clear, logical positions and want to convert more won games.',
            do: ['Trade pieces when you are ahead', 'Walk your king to the center in endgames', 'Calculate only forcing moves, 2 or 3 moves deep', 'Give every quiet move a purpose'],
            unique: 'You don\'t win with brilliance. You make the game so simple that your small advantages decide it.' } },
        { page: 'Simplify when you are ahead', fen: '3r2k1/5pp1/7p/3q4/4Q3/2B4P/PP3PP1/R5K1 w - - 0 1',
          frames: [
            { marks: { c3: 'good' }, tags: { c3: ['+3', 'good'] }, text: '<b>Count first.</b> White has queen, rook and bishop. Black has queen and rook. White is a bishop up.' },
            { arrows: [['d5', 'a2', 'red'], ['d5', 'd1', 'red']], tags: { a2: ['target', 'bad'] }, text: 'While the queens stay on, Black still has <b>threats</b>: the queen eyes the a2 pawn and checks on your back rank. The queen is Black\'s only real chance.' },
            { moves: 'Qxd5 Rxd5', text: '<b>Qxd5 Rxd5.</b> One trade, and every Black threat is gone.' },
            { moves: 'Qxd5 Rxd5', arrows: [['g1', 'f1', 'green'], ['f1', 'e2', 'green'], ['b2', 'b4', 'green'], ['a2', 'a4', 'green']], text: 'Now the plan is easy: <b>king to the center</b>, queenside pawns forward, the extra bishop supports them. Black has nothing to attack.' },
          ],
          why: 'Your extra piece is a bigger share of a smaller army. A bishop up with nine pieces each is a small edge; a bishop up with two pieces each is usually a win. Trades also remove the pieces your opponent needs to cause trouble.',
          look: 'Trade <b>pieces</b>, not pawns: pawns are what you will promote. Trade off your opponent\'s most active piece first.' },
        { page: 'In the endgame, the king fights', fen: '6k1/pp3ppp/8/8/4P3/1P6/P4PPP/6K1 w - - 0 1',
          frames: [
            { marks: { g1: 'bad' }, tags: { g1: ['idle', 'bad'] }, text: 'The queens are gone, so there is no mating attack to fear. A king sitting on g1 now wastes a whole piece.' },
            { moves: 'Kf1 Kf8 Ke2 Ke7 Kd3 Kd6 Kc4', marks: { c4: 'good' }, tags: { c4: ['active', 'good'] }, arrows: [['c4', 'b5', 'green'], ['c4', 'd5', 'green']],
              text: '<b>Kf1, Ke2, Kd3, Kc4.</b> Four moves later the king stands in the middle, controls b5 and d5, and supports your pawns.' },
            { moves: 'Kf1 Kf8 Ke2 Ke7 Kd3 Kd6 Kc4', arrows: [['b3', 'b5', 'green'], ['b5', 'b8', 'green']], tags: { b8: ['queen', 'good'] },
              text: 'Next comes b4–b5 to make a passed pawn, with the king right behind it. Black\'s king can\'t stop that pawn and guard the kingside at the same time.' },
          ],
          why: 'With little material left, nothing can mate the king, so it becomes a strong fighting piece. In pawn endgames the side whose king reaches the center first usually wins.',
          look: 'As soon as the queens come off, count: whose king gets to the center first?' },
        { page: 'Calculate short and exact', fen: 'r3k2r/pp1b1ppp/4p3/1N6/8/8/PPP2PPP/3RK2R w Kkq - 0 1',
          frames: [
            { arrows: [['b5', 'c7', 'green'], ['b5', 'd6', 'green'], ['d1', 'd7', 'orange']], tags: { c7: ['1', 'info'], d6: ['2', 'info'], d7: ['3', 'info'] },
              text: '<b>Step 1: list only forcing moves.</b> Checks first (1 and 2), then captures (3). Ignore everything else for now.' },
            { moves: 'Nc7+', arrows: [['c7', 'e8', 'red'], ['c7', 'a8', 'red']], tags: { e8: ['check', 'bad'], a8: ['hit', 'bad'] },
              text: '<b>Step 2: follow each one, 2 or 3 moves deep.</b> Nc7+ checks the king and attacks the a8 rook at once: a fork.' },
            { moves: 'Nc7+ Ke7 Nxa8 Rxa8', tags: { a8: ['White +2', 'good'] },
              text: '<b>Step 3: judge the end position.</b> Black must move the king, White takes the rook, and after ...Rxa8 White has won a rook for a knight. Clear, short, done.' },
          ],
          why: 'Forcing moves leave your opponent only a few replies, so you can calculate them exactly. Two moves seen perfectly beat ten moves guessed.',
          look: 'Stop calculating when you reach a position you can judge, like "I am up material and nothing of mine hangs."' },
        { page: 'Every move has a purpose', fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/4P3/2N2N2/PPPP1PPP/R1BQKB1R w KQkq - 4 4',
          frames: [
            { arrows: [['f1', 'c4', 'green'], ['f1', 'b5', 'green'], ['h2', 'h3', 'red']], tags: { h3: ['?', 'bad'], c4: ['develops', 'good'] },
              text: 'Compare: Bc4 or Bb5 bring a new piece into play. h3 does nothing for White\'s plan.' },
            { moves: 'g4', marks: { f4: 'bad', h4: 'bad' }, arrows: [['f6', 'g4', 'red']], tags: { f4: ['hole', 'bad'], h4: ['hole', 'bad'] },
              text: 'Pawn moves can\'t be taken back. After g4, the f4 and h4 squares can never be guarded by a pawn again, and the g4 pawn itself is hanging.' },
          ],
          why: 'Each pawn move leaves weak squares behind it. Capablanca kept his pawns healthy, so his pieces always had safe squares and his opponent\'s pieces had none.',
          look: 'Before any quiet move, ask: which piece gets better, or which of their weaknesses does this hit?' },
        { ex: 'find', fen: '3r2k1/5pp1/7p/3q4/4Q3/2B4P/PP3PP1/R5K1 w - - 0 1', good: ['Qxd5'], prompt: 'You are a bishop up. Play the Capablanca move.',
          hint: 'What happens to Black\'s chances if the queens come off?', why: 'Trading queens kills all of Black\'s counterplay. A bishop up with no queens is an easy win.' },
        { ex: 'find', fen: '6k1/pp3ppp/8/8/4P3/1P6/P4PPP/6K1 w - - 0 1', good: ['Kf1'], prompt: 'A pawn up in a pawn endgame. What is your first job?',
          hint: 'Which of your pieces is doing nothing at all right now?', why: 'The king heads for the center (Kf1, Ke2, Kd3). In pawn endgames the active king decides the game.' },
        { ex: 'find', fen: 'r3k2r/pp1b1ppp/4p3/1N6/8/8/PPP2PPP/3RK2R w Kkq - 0 1', good: ['Nc7+'], prompt: 'Look at checks first. Find the short, clean win.',
          hint: 'A knight check can attack two things at once.', why: 'Nc7+ forks the king and the a8 rook. Two moves deep, nothing to go wrong: that is the Capablanca way.' },
        { ex: 'puzzle', theme: 'short', prompt: 'A real game. Calculate a short, forcing line and play the first move.' },
        { ex: 'puzzle', theme: 'short', prompt: 'Another real game. Checks, captures, threats: find the clear win.' },
      ],
      practice: [['Play a bot', 'bot'], ['Board vision drills', 'vision']],
    },
    {
      id: 'fischer', name: 'Bobby Fischer', short: 'Fischer', initials: 'BF', hue: 25,
      title: 'World Champion 1972–1975', styles: ['positional', 'openings'],
      tagline: 'Every piece working, deep opening preparation and crystal-clear technique.',
      steps: [
        { page: 'Who was Bobby Fischer?', intro: true, text: [
          'The American champion beat Boris Spassky in Reykjavík in 1972. He prepared his openings more deeply than anyone of his time, called 1.e4 "best by test", and played with rare clarity: <b>every piece had a job</b>. He also invented Fischer Random (Chess960), which you can play in Variants.'],
          glance: { for: 'Players who want active pieces and clear plans, and like to know their openings well.',
            do: ['Sort your pieces into workers, lazy pieces and traitors', 'Fix traitors first, then wake up lazy pieces', 'Put rooks on open files and the 7th rank', 'Learn your openings with the reasons'],
            unique: 'A simple checklist for every quiet position: you always know which piece to improve next.' } },
        { page: 'Workers, lazy pieces and traitors', fen: 'r1bq1rk1/pp3ppp/2n1pn2/3p4/2PP4/2PB4/P2NQPPP/R1B2RK1 w - - 0 1',
          frames: [
            { text: 'A popular coaching method, usually credited to the Soviet chess school, sorts every piece into three groups. Fischer\'s games show it beautifully: he kept turning idle pieces into working ones. Let\'s sort White\'s pieces.' },
            { marks: { d3: 'good' }, arrows: [['d3', 'h7', 'green']], tags: { d3: ['worker', 'good'] }, text: '<b>Workers</b> help the plan. The d3 bishop aims straight at h7, next to Black\'s king.' },
            { marks: { c1: 'hint', a1: 'hint' }, tags: { c1: ['lazy', 'info'], a1: ['lazy', 'info'] }, text: '<b>Lazy pieces</b> do nothing. The c1 bishop can\'t move at all, and the a1 rook has no open file.' },
            { marks: { d2: 'bad', c1: 'hint' }, arrows: [['c1', 'd2', 'red']], tags: { d2: ['traitor', 'bad'] }, text: 'A <b>traitor</b> does nothing <i>and</i> blocks a friend: the d2 knight stands on the c1 bishop\'s only diagonal.' },
            { moves: 'Nf3', marks: { f3: 'good' }, arrows: [['f3', 'e5', 'green'], ['f3', 'g5', 'green'], ['c1', 'g5', 'green'], ['c1', 'a3', 'green']], tags: { f3: ['worker', 'good'], c1: ['free', 'good'] },
              text: '<b>One move, Nf3:</b> the knight joins the play (eyeing e5 and g5) and the c1 bishop is free. Two pieces improved with one move.' },
          ],
          why: 'Your position is only as strong as the pieces actually taking part. A traitor costs you two pieces at once, which is why fixing it gives the biggest gain.',
          look: 'In every quiet position, find your worst piece. If it is blocking another piece, move it first.' },
        { page: 'Rooks to open files and the 7th rank', fen: '2r3k1/pp3ppp/8/8/8/7P/PP3PP1/3R2K1 w - - 0 1',
          frames: [
            { arrows: [['d1', 'd7', 'green']], marks: { h3: 'good' }, tags: { d4: ['open', 'info'], h3: ['air', 'good'] },
              text: 'The d-file is <b>open</b>: no pawns on it. A rook can travel all the way to d7. The h3 pawn gives the king "air", so the back rank is safe while the rook is away.' },
            { moves: 'Rd7', arrows: [['d7', 'b7', 'red'], ['d7', 'f7', 'red']], tags: { b7: ['hit', 'bad'], f7: ['hit', 'bad'] },
              text: 'On the 7th rank the rook attacks pawns <b>from the side</b>, where other pawns can\'t protect them. b7 and f7 are both attacked.' },
            { moves: 'Rd7 b6 Rxa7', tags: { a7: ['+1', 'good'] }, text: 'If Black saves b7 by pushing ...b6, Rxa7 just takes the next pawn. And the rook keeps Black\'s king locked on the back rank.' },
          ],
          why: 'Pawns start on the 2nd and 7th ranks, so a rook there attacks them where they are weakest. It also cuts off the enemy king.',
          look: 'Open files first, then the 7th rank. Check your own back rank before the rook leaves it.' },
        { page: 'Know your openings, and why', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
          frames: [
            { moves: 'e4', arrows: [['e4', 'd5', 'green'], ['e4', 'f5', 'green'], ['f1', 'b5', 'blue'], ['d1', 'h5', 'blue']], tags: { e4: ['center', 'good'] },
              text: '1.e4, Fischer\'s favourite. Know <b>why</b> it works: the pawn grabs central squares (green) and opens lines for the bishop and queen (blue).' },
          ],
          why: 'Moves you memorise without the reason are forgotten the moment your opponent leaves the book. Plans you understand still work.',
          look: 'For each opening move you learn, say in one sentence what it does. Our Opening courses do this for every move.' },
        { ex: 'classify', fen: 'r1bq1rk1/pp3ppp/2n1pn2/3p4/2PP4/2PB4/P2NQPPP/R1B2RK1 w - - 0 1',
          pieces: [['d3', 'worker', 'The d3 bishop aims at h7 and Black\'s king. It is working.'],
            ['d2', 'traitor', 'The d2 knight sits in front of the c1 bishop: it does nothing and blocks a friend.'],
            ['c1', 'lazy', 'The c1 bishop can\'t move at all. It isn\'t blocking anything, so it is lazy, not a traitor.'],
            ['a1', 'lazy', 'The a1 rook is still in the corner with no open file. Lazy.']],
          prompt: 'Sort White\'s pieces. Tap a category for each highlighted piece.' },
        { ex: 'find', fen: 'r1bq1rk1/pp3ppp/2n1pn2/3p4/2PP4/2PB4/P2NQPPP/R1B2RK1 w - - 0 1', good: ['Nf3', 'Nb3'], prompt: 'Now fix the traitor.',
          hint: 'Which piece is standing in front of another one?', why: 'The knight leaves d2, starts working, and the c1 bishop can finally come out.' },
        { ex: 'find', fen: '2r3k1/pp3ppp/8/8/8/7P/PP3PP1/3R2K1 w - - 0 1', good: ['Rd7'], prompt: 'Put your rook to work.',
          hint: 'Which rank is the best place for a rook in an endgame?', why: 'Rd7 reaches the 7th rank and attacks b7 and f7 at the same time.' },
      ],
      practice: [['Drill: your worst piece', 'think:worst'], ['Opening courses', 'courses']],
    },
    {
      id: 'tal', name: 'Mikhail Tal', short: 'Tal', initials: 'MT', hue: 355,
      title: 'World Champion 1960–1961', styles: ['attack'],
      tagline: 'The magician: sacrifices, initiative and problems the opponent can\'t solve.',
      steps: [
        { page: 'Who was Mikhail Tal?', intro: true, text: [
          'Known as the "Magician from Riga", Tal became World Champion at 23 with a style nobody had seen: he gave away material to rip open the position and <b>drown his opponents in complications</b>.'],
          glance: { for: 'Players who love attacking the king and don\'t mind being material down for it.',
            do: ['Count attackers against defenders near the king', 'Sacrifice to open lines towards the king', 'Calculate every check and capture before you sacrifice'],
            unique: 'You trade material for time and activity. Your opponent has to find the only good moves while you just keep attacking.' } },
        { page: 'Initiative beats material', fen: 'r1bq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 1',
          frames: [
            { marks: { d3: 'good', f3: 'good', d1: 'good' }, arrows: [['d3', 'h7', 'green'], ['f3', 'g5', 'green'], ['d1', 'h5', 'green']],
              tags: { d3: ['A', 'good'], f3: ['A', 'good'], d1: ['A', 'good'] }, text: '<b>Count the attackers</b>: pieces that can reach Black\'s king quickly. White has three: the d3 bishop, the f3 knight and the queen.' },
            { marks: { f6: 'bad', h7: 'bad' }, arrows: [['e5', 'f6', 'red']], tags: { f6: ['no knight', 'bad'], g8: ['D', 'info'] },
              text: '<b>Count the defenders.</b> Black\'s best defender, a knight on f6, is kept away by the e5 pawn. Black\'s king is almost alone.' },
          ],
          why: 'The <b>initiative</b> means you are the one making threats. While your opponent answers them, they can\'t carry out their own plans. Three attackers against one defender is when material stops mattering.',
          look: 'Attackers near the king outnumber defenders? That is when to look for a sacrifice.' },
        { page: 'Open lines to the king: the Greek gift', fen: 'r1bq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 1',
          frames: [
            { arrows: [['d3', 'h7', 'red']], tags: { h7: ['target', 'bad'] }, text: 'The classic sacrifice. The bishop takes on h7 with check.' },
            { moves: 'Bxh7+ Kxh7', arrows: [['f3', 'g5', 'green']], tags: { h7: ['pulled out', 'bad'] }, text: '<b>Bxh7+ Kxh7.</b> White is a piece down, but the king has been dragged out of its shelter.' },
            { moves: 'Bxh7+ Kxh7 Ng5+ Kg8', arrows: [['d1', 'h5', 'green']], tags: { g5: ['check', 'good'] }, text: '<b>Ng5+</b> forces the king back with check, and the queen\'s path to h5 is now open.' },
            { moves: 'Bxh7+ Kxh7 Ng5+ Kg8 Qh5', arrows: [['h5', 'h7', 'red'], ['g5', 'h7', 'red']], marks: { h7: 'bad' }, tags: { h7: ['mate!', 'bad'] },
              text: '<b>Qh5</b> threatens Qh7 mate, with two pieces hitting h7. Black must give back material, and White\'s attack goes on.' },
          ],
          why: 'A sacrifice is an investment: you pay material, and you get time (checks) and open lines. It works because every White move is a threat, so Black never gets a free move to defend.',
          look: 'Bishop aiming at h7, a knight that can reach g5, a queen that can reach h5, and no black knight on f6.' },
        { page: 'Calculate the forcing moves', text: [
          'Tal\'s sacrifices worked because he saw the <b>forcing</b> replies. Checks and captures leave the opponent very few choices, so you can calculate them.',
          'Before you sacrifice, ask: after my sacrifice, what are <b>their</b> checks, captures and threats? If you can\'t answer, the sacrifice is a gamble.'] },
        { ex: 'find', fen: 'r1bq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 1', good: ['Bxh7+'], prompt: 'All the ingredients are there. Strike!',
          hint: 'Bishop on d3, knight ready for g5, queen ready for h5.', why: 'Bxh7+ Kxh7 Ng5+ is the Greek gift. Black\'s king is dragged into the open and White\'s pieces arrive with tempo.' },
        { ex: 'puzzle', theme: 'sacrifice', prompt: 'A real game. Find the sacrifice that breaks through.' },
        { ex: 'puzzle', theme: 'sacrifice', prompt: 'Another one. Give material to get at the king.' },
        { ex: 'puzzle', theme: 'sacrifice', prompt: 'One more. Be brave, but calculate the checks and captures.' },
      ],
      practice: [['Puzzles', 'puzzles'], ['Drill: spot the chance', 'think:spot']],
    },
    {
      id: 'petrosian', name: 'Tigran Petrosian', short: 'Petrosian', initials: 'TP', hue: 140,
      title: 'World Champion 1963–1969', styles: ['defence', 'positional'],
      tagline: 'Prophylaxis: see the opponent\'s plan first, and stop it before it starts.',
      steps: [
        { page: 'Who was Tigran Petrosian?', intro: true, text: [
          '"Iron Tigran" was famously hard to beat. His secret was <b>prophylaxis</b>: before thinking about his own plans, he asked what his opponent wanted, and stopped it.'],
          glance: { for: 'Players who lose games to surprise attacks, or who like solid positions where the opponent slowly runs out of ideas.',
            do: ['Before every move, ask what your opponent wants', 'Stop their best idea with a cheap, quiet move', 'Give back material if it kills their counterplay'],
            unique: 'You play your opponent\'s plan before your own. Fewer flashy wins, far fewer sudden losses.' } },
        { page: 'Ask: what do they want?', fen: '4r1k1/pp2qppp/8/8/8/1B6/PPQ2PPP/3R2K1 w - - 0 1',
          frames: [
            { text: 'White is a bishop up and it is White\'s move. Before looking for your own plan, <b>pretend it is Black\'s move</b>. What would Black play?' },
            { arrows: [['e7', 'e1', 'red'], ['e8', 'e1', 'red']], marks: { e1: 'bad', g1: 'bad' }, tags: { e1: ['Qe1+!', 'bad'] },
              text: 'Black would play <b>...Qe1+!</b> After Rxe1 Rxe1 it is mate, because the f2, g2 and h2 pawns box your king in.' },
            { moves: 'h3', marks: { h2: 'good' }, arrows: [['g1', 'h2', 'green']], tags: { h2: ['escape', 'good'] }, text: '<b>h3</b> gives the king an escape square. One quiet move, and the whole idea is dead.' },
            { moves: 'h3 Qe1+ Rxe1 Rxe1+ Kh2', marks: { h2: 'good' }, tags: { h2: ['safe', 'good'] },
              text: 'If Black tries it anyway: ...Qe1+ Rxe1 Rxe1+ Kh2, and Black has just lost the queen for a rook.' },
          ],
          why: 'Most games are lost to an idea the loser never looked for. Seeing it costs you one quiet move. Missing it costs you the game.',
          look: 'After every opponent move: what does it attack, and what would they play if it were their turn again?' },
        { page: 'Stop it cheaply', fen: 'r2q1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R2Q1RK1 w - - 0 1',
          frames: [
            { arrows: [['c6', 'b4', 'red'], ['b4', 'd3', 'red']], tags: { b4: ['wants', 'bad'], d3: ['target', 'bad'] },
              text: 'Black\'s knight wants to jump to <b>b4</b>, hit your d3 bishop and trade it off.' },
            { moves: 'a3', marks: { b4: 'good' }, arrows: [['a3', 'b4', 'green']], tags: { b4: ['covered', 'good'] },
              text: '<b>a3</b> covers b4 for good. One pawn move, and a whole plan is gone.' },
          ],
          why: 'The best prophylactic moves are cheap: a pawn move or a small piece step that takes away the one square their plan needs.',
          look: 'Find the square their piece needs, then cover it, ideally with a pawn.' },
        { page: 'Give back material to stay safe', text: [
          'Petrosian often gave up the exchange (a rook for a bishop or knight) to destroy his opponent\'s most dangerous piece.',
          'Being slightly down in material is fine if your opponent has no way to make progress.'] },
        { ex: 'find', fen: '4r1k1/pp2qppp/8/8/8/1B6/PPQ2PPP/3R2K1 w - - 0 1', good: ['h3', 'g3', 'h4', 'f3'], prompt: 'You are a bishop up. What is Black threatening, and how do you stop it?',
          hint: 'Look at the e-file and at your back rank.', why: 'Black threatens ...Qe1+ Rxe1 Rxe1 mate. Giving your king "air" (h3, for example) ends all back-rank tricks for good.' },
        { ex: 'find', fen: 'r2q1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R2Q1RK1 w - - 0 1', good: ['a3'], prompt: 'Find the quiet move that stops Black\'s knight.',
          hint: 'Where does the c6 knight want to go?', why: 'a3 takes away the b4 square, so the knight can never hit your bishop from there.' },
        { ex: 'prophy', prompt: 'A real game. Your opponent has a strong idea. Find a move that stops it.' },
        { ex: 'prophy', prompt: 'Another real game. Look at it from their side first.' },
      ],
      practice: [['Drill: what\'s the threat?', 'think:threat'], ['Play a bot', 'bot']],
    },
    {
      id: 'nimzowitsch', name: 'Aron Nimzowitsch', short: 'Nimzowitsch', initials: 'AN', hue: 265,
      title: 'Author of My System (1925)', styles: ['positional', 'defence'],
      tagline: 'Blockade, overprotection and restraint: the ideas behind modern strategy.',
      steps: [
        { page: 'Who was Aron Nimzowitsch?', intro: true, text: [
          'Nimzowitsch never became champion, but his book <i>My System</i> shaped how strong players think about strategy. He led the "hypermodern" school, which controlled the center with pieces from a distance instead of filling it with pawns.'],
          glance: { for: 'Players who want to understand why a move is good, not just which move to play.',
            do: ['Blockade passed and isolated pawns with a knight', 'Overprotect your key squares', 'Restrain, then blockade, then destroy weak pawns'],
            unique: 'Strategy as a system: a few clear ideas that tell you what to do in almost any quiet position.' } },
        { page: 'Blockade passed pawns', fen: '3r1bk1/pp3ppp/8/8/3p4/8/PP3PPP/2R1N1K1 w - - 0 1',
          frames: [
            { arrows: [['d4', 'd1', 'red'], ['d8', 'd4', 'orange']], tags: { d1: ['queen?', 'bad'] },
              text: 'Black\'s d-pawn is <b>passed</b>: no white pawn can stop it. It needs three moves to promote, and the rook backs it up.' },
            { moves: 'Nd3', marks: { d3: 'good' }, arrows: [['d3', 'b4', 'green'], ['d3', 'c5', 'green'], ['d3', 'e5', 'green'], ['d3', 'f4', 'green']], tags: { d3: ['blockade', 'good'] },
              text: '<b>Nd3</b> sits right in front of the pawn. A pawn can never attack the square straight ahead, so the knight is safe there, and it still controls four squares.' },
          ],
          why: 'A blocked pawn is no longer dangerous, and later it often becomes a target. Knights are the best blockaders because they keep all their power on the blockading square; a rook or queen would be wasted there.',
          look: 'When your opponent gets a passed or isolated pawn, put a piece (ideally a knight) on the square in front of it.' },
        { page: 'The isolated pawn', fen: 'r1bq1rk1/pp2bppp/2n1pn2/8/3P4/2NB1N2/PP3PP1/R1BQ1RK1 b - - 0 1',
          frames: [
            { marks: { d4: 'bad', c4: 'hint', e4: 'hint' }, tags: { d4: ['isolated', 'bad'] },
              text: 'White\'s d4 pawn has no pawns on the files next to it: it is <b>isolated</b>. Only pieces can defend it, and the square in front of it (d5) can never be attacked by a pawn.' },
            { moves: 'Nd5', marks: { d5: 'good' }, arrows: [['d5', 'c3', 'green'], ['d5', 'e3', 'green'], ['d5', 'f4', 'green'], ['d5', 'b4', 'green']], tags: { d5: ['blockade', 'good'] },
              text: '<b>...Nd5</b> blockades it on the perfect square. The pawn is frozen, and the knight eyes c3, e3, f4 and b4.' },
          ],
          why: 'Restrain, blockade, destroy: first stop the pawn moving, then sit in front of it, and only then attack it with everything.',
          look: 'Weak pawns in front of a hole. The hole is where your knight belongs.' },
        { page: 'Overprotect your strong points', text: [
          'If one square or pawn is the key to your position (a strong central pawn, an outpost), defend it <b>more times than it is attacked</b>.',
          'Overprotection sounds passive, but the defending pieces end up well placed, and you can move any one of them later without worrying.'] },
        { ex: 'find', fen: '3r1bk1/pp3ppp/8/8/3p4/8/PP3PPP/2R1N1K1 w - - 0 1', good: ['Nd3'], prompt: 'Black has a dangerous passed pawn. Stop it.',
          hint: 'Which piece is the best blockader, and where should it stand?', why: 'Nd3 sits right in front of the pawn. It can\'t be pushed away by the pawn, and the knight still controls b4, c5, e5 and f4.' },
        { ex: 'find', fen: 'r1bq1rk1/pp2bppp/2n1pn2/8/3P4/2NB1N2/PP3PP1/R1BQ1RK1 b - - 0 1', good: ['Nd5', 'Nb4'], prompt: 'You are Black against an isolated d-pawn. Blockade it.',
          hint: 'Which square is right in front of White\'s d-pawn?', why: 'Nd5 blockades the isolated pawn on the perfect square: the pawn can never attack it, and the knight eyes c3, e3 and f4.' },
        { ex: 'prophy', prompt: 'Nimzowitsch also made "prophylaxis" famous. Stop your opponent\'s idea.' },
      ],
      practice: [['Drill: what\'s the threat?', 'think:threat'], ['Play a bot', 'bot']],
    },
    {
      id: 'kasparov', name: 'Garry Kasparov', short: 'Kasparov', initials: 'GK', hue: 0,
      title: 'World Champion 1985–2000', styles: ['openings', 'attack'],
      tagline: 'Deep opening preparation and dynamic, energetic play.',
      steps: [
        { page: 'Who was Garry Kasparov?', intro: true, text: [
          'Kasparov was world number one for about twenty years. He was known for <b>deep opening preparation</b> and for <b>dynamic</b> play: active pieces and the initiative counted for more than a perfect pawn structure.'],
          glance: { for: 'Players who enjoy studying openings and want to come out of the opening with a plan.',
            do: ['Build a repertoire: one opening for White, one defense against 1.e4 and 1.d4', 'Learn the reason behind every move', 'Use a lead in development before it disappears'],
            unique: 'Your homework does the work. You reach good positions without spending your clock, and you know the plans better than your opponent.' } },
        { page: 'Every theory move has a reason', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
          frames: [
            { moves: 'e4 c5', arrows: [['c5', 'd4', 'green']], tags: { c5: ['fights d4', 'good'] }, text: 'The Sicilian, Kasparov\'s favourite defense. <b>...c5</b> fights for d4 from the side, so the game is unbalanced from move one.' },
            { moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3', marks: { d4: 'good' }, tags: { c8: ['half-open', 'info'] }, arrows: [['c8', 'c3', 'orange']],
              text: 'After ...cxd4 Black traded a side pawn for White\'s central one. Black gets the half-open c-file (orange) to attack along later.' },
            { moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6', arrows: [['a6', 'b5', 'green'], ['d4', 'b5', 'red'], ['f1', 'b5', 'red']], tags: { a6: ['Najdorf', 'good'] },
              text: '<b>...a6</b>, the Najdorf. It looks slow, but it stops Nb5 and Bb5 (red) and prepares ...b5 to expand on the queenside (green). Every move has a job.' },
          ],
          why: 'When you know why each move is played, you also know what to do when your opponent leaves the book: punish the move that ignores the idea.',
          look: 'For every opening move you learn, say what it attacks, defends or prepares.' },
        { page: 'Dynamic beats static', text: [
          'A <b>static</b> advantage lasts: a better pawn structure, the bishop pair. A <b>dynamic</b> one has to be used now: a lead in development, an attack.',
          'If you have the dynamic advantage, <b>act fast</b>: open lines and make threats. If you wait, it disappears.'] },
        { page: 'How to train like this', text: [
          'Pick one opening for White and one defense against 1.e4 and 1.d4 from Openings. Learn the courses, then test yourself in the drill and the quiz.',
          'The exercises below check whether you know the theory move in real openings from our library.'] },
        { ex: 'book', prompt: 'A real opening. Play the main-line theory move.' },
        { ex: 'book', prompt: 'Another opening. What does theory say here?' },
        { ex: 'book', prompt: 'Keep going: the book move, please.' },
        { ex: 'book', prompt: 'One more opening position.' },
        { ex: 'book', prompt: 'Last one. Play the theory move.' },
      ],
      practice: [['Opening courses', 'courses'], ['Opening quiz', 'quiz']],
    },
    {
      id: 'carlsen', name: 'Magnus Carlsen', short: 'Carlsen', initials: 'MC', hue: 190,
      title: 'World Champion 2013–2023', styles: ['endgame', 'positional'],
      tagline: 'Squeeze small edges, keep playing, and outplay people in the endgame.',
      steps: [
        { page: 'Who is Magnus Carlsen?', intro: true, text: [
          'The Norwegian held the world title for ten years and reached the highest rating ever. He often avoids sharp opening theory, gets a <b>playable position</b>, and then outplays opponents move by move, often deep into the endgame.'],
          glance: { for: 'Players who like long, patient games and want to win positions that look equal.',
            do: ['Get a playable position instead of memorising theory', 'Keep making small improvements', 'Activate your king in the endgame', 'Put rooks behind passed pawns'],
            unique: 'You win by outlasting people: small edges, no risk, and the pressure never stops.' } },
        { page: 'Keep playing', text: [
          'Many games are drawn because one player gives up on an "equal" position. Keep making small improvements: a better square for a piece, a pawn moved to gain space, the king one step closer.',
          'Opponents tire and make mistakes. Small edges add up.'] },
        { page: 'The king is a fighter', fen: '8/pp3kpp/8/8/8/1P3P2/P5PP/6K1 w - - 0 1',
          frames: [
            { marks: { g1: 'bad', f7: 'bad' }, text: 'Equal material, queens gone. Both kings are still far from the action.' },
            { moves: 'Kf2 Ke6 Ke3 Kd5 Kd3', arrows: [['d3', 'c4', 'green'], ['d3', 'e4', 'green']], tags: { d3: ['holds', 'good'], d5: ['wants in', 'bad'] },
              text: 'Both kings race to the center. White\'s king on d3 stops Black\'s king from entering on c4 or e4.' },
          ],
          why: 'In the endgame the king is worth about as much as a minor piece in fighting strength. A passive king is like playing a piece down.',
          look: 'When the queens come off, bring your king forward first, before your opponent does.' },
        { page: 'Rooks behind passed pawns', fen: '1r4k1/5ppp/8/8/P7/8/5PPP/2R3K1 w - - 0 1',
          frames: [
            { arrows: [['c1', 'a1', 'green']], tags: { a4: ['passed', 'good'] }, text: 'White\'s a-pawn is passed. Where does the rook belong? <b>Behind it</b>, on a1.' },
            { moves: 'Ra1 Kf8 a5 Ke7 a6 Kd7', arrows: [['a1', 'a6', 'green']], marks: { a6: 'good' }, tags: { a6: ['guarded', 'good'] },
              text: 'Every pawn step gives the rook more squares, and the pawn is always protected. Black\'s rook and king have to stay busy stopping it.' },
          ],
          why: 'A rook behind a passed pawn gets stronger as the pawn advances. A rook in front of its own pawn gets in the way and loses squares with every step.',
          look: 'Passed pawn on the board? Rooks go behind it, yours or theirs.' },
        { ex: 'find', fen: '8/pp3kpp/8/8/8/1P3P2/P5PP/6K1 w - - 0 1', good: ['Kf2'], prompt: 'Queens are gone. Start the squeeze.',
          hint: 'Which piece has the most to gain from moving?', why: 'Kf2 and then Ke3 bring the king to the center, where it supports your pawns and attacks Black\'s.' },
        { ex: 'find', fen: '1r4k1/5ppp/8/8/P7/8/5PPP/2R3K1 w - - 0 1', good: ['Ra1'], prompt: 'Where does your rook belong?',
          hint: 'Think about where the rook will be strongest as the pawn runs.', why: 'Ra1 puts the rook behind the passed pawn. Every pawn step now gives the rook more room.' },
        { ex: 'find', fen: '6k1/pp3ppp/8/8/4P3/1P6/P4PPP/6K1 w - - 0 1', good: ['Kf1'], prompt: 'A pawn up. Make the most of it.',
          hint: 'Your king is still on its back rank.', why: 'Kf1, Ke2, Kd3: the active king is the extra piece in pawn endgames.' },
      ],
      practice: [['Play a bot', 'bot'], ['Lessons: endgames', 'lessons']],
    },
    {
      id: 'morphy', name: 'Paul Morphy', short: 'Morphy', initials: 'PM', hue: 45,
      title: 'The best player of the 1850s', styles: ['attack', 'openings'],
      tagline: 'Fast development, open lines and attacks that come from good opening play.',
      steps: [
        { page: 'Who was Paul Morphy?', intro: true, text: [
          'The American genius beat the best players of the 1850s, then retired from chess. His games are still the best lessons on <b>development</b>: get your pieces out fast, open the position, and attack before the opponent is ready.'],
          glance: { for: 'Newer players, and anyone who wants to win more games straight out of the opening.',
            do: ['Bring out a new piece with each opening move', 'Castle early', 'Open lines when you are ahead in development'],
            unique: 'The most beginner-friendly style: simple rules that win games quickly against opponents who ignore them.' } },
        { page: 'Develop fast', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
          frames: [
            { moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6', marks: { f3: 'good', c4: 'good' }, tags: { f3: ['1', 'good'], c4: ['2', 'good'] },
              text: 'Each move brings out a <b>new</b> piece: knight, then bishop. Count them: two pieces out after three moves.' },
            { moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 O-O', marks: { g1: 'good', f1: 'good' }, arrows: [['f1', 'e1', 'green']], tags: { g1: ['safe', 'good'] },
              text: '<b>O-O</b>: the king is safe and the rook is ready to come to the center. Four moves, and White is ready for anything.' },
            { moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 O-O', marks: { b8: 'bad', c8: 'bad', f8: 'bad', d8: 'bad' }, tags: { e8: ['uncastled', 'bad'] },
              text: 'Compare: if Black now wastes moves (grabbing pawns, moving the same piece twice), the pieces on b8, c8, d8 and f8 stay home, and Black\'s king stays in the center.' },
          ],
          why: 'Each move in the opening is a free move for one piece. If you develop three pieces while your opponent develops one, you are effectively playing with extra pieces.',
          look: 'Count developed pieces on both sides. More than your opponent? You are allowed to attack.' },
        { page: 'Open lines when you are ahead', fen: 'rn2kb1r/p3qppp/2p2n2/1p2p1B1/2B1P3/1QN5/PPP2PPP/R3K2R w KQkq b6 0 10',
          frames: [
            { marks: { c4: 'good', b3: 'good', c3: 'good', g5: 'good', b8: 'bad', f8: 'bad', h8: 'bad', a8: 'bad' },
              text: 'The famous <b>Opera Game</b> (Paris, 1858), move 10. Green: White\'s active pieces. Red: Black pieces still at home. Black\'s king is still in the middle.' },
            { arrows: [['c4', 'e8', 'red']], tags: { e8: ['target', 'bad'] },
              text: 'A lead in development only matters if your pieces can <b>reach</b> the enemy king. White wants to open the a4–e8 diagonal and the d-file. How? That is your exercise below.' },
          ],
          why: 'A lead in development is temporary: give the opponent a few quiet moves and it is gone. Opening lines, even at the cost of a pawn or a piece, turns it into a real attack.',
          look: 'Ahead in development and their king is in the center? Look for moves that open files or diagonals towards it.' },
        { ex: 'find', fen: 'rn1qkb1r/ppp2ppp/5n2/4p3/2B1P3/5Q2/PPP2PPP/RNB1K2R w KQkq - 2 7', good: ['Qb3'], prompt: 'The Opera Game, move 7. Morphy played a queen move with two threats. Find it.',
          hint: 'Look at f7 and b7.', why: 'Qb3 attacks f7 (with the bishop) and b7 at the same time. Black has to give up something.' },
        { ex: 'find', fen: 'rn2kb1r/p3qppp/2p2n2/1p2p1B1/2B1P3/1QN5/PPP2PPP/R3K2R w KQkq b6 0 10', good: ['Nxb5'], prompt: 'Move 10. Black is behind in development. Open the lines!',
          hint: 'A sacrifice on b5 opens the path to Black\'s king.', why: 'Nxb5! cxb5 Bxb5+ opens the a4–e8 diagonal. White\'s pieces pour in while Black\'s are still at home.' },
        { ex: 'find', fen: '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 16', good: ['Qb8+'], prompt: 'Move 16. The finish: a queen sacrifice and mate.',
          hint: 'Deflect the knight that guards d8.', why: 'Qb8+! Nxb8 Rd8 is checkmate. One of the most famous finishes in chess.' },
      ],
      practice: [['Lessons', 'lessons'], ['Play a bot', 'bot']],
    },
  ];
  const BY_ID = Object.fromEntries(MASTERS.map(m => [m.id, m]));
  const nEx = m => m.steps.filter(s => s.ex).length;

  // ------------------------------------------------------------------ style quiz
  const QUIZ = [
    { q: 'You are a pawn up. What do you do?', a: [['Trade pieces and win the endgame', { capablanca: 2, carlsen: 2, fischer: 1 }],
      ['Keep the pieces on and attack', { tal: 2, morphy: 2, kasparov: 1 }], ['Make sure they get no counterplay', { petrosian: 2, nimzowitsch: 2 }]] },
    { q: 'Which win feels best?', a: [['A sacrifice and a mating attack', { tal: 3, morphy: 1 }], ['A long squeeze where they slowly run out of moves', { carlsen: 2, petrosian: 1, capablanca: 1 }],
      ['Winning because I knew the opening better', { kasparov: 2, fischer: 2 }], ['A logical plan that worked from start to finish', { nimzowitsch: 2, capablanca: 1, fischer: 1 }]] },
    { q: 'What loses you the most games?', a: [['Missing my opponent\'s threats', { petrosian: 3, nimzowitsch: 1 }], ['Not knowing what to do in the middlegame', { fischer: 2, nimzowitsch: 2 }],
      ['Getting a bad position out of the opening', { morphy: 2, kasparov: 2 }], ['Not converting won positions', { capablanca: 3, carlsen: 1 }]] },
    { q: 'How do you like to calculate?', a: [['Short and exact, then trust my judgement', { capablanca: 2, carlsen: 1, petrosian: 1 }], ['Deep and sharp, I enjoy complications', { tal: 2, kasparov: 2 }],
      ['I\'d rather understand the position than calculate', { nimzowitsch: 2, petrosian: 1, fischer: 1 }]] },
  ];

  // ------------------------------------------------------------------ state
  let ctx = null;   // { bv, panel, boardEl, store, back, go(target) }
  let V = null;     // running course
  let eng = null;
  const engine = () => eng || (eng = new C.Engine());
  const T = () => window.ThinkCourse && ThinkCourse.helpers;
  const rec = id => (ctx || hubApi || {}).store ? ((ctx || hubApi).store.get('gm:' + id) || null) : null;
  let hubApi = null;
  const badge = (m, cls) => { const b = h('div', { class: 'gm-badge ' + cls }, m.initials); b.style.setProperty('--h', m.hue); return b; };
  const starRow = n => h('span', { class: 'vz-stars' }, ...[0, 1, 2].map(i => h('i', { class: i < n ? 'on' : '' }, '★')));

  // ------------------------------------------------------------------ hub
  let filter = 'all', suggested = null;
  function renderHub(page, api) {
    hubApi = api;
    page.append(h('div', { class: 'gm-head' },
      h('p', { class: 'vz-lead' }, 'Every great player had a way of thinking about chess. Pick the style that fits you, learn its principles, then use them on real positions.'),
      VGUI.button('Find my style', () => openQuiz(page, api), 'primary')));
    const chips = h('div', { class: 'gm-chips' });
    [['all', 'All styles'], ...Object.entries(STYLES)].forEach(([k, label]) => {
      chips.append(h('button', { class: 'gm-chip' + (filter === k ? ' on' : ''), onclick: () => { VGUI.UI.click(); filter = k; rerender(page, api); } }, label));
    });
    page.append(chips);
    const grid = h('div', { class: 'gm-grid' });
    MASTERS.filter(m => filter === 'all' || m.styles.includes(filter)).forEach(m => {
      const r = api.store.get('gm:' + m.id);
      const sug = suggested && suggested.includes(m.id);
      grid.append(h('div', { class: 'gm-card v-inset' + (r ? ' done' : '') + (sug ? ' sug' : '') },
        h('div', { class: 'gm-top' },
          badge(m, ''),
          h('div', { class: 'gm-id' }, h('div', { class: 'gm-name' }, m.name, sug ? h('span', { class: 'chip' }, 'Your style') : null), h('div', { class: 'gm-title' }, m.title))),
        h('div', { class: 'gm-tags' }, ...m.styles.map(s => h('span', { class: 'chip' }, STYLES[s]))),
        h('div', { class: 'v-desc' }, m.tagline),
        h('div', { class: 'gm-foot' },
          h('span', { class: 'vz-stat' }, r ? h('span', {}, 'Best ', starRow(r.stars)) : `${m.steps.length - nEx(m)} principles · ${nEx(m)} exercises`),
          VGUI.button(r ? 'Again' : 'Start', () => api.start(m.id), r ? '' : 'primary'))));
    });
    page.append(grid);
  }
  function rerender(page, api) { page.innerHTML = ''; renderHub(page, api); }

  function openQuiz(page, api) {
    const answers = QUIZ.map(() => null);
    VGUI.frame({
      title: 'Find my style', width: 'min(460px, 94vw)',
      render: body => {
        QUIZ.forEach((q, i) => {
          const opts = h('div', { class: 'gm-opts' });
          q.a.forEach((a, j) => opts.append(h('button', { class: 'v-btn small', onclick: e => {
            VGUI.UI.click(); answers[i] = j;
            opts.querySelectorAll('.v-btn').forEach(b => b.classList.toggle('on', b === e.currentTarget));
          } }, a[0])));
          body.append(h('div', { class: 'gm-q' }, h('b', {}, q.q), opts));
        });
      },
      buttons: [
        { label: 'Show my style', primary: true, onclick: w => {
          if (answers.some(a => a == null)) return window.App && App.toast('Answer all four questions first.');
          const pts = {};
          answers.forEach((j, i) => Object.entries(QUIZ[i].a[j][1]).forEach(([k, v]) => { pts[k] = (pts[k] || 0) + v; }));
          suggested = Object.entries(pts).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0]);
          filter = 'all';
          w.close(); rerender(page, api);
          if (window.App) App.toast(`Your style: ${BY_ID[suggested[0]].short}, then ${BY_ID[suggested[1]].short}. They are marked below.`);
        } },
        { label: 'Cancel', onclick: w => w.close() },
      ],
    });
  }

  // ------------------------------------------------------------------ running a course
  function start(id, c) {
    stop();
    ctx = c;
    const m = BY_ID[id];
    V = { m, k: 0, ok: 0, done: 0, results: [] };
    installHooks();
    ctx.boardEl.classList.add('vz');
    step();
  }
  function stop() {
    if (ctx) { ctx.boardEl.classList.remove('vz'); ctx.bv.arrows([]); ctx.bv.marks({}); clearLabels(); }
    V = null;
  }
  let hooked = false;
  function installHooks() {
    if (hooked) return;
    hooked = true;
    ctx.boardEl.addEventListener('pointerdown', e => {
      if (!V || !V.onTap) return;
      const s = ctx.bv.sqFromPoint(e.clientX, e.clientY);
      if (s < 0) return;
      e.stopPropagation(); e.preventDefault();
      V.onTap(s);
    }, true);
  }
  function quit() { stop(); if (ctx) ctx.back(); }
  function clearLabels() { if (ctx) ctx.boardEl.querySelectorAll('.vz-label').forEach(x => x.remove()); }
  const arr = list => (list || []).map(([a, b, col]) => [sqIdx(a), sqIdx(b), col || 'green']);
  const mk = obj => Object.fromEntries(Object.entries(obj || {}).map(([k, v]) => [sqIdx(k), v]));
  function show(pos, o) {
    o = o || {};
    clearLabels();
    ctx.bv.set(pos, { flipped: !!o.flipped, interactive: o.interactive == null ? null : o.interactive, lastMove: o.lastMove || null, animate: o.animate || null, animMs: 480 });
    ctx.bv.arrows(o.arrows || []);
    ctx.bv.marks(o.marks || {});
  }

  function panelTop() {
    const p = ctx.panel, m = V.m;
    p.innerHTML = '';
    p.append(h('div', { class: 'crumb' }, h('button', { class: 'link', onclick: () => { VGUI.UI.click(); quit(); } }, '‹ Play like the greats')));
    p.append(h('div', { class: 'gm-ptop' }, badge(m, 'sm'),
      h('div', {}, h('div', { class: 'ln-title' }, m.short), h('div', { class: 'elo' }, V.k < m.steps.length ? `Step ${V.k + 1} of ${m.steps.length}` : 'Finished'))));
    p.append(h('div', { class: 'pz-dots gm-dots' }, ...m.steps.map((s, i) => h('i', { class: i < V.k ? (s.ex ? (V.results[i] ? 'ok' : 'no') : 'ok') : i === V.k ? 'cur' : '' }))));
    return p;
  }
  function feedbackBox() { const fb = h('div', { class: 'vz-feedback' }); ctx.panel.append(fb); V.fb = fb; return fb; }
  function feedback(ok, html) { V.fb.className = 'vz-feedback ' + (ok == null ? '' : ok ? 'good' : 'bad'); V.fb.innerHTML = html; }
  function navRow(nextLabel, onNext, primary) {
    const g = h('div', { class: 'btn-grid' }); g.style.gridTemplateColumns = '1fr 1fr';
    g.append(VGUI.button('Back', () => { if (V.k > 0) { V.k--; enterPrev(); } }), VGUI.button(nextLabel || 'Next', onNext || advance, primary === false ? '' : 'primary'));
    ctx.panel.append(g);
    return g;
  }
  function advance() { V.k++; V.frame = 0; V.dir = 1; step(); }
  function record(ok) { if (V.results[V.k] == null) { V.results[V.k] = ok; if (ok) V.ok++; } }

  function step() {
    V.onTap = null; V.onMove = null;
    const s = V.m.steps[V.k];
    if (!s) return finish();
    if (s.page) return page(s);
    ({ find: findEx, classify: classifyEx, puzzle: puzzleEx, prophy: prophyEx, book: bookEx })[s.ex](s);
  }

  // ---- a principle page: intro card, plain text, or a step-by-step board walkthrough
  const LEGEND = { green: 'plan / good idea', red: 'threat or target', blue: 'line opened', orange: 'pressure' };
  function framePos(s, f) {
    const pos = new C.Position(s.fen);
    let last = 0;
    for (const san of ((f && f.moves) || '').split(/\s+/).filter(Boolean)) {
      const l = pos.legalMoves(); const m = l.find(x => strip(pos.san(x, l)) === strip(san));
      if (!m) break;
      pos.make(m); last = m;
    }
    return { pos, last };
  }
  function addTags(tags) {
    Object.entries(tags || {}).forEach(([sq, [text, kind]]) => {
      const cell = ctx.bv.sqEls[ctx.bv.disp(sqIdx(sq))];
      if (cell) cell.append(h('div', { class: 'vz-label gm-tag ' + (kind || 'info') }, text));
    });
  }
  function page(s) {
    const p = panelTop();
    if (!s.frames) {
      show(new C.Position(), {});
      p.append(h('div', { class: 'ln-text v-inset', html: `<h3>${s.page}</h3>` + s.text.map(t => `<p>${t}</p>`).join('') }));
      if (s.glance) {
        const g = s.glance;
        p.append(h('div', { class: 'gm-glance' },
          h('div', { class: 'gm-gl v-inset' }, h('div', { class: 'gm-gl-h' }, 'Who it is for'), h('p', {}, g.for)),
          h('div', { class: 'gm-gl v-inset' }, h('div', { class: 'gm-gl-h' }, 'What you will do'), h('ul', {}, ...g.do.map(x => h('li', {}, x)))),
          h('div', { class: 'gm-gl v-inset accent' }, h('div', { class: 'gm-gl-h' }, 'What makes it different'), h('p', {}, g.unique))));
      }
      return navRow('Next', advance);
    }
    const n = s.frames.length;
    if (V.frame == null || V.frame >= n) V.frame = 0;
    const fi = V.frame, f = s.frames[fi];
    const flip = new C.Position(s.fen).turn === C.BLACK;
    const split = fr => ((fr && fr.moves) || '').split(/\s+/).filter(Boolean);
    const cur = split(f), prevM = fi > 0 ? split(s.frames[fi - 1]) : [];
    // moving forward into a frame that adds moves: play them one at a time, then draw the annotations
    const grows = V.dir > 0 && cur.length > prevM.length && prevM.every((m, i) => m === cur[i]);
    const annotate = () => {
      const { pos, last } = framePos(s, f);
      show(pos, { flipped: flip, arrows: arr(f.arrows), marks: mk(f.marks), lastMove: last ? [C.mFrom(last), C.mTo(last)] : null });
      addTags(f.tags);
    };
    const playMoves = from => {
      const tok = V.anim = {};
      const pos = framePos(s, { moves: cur.slice(0, from).join(' ') }).pos;
      show(pos, { flipped: flip });
      let i = from;
      const nextMove = () => {
        if (!V || V.anim !== tok) return;
        if (i >= cur.length) { V.anim = null; return annotate(); }
        const l = pos.legalMoves(); const m = l.find(x => strip(pos.san(x, l)) === strip(cur[i]));
        if (!m) { V.anim = null; return annotate(); }
        pos.make(m); i++;
        show(pos, { flipped: flip, lastMove: [C.mFrom(m), C.mTo(m)], animate: [C.mFrom(m), C.mTo(m)] });
        setTimeout(nextMove, i >= cur.length ? 650 : 950);
      };
      setTimeout(nextMove, 300);
    };
    V.anim = null;
    if (grows) playMoves(prevM.length); else annotate();
    p.append(h('div', { class: 'gm-ph' }, h('h3', {}, s.page), n > 1 ? h('span', { class: 'gm-fcount' }, `${fi + 1} / ${n}`) : null));
    if (n > 1) p.append(h('div', { class: 'gm-fdots' }, ...s.frames.map((x, k) => h('i', { class: k < fi ? 'seen' : k === fi ? 'cur' : '' }))));
    p.append(h('div', { class: 'ln-text v-inset gm-frame', html: `<p>${f.text}</p>` }));
    if (cur.length) p.append(h('button', { class: 'link gm-replay', onclick: () => { VGUI.UI.click(); playMoves(Math.max(0, prevM.length < cur.length && prevM.every((m, i) => m === cur[i]) ? prevM.length : cur.length - 1)); } }, '↺ Replay the moves'));
    const cols = [...new Set((f.arrows || []).map(a => a[2] || 'green'))];
    if (cols.length) p.append(h('div', { class: 'gm-legend' }, ...cols.map(c => h('span', {}, h('i', { class: 'gm-sw ' + c }), LEGEND[c] || ''))));
    if (fi === n - 1) {
      if (s.why) p.append(h('div', { class: 'gm-callout why' }, h('b', {}, 'Why it works'), h('div', { html: s.why })));
      if (s.look) p.append(h('div', { class: 'gm-callout look' }, h('b', {}, 'What to look for'), h('div', { html: s.look })));
    }
    const g = h('div', { class: 'btn-grid' }); g.style.gridTemplateColumns = '1fr 1fr';
    g.append(VGUI.button('Back', () => { V.dir = -1; if (fi > 0) { V.frame--; step(); } else if (V.k > 0) { V.k--; V.frame = 1e9; enterPrev(); } }),
      VGUI.button(fi < n - 1 ? (s.frames[fi + 1].moves && s.frames[fi + 1].moves !== f.moves ? 'Play the move ▸' : 'Next ▸') : 'Next', () => {
        V.dir = 1;
        if (fi < n - 1) { V.frame++; step(); } else advance();
      }, 'primary'));
    p.append(g);
  }
  // going back into a walkthrough starts at its last frame
  function enterPrev() { const s = V.m.steps[V.k]; V.frame = s && s.frames ? s.frames.length - 1 : 0; V.dir = -1; step(); }

  // ---- shared: judge a move in a position (good list first, then the engine)
  function judge(pos, m, good, tol, cb) {
    const legal = pos.legalMoves();
    const sanM = pos.san(m, legal);
    if (good && good.some(g => strip(g) === strip(sanM))) return cb({ ok: true, exact: true, san: sanM });
    later(() => {
      const H = T();
      const base = H.evalFor(pos, 400);
      const r = H.moveLoss(pos, m, base);
      cb({ ok: r.loss <= tol, exact: false, san: sanM, reply: r.reply, base });
    });
  }

  // ---- find the principled move
  function findEx(s, again) {
    const pos = new C.Position(s.fen), me = pos.turn;
    show(pos, { flipped: me === C.BLACK, interactive: me });
    const p = panelTop();
    p.append(h('div', { class: 'tk-q v-inset' }, h('b', {}, s.prompt), h('div', { class: 'vz-sub' }, `You play ${me === C.WHITE ? 'White' : 'Black'}.`)));
    const fb = feedbackBox();
    if (again) feedback(null, 'Try another move.');
    const g = h('div', { class: 'btn-grid' }); g.style.gridTemplateColumns = '1fr 1fr';
    g.append(VGUI.button('Hint', () => feedback(null, `<b>Hint:</b> ${s.hint}`)), VGUI.button('Show answer', () => reveal(false)));
    p.append(g);
    const reveal = (ok, text) => {
      V.onMove = null;
      const lg = pos.legalMoves(); const goodM = lg.find(x => strip(pos.san(x, lg)) === strip(s.good[0]));
      const after = new C.Position(s.fen); if (goodM) after.make(goodM);
      show(goodM ? after : pos, { flipped: me === C.BLACK, lastMove: goodM ? [C.mFrom(goodM), C.mTo(goodM)] : null, animate: goodM ? [C.mFrom(goodM), C.mTo(goodM)] : null });
      record(!!ok);
      feedback(!!ok, (text || `<b>The move was ${s.good[0]}.</b>`) + ` ${s.why}`);
      g.remove();
      navRow('Next', advance);
    };
    V.onMove = m => {
      V.onMove = null;
      const after = new C.Position(s.fen); after.make(m);
      show(after, { flipped: me === C.BLACK, lastMove: [C.mFrom(m), C.mTo(m)] });
      feedback(null, '<span class="tk-busy">Checking...</span>');
      judge(pos, m, s.good, s.tol || 35, r => {
        if (!V) return;
        if (r.exact) return reveal(true, `<b>${r.san}. Exactly.</b>`);
        g.innerHTML = '';
        g.append(VGUI.button('Try again', () => findEx(s, true), 'primary'), VGUI.button('Show answer', () => reveal(false)));
        if (r.ok) return feedback(null, `<b>${r.san} is playable</b>, but it isn't the idea this lesson is about. Try again. <b>Hint:</b> ${s.hint}`);
        record(false);
        const arrows = r.reply ? [[C.mFrom(r.reply), C.mTo(r.reply), 'red']] : [];
        ctx.bv.arrows(arrows);
        feedback(false, `<b>${r.san} is not the best here.</b>${r.reply ? ` Your opponent answers <b>${after.san(r.reply, after.legalMoves())}</b> (red arrow).` : ''} Try again, or ask for a hint.`);
      });
    };
  }

  // ---- classify pieces: worker / lazy / traitor
  function classifyEx(s) {
    const pos = new C.Position(s.fen);
    let i = 0, right = 0;
    const cats = [['worker', 'Worker'], ['lazy', 'Lazy'], ['traitor', 'Traitor']];
    const p = panelTop();
    p.append(h('div', { class: 'tk-q v-inset' }, h('b', {}, s.prompt), h('div', { class: 'vz-sub' }, 'Worker: active. Lazy: doing nothing. Traitor: doing nothing and blocking another piece.')));
    feedbackBox();
    const btns = h('div', { class: 'btn-grid' }); btns.style.gridTemplateColumns = '1fr 1fr 1fr';
    p.append(btns);
    const labels = {};
    const ask = () => {
      const [sq] = s.pieces[i];
      const marks = {}; Object.entries(labels).forEach(([k, v]) => { marks[k] = v; });
      marks[sqIdx(sq)] = 'hint';
      show(pos, { marks });
      btns.innerHTML = '';
      cats.forEach(([k, label]) => btns.append(VGUI.button(label, () => answer(k))));
      if (!V.fb.innerHTML) feedback(null, `Piece ${i + 1} of ${s.pieces.length}: the highlighted piece on <b>${sq}</b>.`);
    };
    const answer = k => {
      const [sq, want, why] = s.pieces[i];
      const ok = k === want;
      if (ok) right++;
      labels[sqIdx(sq)] = ok ? 'good' : 'bad';
      feedback(ok, `<b>${sq}: ${ok ? 'right' : 'it is ' + want}.</b> ${why}` + (i + 1 < s.pieces.length ? `<br><br>Next: the piece on <b>${s.pieces[i + 1][0]}</b>.` : ''));
      i++;
      if (i < s.pieces.length) return ask();
      show(pos, { marks: labels });
      record(right >= s.pieces.length - 1);
      btns.remove();
      navRow('Next', advance);
    };
    ask();
  }

  // ---- real-game puzzle (find the first winning move)
  function puzzleEx(s) {
    const H = T();
    const x = H && H.puzzlePositions(o => (o.z.themes || []).includes(s.theme) && !(V.usedPz || []).includes(o.z.fen));
    if (!x) return skip();
    (V.usedPz = V.usedPz || []).push(x.z.fen);
    const me = x.p1.turn;
    const lm = [C.mFrom(x.m0), C.mTo(x.m0)];
    show(x.p1, { flipped: me === C.BLACK, interactive: me, lastMove: lm, animate: lm });
    const p = panelTop();
    p.append(h('div', { class: 'tk-q v-inset' }, h('b', {}, s.prompt), h('div', { class: 'vz-sub' }, `You play ${me === C.WHITE ? 'White' : 'Black'}. Your opponent just played ${x.p0.san(x.m0, x.p0.legalMoves())}.`)));
    feedbackBox();
    const g = h('div', { class: 'btn-grid' }); g.style.gridTemplateColumns = '1fr';
    g.append(VGUI.button('Show answer', () => done(false, null)));
    p.append(g);
    const done = (ok, text) => {
      V.onMove = null;
      const after = new C.Position(x.p1.fen()); after.make(x.t1);
      show(after, { flipped: me === C.BLACK, lastMove: [C.mFrom(x.t1), C.mTo(x.t1)], animate: [C.mFrom(x.t1), C.mTo(x.t1)] });
      record(ok);
      feedback(ok, text || `<b>The winning move was ${x.p1.san(x.t1, x.p1.legalMoves())}.</b>`);
      g.remove();
      navRow('Next', advance);
    };
    V.onMove = m => {
      V.onMove = null;
      if (m === x.t1) return done(true, `<b>${x.p1.san(m, x.p1.legalMoves())}! That is the move from the game.</b>`);
      const after = new C.Position(x.p1.fen()); after.make(m);
      show(after, { flipped: me === C.BLACK, lastMove: [C.mFrom(m), C.mTo(m)] });
      feedback(null, '<span class="tk-busy">Checking...</span>');
      judge(x.p1, m, null, 30, r => {
        if (!V) return;
        if (r.ok) return done(true, `<b>${r.san} works too.</b> The game move was <b>${x.p1.san(x.t1, x.p1.legalMoves())}</b>.`);
        done(false, `<b>${r.san} misses it.</b> The winning move was <b>${x.p1.san(x.t1, x.p1.legalMoves())}</b>.`);
      });
    };
  }

  // ---- prophylaxis: stop the opponent's idea (real games)
  function prophyEx(s) {
    const H = T();
    let x = null, q = null;
    for (let t = 0; t < 30 && H; t++) { x = H.puzzlePositions(); if (x && (q = H.passMove(x.p1))) break; }
    if (!q) return skip();
    const me = q.turn, idea = x.t1, ideaSan = x.p1.san(idea, x.p1.legalMoves());
    show(q, { flipped: me === C.BLACK, interactive: me });
    const p = panelTop();
    p.append(h('div', { class: 'tk-q v-inset' }, h('b', {}, s.prompt), h('div', { class: 'vz-sub' }, `You play ${me === C.WHITE ? 'White' : 'Black'}. First imagine it is their move: what would they play?`)));
    feedbackBox();
    const g = h('div', { class: 'btn-grid' }); g.style.gridTemplateColumns = '1fr';
    g.append(VGUI.button('Show their idea', () => { V.peeked = true; ctx.bv.arrows([[C.mFrom(idea), C.mTo(idea), 'red']]); feedback(null, `They want <b>${ideaSan}</b> (red arrow). Now stop it.`); }));
    p.append(g);
    V.peeked = false;
    V.onMove = m => {
      V.onMove = null;
      const after = new C.Position(q.fen()); after.make(m);
      show(after, { flipped: me === C.BLACK, lastMove: [C.mFrom(m), C.mTo(m)] });
      feedback(null, '<span class="tk-busy">Checking...</span>');
      later(() => {
        const base = H.evalFor(q, 300);
        const r = H.moveLoss(q, m, base);
        const ok = r.loss <= 150 || r.mine >= -60;
        record(ok && !V.peeked);
        const bestSan = base.best ? q.san(base.best, q.legalMoves()) : '';
        let txt = ok ? `<b>Good.</b> ${q.san(m, q.legalMoves())} deals with their idea, <b>${ideaSan}</b>.` : `<b>That doesn't stop it.</b> They wanted <b>${ideaSan}</b>${r.reply ? `, and now they play <b>${after.san(r.reply, after.legalMoves())}</b>` : ''}.`;
        if (!ok && bestSan) txt += ` A good answer was <b>${bestSan}</b> (blue arrow).`;
        const arrows = [[C.mFrom(idea), C.mTo(idea), 'red']];
        if (!ok && base.best) arrows.push([C.mFrom(base.best), C.mTo(base.best), 'blue']);
        ctx.bv.arrows(ok ? [] : arrows);
        feedback(ok, txt);
        g.remove();
        navRow('Next', advance);
      });
    };
  }

  // ---- opening theory: play the book move
  function bookEx(s) {
    const lib = (window.Openings && Openings.library || []).filter(l => l.uci && l.uci.length >= 6 && !(V.usedBook || []).includes(l.name));
    if (!lib.length) return skip();
    const l = pick(lib);
    (V.usedBook = V.usedBook || []).push(l.name);
    const ply = 3 + Math.floor(Math.random() * Math.min(5, l.uci.length - 3));
    const pos = new C.Position();
    const sans = [];
    for (let i = 0; i < ply; i++) { const m = pos.uciToMove(l.uci[i]); sans.push(pos.san(m, pos.legalMoves())); pos.make(m); }
    const me = pos.turn;
    const book = Openings.bookMoves(pos.fen()).map(b => b.uci);
    const lastM = pos.stack.length ? pos.stack[pos.stack.length - 1].m : 0;
    show(pos, { flipped: me === C.BLACK, interactive: me, lastMove: lastM ? [C.mFrom(lastM), C.mTo(lastM)] : null });
    const p = panelTop();
    const line = sans.map((x, i) => (i % 2 === 0 ? `${i / 2 + 1}.` : '') + x).join(' ');
    p.append(h('div', { class: 'tk-q v-inset' }, h('b', {}, s.prompt), h('div', { class: 'vz-sub mono' }, line)));
    feedbackBox();
    const g = h('div', { class: 'btn-grid' }); g.style.gridTemplateColumns = '1fr';
    const answerSan = () => { const m = pos.uciToMove(l.uci[ply]); return pos.san(m, pos.legalMoves()); };
    g.append(VGUI.button('Show answer', () => end(false, `<b>Theory is ${answerSan()}.</b>`)));
    p.append(g);
    const end = (ok, text) => {
      V.onMove = null;
      const m = pos.uciToMove(l.uci[ply]);
      const after = new C.Position(pos.fen()); after.make(m);
      show(after, { flipped: me === C.BLACK, lastMove: [C.mFrom(m), C.mTo(m)] });
      record(ok);
      feedback(ok, `${text} This is the <b>${l.name}</b>.` + (l.desc ? ` ${l.desc}` : ''));
      g.remove();
      navRow('Next', advance);
    };
    V.onMove = m => {
      const u = C.moveToUci(m);
      if (book.includes(u)) return end(true, `<b>${pos.san(m, pos.legalMoves())}. That's theory.</b>`);
      end(false, `<b>${pos.san(m, pos.legalMoves())} is not the main line.</b> Theory is <b>${answerSan()}</b>.`);
    };
  }

  function skip() { V.results[V.k] = null; advance(); }

  // ---- finish
  function finish() {
    const m = V.m, total = m.steps.filter((s, i) => s.ex && V.results[i] != null).length || 1;
    const acc = V.ok / total;
    const stars = acc >= 0.9 ? 3 : acc >= 0.65 ? 2 : acc >= 0.35 ? 1 : 0;
    const prev = ctx.store.get('gm:' + m.id);
    ctx.store.set('gm:' + m.id, { stars: Math.max(stars, prev ? prev.stars : 0), acc: Math.max(acc, prev ? prev.acc : 0) });
    show(new C.Position(), {});
    const p = panelTop();
    p.append(h('div', { class: 'vz-end v-inset' }, h('div', { class: 'vz-end-stars' }, starRow(stars)),
      h('div', { class: 'vz-end-row' }, h('b', {}, `${V.ok} / ${total}`), h('span', {}, 'exercises solved')),
      h('p', {}, `Now use ${m.short}'s ideas in your own games. Pick one principle and focus on it for a few games.`)));
    const g = h('div', { class: 'btn-grid' }); g.style.gridTemplateColumns = '1fr 1fr';
    m.practice.forEach(([label, target], i) => g.append(VGUI.button(label, () => { const c = ctx; stop(); c.go(target); }, i === 0 ? 'primary' : '')));
    g.append(VGUI.button('Try again', () => start(m.id, ctx)), VGUI.button('All players', quit));
    p.append(g);
  }

  function onMove(m) { if (V && V.onMove) V.onMove(m); }

  window.Masters = { MASTERS, renderHub, start: (id, c) => start(id, c), stop, onMove, active: () => !!V,
    debug: () => (V ? { id: V.m.id, k: V.k, frame: V.frame, ok: V.ok, step: V.m.steps[V.k] && (V.m.steps[V.k].ex || 'page'), move: !!V.onMove, fen: ctx.bv.pos && ctx.bv.pos.fen ? ctx.bv.pos.fen() : null } : null) };
})();
