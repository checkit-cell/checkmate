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
        { page: 'Who was Capablanca?', text: [
          'The Cuban champion was famous for games that looked <b>effortless</b>. He rarely went into long, messy calculations. He picked the clear move, traded into endgames he understood, and won them.',
          'His book <i>Chess Fundamentals</i> (1921) teaches the same approach: simple principles, endgames first.',
          'This course is for you if you like <b>clean, logical positions</b> more than wild attacks.'] },
        { page: 'Simplify when you are ahead', fen: '3r2k1/5pp1/7p/3q4/4Q3/2B4P/PP3PP1/R5K1 w - - 0 1', arrows: [['e4', 'd5', 'green']],
          text: ['When you are up material, <b>trade pieces, not pawns</b>. Every trade makes your extra piece count for more, and takes away your opponent\'s chances to attack.',
            'Here White is a bishop up. Trading queens with Qxd5 leaves Black with nothing to play for.'] },
        { page: 'Learn the endgame first', fen: '6k1/pp3ppp/8/8/4P3/1P6/P4PPP/6K1 w - - 0 1', arrows: [['g1', 'f1', 'green'], ['f1', 'e2', 'green']],
          text: ['In the endgame the king stops hiding and becomes a <b>strong attacking piece</b>. Bring it towards the center as soon as the queens are gone.',
            'Capablanca advised studying endgames before anything else: they teach you what each piece can really do.'] },
        { page: 'Calculate short and exact', text: [
          'Capablanca did not look 15 moves ahead. He looked at the <b>forcing moves</b> (checks, captures, threats), calculated two or three moves of each line <b>accurately</b>, and stopped.',
          'If a short, clear line wins, take it. A line you can see to the end beats a brilliant one you can\'t.'] },
        { page: 'Every move has a purpose', text: [
          'Don\'t make pawn moves "just because". Each pawn move leaves squares behind it that can never be protected by that pawn again.',
          'Ask before each quiet move: <b>which piece gets better, or which weakness of theirs do I attack?</b>'] },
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
        { page: 'Who was Bobby Fischer?', text: [
          'The American champion beat Boris Spassky in Reykjavík in 1972. He prepared his openings more deeply than anyone of his time, called 1.e4 "best by test", and played with a rare clarity: <b>every piece had a job</b>.',
          'He also invented Fischer Random (Chess960), which you can play in our Variants section.',
          'This course is for you if you want <b>active pieces and clear plans</b>, and you like knowing your openings well.'] },
        { page: 'Workers, lazy pieces and traitors', fen: 'r1bq1rk1/pp3ppp/2n1pn2/3p4/2PP4/2PB4/P2NQPPP/R1B2RK1 w - - 0 1',
          marks: { d3: 'good', d2: 'bad', c1: 'hint', a1: 'hint' },
          text: ['A popular coaching method (it is usually credited to the Soviet chess school) sorts every piece into three groups:',
            '<b>Workers</b> (green): active pieces that help your plan. The d3 bishop aims at Black\'s king.',
            '<b>Lazy pieces</b> (blue): pieces doing nothing, like the c1 bishop and the a1 rook.',
            '<b>Traitors</b> (red): pieces that do nothing <i>and</i> get in the way of others. The d2 knight blocks the c1 bishop.',
            'Fischer\'s games are a great example: he kept turning lazy pieces into workers until all of them pointed at a target.'] },
        { page: 'Fix the traitors first', fen: 'r1bq1rk1/pp3ppp/2n1pn2/3p4/2PP4/2PB4/P2NQPPP/R1B2RK1 w - - 0 1', arrows: [['d2', 'f3', 'green'], ['c1', 'a3', 'green']],
          text: ['A traitor costs you two pieces: itself and the one it blocks. Moving the d2 knight to f3 turns it into a worker <b>and</b> frees the c1 bishop.',
            'When you don\'t know what to do, find your traitors and lazy pieces and give them work.'] },
        { page: 'Rooks to open files and the 7th rank', fen: '2r3k1/pp3ppp/8/8/8/7P/PP3PP1/3R2K1 w - - 0 1', arrows: [['d1', 'd7', 'green']],
          text: ['Rooks need open files. Once a rook reaches the 7th rank, it attacks the pawns from the side, where they can\'t defend each other, and traps the enemy king.',
            'Note White\'s h3 pawn: a little "air" for the king, so the back rank can\'t be mated while the rook is away.'] },
        { page: 'Know your openings, understand your plans', text: [
          'Fischer studied openings deeply, but he also understood the <b>plans</b> behind them. Moves you memorise without the reason are forgotten the moment the opponent leaves the book.',
          'Our Opening courses explain every move. Pick one or two openings and learn them properly.'] },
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
        { page: 'Who was Mikhail Tal?', text: [
          'Known as the "Magician from Riga", Tal became World Champion at 23 with a style nobody had seen: he gave away pieces to rip open the position and <b>drown his opponents in complications</b>.',
          'This course is for you if you love <b>attacking the king</b> and don\'t mind being a pawn or a piece down for it.'] },
        { page: 'Initiative beats material', text: [
          'The <b>initiative</b> means you are the one making threats, and your opponent has to answer them. While they answer, they can\'t carry out their own plans.',
          'A pawn or even a piece is often a fair price for a lasting initiative, especially against a king with few defenders.'] },
        { page: 'Open lines to the king', fen: 'r1bq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 1', arrows: [['d3', 'h7', 'red'], ['f3', 'g5', 'green'], ['d1', 'h5', 'green']],
          text: ['The classic <b>Greek gift</b>: Bxh7+ Kxh7, Ng5+ and Qh5. The bishop is sacrificed to drag the king out, and the knight and queen arrive with checks and mate threats.',
            'Look for it when you have a bishop on d3, a knight that can reach g5, a queen that can reach h5, and no black knight on f6 to defend h7.'] },
        { page: 'Calculate the forcing moves', text: [
          'Tal\'s sacrifices worked because he saw the <b>forcing</b> replies: checks and captures leave the opponent very few choices, so you can calculate them.',
          'Before you sacrifice, ask: after my sacrifice, what are their checks, captures and threats? If you can\'t answer, the sacrifice is a gamble.'] },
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
        { page: 'Who was Tigran Petrosian?', text: [
          '"Iron Tigran" was famously hard to beat. His secret was <b>prophylaxis</b>: before thinking about his own plans, he asked what his opponent wanted, and stopped it.',
          'This course is for you if you <b>lose games to surprise attacks</b>, or you like solid positions where the opponent slowly runs out of ideas.'] },
        { page: 'Ask: what do they want?', text: [
          'Every few moves, imagine it is your opponent\'s turn again. <b>What would they play?</b> A check? A knight jump? A pawn break?',
          'If their best idea is dangerous, stopping it is often your best move, even if it looks quiet.'] },
        { page: 'Stop it cheaply', fen: 'r2q1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PP1/R2Q1RK1 w - - 0 1', arrows: [['c6', 'b4', 'red'], ['a2', 'a3', 'green']],
          text: ['Here Black would like ...Nb4, hitting the d3 bishop. A little a2–a3 takes the b4 square away for good.',
            'The best prophylactic moves are cheap: a pawn move or a piece step that kills a plan.'] },
        { page: 'Give back material to stay safe', text: [
          'Petrosian often gave up the exchange (a rook for a bishop or knight) to destroy the opponent\'s most dangerous piece or plan.',
          'Being slightly down in material is fine if the opponent has no way to make progress.'] },
        { ex: 'find', fen: '4r1k1/pp2qppp/8/8/8/1B6/PPQ2PPP/3R2K1 w - - 0 1', good: ['h3', 'g3', 'h4', 'f3'], prompt: 'You are a bishop up. What is Black threatening, and how do you stop it?',
          hint: 'Look at the e-file and at your back rank.', why: 'Black threatens ...Qe1+ Rxe1 Rxe1 mate. Giving your king "air" (h3, for example) ends all back-rank tricks for good.' },
        { ex: 'find', fen: 'r2q1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PP1/R2Q1RK1 w - - 0 1', good: ['a3'], prompt: 'Find the quiet move that stops Black\'s knight.',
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
        { page: 'Who was Aron Nimzowitsch?', text: [
          'Nimzowitsch never became champion, but his book <i>My System</i> shaped how strong players think about strategy. He was a leader of the "hypermodern" school, which controlled the center with pieces from a distance instead of occupying it with pawns.',
          'This course is for you if you like to <b>understand why</b> a move is good, not just that it is.'] },
        { page: 'Blockade passed pawns', fen: '3r1bk1/pp3ppp/8/8/3p4/8/PP3PPP/2R1N1K1 w - - 0 1', arrows: [['e1', 'd3', 'green']],
          text: ['A passed pawn wants to run. The best way to stop it is to put a piece <b>directly in front of it</b>, and the knight is the best blockader: it keeps working from that square.',
            'Here Nd3 stops the d-pawn for good.'] },
        { page: 'Overprotect your strong points', text: [
          'If one square or pawn is the key to your position (a strong central pawn, an outpost), defend it <b>more times than it is attacked</b>.',
          'Overprotection sounds passive, but the defending pieces end up well placed, and you can move any one of them later without worrying.'] },
        { page: 'Restrain, blockade, destroy', text: [
          'Nimzowitsch\'s plan against an enemy pawn: first <b>restrain</b> it (control the square in front of it), then <b>blockade</b> it (put a piece there), then <b>destroy</b> it (attack it with everything).'] },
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
        { page: 'Who was Garry Kasparov?', text: [
          'Kasparov was world number one for about twenty years. He was known for <b>deep opening preparation</b> and for <b>dynamic</b> play: active pieces and the initiative counted for more than a perfect pawn structure.',
          'This course is for you if you enjoy <b>studying openings</b> and want to come out of the opening with a plan and good pieces.'] },
        { page: 'Prepare your openings', text: [
          'Strong players don\'t play the opening from scratch. They know the main lines, so they spend their thinking time where it matters.',
          'But memorising is not enough: for each move of your opening, know <b>why</b> it is played. That is what lets you punish an opponent who leaves the book.'] },
        { page: 'Dynamic beats static', text: [
          'A "static" advantage lasts (a better pawn structure, the bishop pair). A "dynamic" one has to be used now (a lead in development, an attack).',
          'If you have the dynamic advantage, <b>act fast</b>: open lines, make threats. If you wait, it disappears.'] },
        { page: 'How to train like this', text: [
          'Pick one opening for White and one defense against 1.e4 and 1.d4 from our Opening courses. Learn them, then practise them in the drill and the quiz.',
          'The exercises below test whether you know the theory move in real openings from our library.'] },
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
        { page: 'Who is Magnus Carlsen?', text: [
          'The Norwegian held the world title for ten years and the highest rating ever reached. He often avoids sharp opening theory, gets a <b>playable position</b>, and then outplays opponents move by move, often deep into the endgame.',
          'This course is for you if you like <b>long, patient games</b> and want to win "equal" positions.'] },
        { page: 'A playable position is enough', text: [
          'You don\'t need a big advantage after the opening. A solid position with chances is enough, as long as <b>you understand it</b> better than your opponent.'] },
        { page: 'Keep playing', text: [
          'Many games are drawn because one player gives up on an "equal" position. Keep making small improvements: a better square for a piece, a pawn moved to gain space, the king one step closer.',
          'Opponents tire and make mistakes. Small edges add up.'] },
        { page: 'The king is a fighter', fen: '8/pp3kpp/8/8/8/1P3P2/P5PP/6K1 w - - 0 1', arrows: [['g1', 'f2', 'green'], ['f2', 'e3', 'green']],
          text: ['With the queens off, march the king to the center. It defends your pawns, attacks theirs, and supports your passed pawns.'] },
        { page: 'Rooks behind passed pawns', fen: '1r4k1/5ppp/8/8/P7/8/5PPP/2R3K1 w - - 0 1', arrows: [['c1', 'a1', 'green']],
          text: ['Put your rook <b>behind</b> your passed pawn. The further the pawn advances, the more squares the rook controls. A rook in front of its own pawn just gets in the way.'] },
        { ex: 'find', fen: '8/pp3kpp/8/8/8/1P3P2/P5PP/6K1 w - - 0 1', good: ['Kf2'], prompt: 'Queens are gone. Start the squeeze.',
          hint: 'Which piece has the most to gain from moving?', why: 'Kf2 and then Ke3 brings the king to the center, where it supports your pawns and attacks Black\'s.' },
        { ex: 'find', fen: '1r4k1/5ppp/8/8/P7/8/5PPP/2R3K1 w - - 0 1', good: ['Ra1'], prompt: 'Where does your rook belong?',
          hint: 'Think about where the rook will be strongest as the pawn runs.', why: 'Ra1 puts the rook behind the passed pawn. Every pawn step now gives the rook more room.' },
        { ex: 'find', fen: '6k1/pp3ppp/8/8/4P3/1P6/P4PPP/6K1 w - - 0 1', good: ['Kf1'], prompt: 'A pawn up. Make the most of it.',
          hint: 'Your king is still on its back rank.', why: 'Kf1–e2–d3: the active king is the extra piece in pawn endgames.' },
      ],
      practice: [['Play a bot', 'bot'], ['Lessons: endgames', 'lessons']],
    },
    {
      id: 'morphy', name: 'Paul Morphy', short: 'Morphy', initials: 'PM', hue: 45,
      title: 'The best player of the 1850s', styles: ['attack', 'openings'],
      tagline: 'Fast development, open lines and attacks that come from good opening play.',
      steps: [
        { page: 'Who was Paul Morphy?', text: [
          'The American genius beat the best players of the 1850s, then retired from chess. His games are still the best lessons on <b>development</b>: get your pieces out fast, open the position, and attack before the opponent is ready.',
          'This course is for you if you are <b>newer to chess</b> or want to win more games quickly out of the opening.'] },
        { page: 'Develop fast', text: [
          'Each move in the opening should bring a new piece into play. Moving the same piece twice, or grabbing pawns, gives your opponent free moves.',
          'Count the pieces that are developed on each side. If you have more, you are allowed to attack.'] },
        { page: 'Open lines when you are ahead', text: [
          'A lead in development only matters if your pieces can reach the enemy. <b>Open files and diagonals</b> towards the king, even at the cost of a pawn or a piece.',
          'The famous "Opera Game" (Paris, 1858) shows this perfectly. The next three exercises come from it.'] },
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
    ctx.bv.set(pos, { flipped: !!o.flipped, interactive: o.interactive == null ? null : o.interactive, lastMove: o.lastMove || null, animate: o.animate || null });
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
    g.append(VGUI.button('Back', () => { if (V.k > 0) { V.k--; step(); } }), VGUI.button(nextLabel || 'Next', onNext || advance, primary === false ? '' : 'primary'));
    ctx.panel.append(g);
    return g;
  }
  function advance() { V.k++; step(); }
  function record(ok) { if (V.results[V.k] == null) { V.results[V.k] = ok; if (ok) V.ok++; } }

  function step() {
    V.onTap = null; V.onMove = null;
    const s = V.m.steps[V.k];
    if (!s) return finish();
    if (s.page) return page(s);
    ({ find: findEx, classify: classifyEx, puzzle: puzzleEx, prophy: prophyEx, book: bookEx })[s.ex](s);
  }

  // ---- a principle page
  function page(s) {
    const pos = s.fen ? new C.Position(s.fen) : new C.Position();
    show(pos, { flipped: pos.turn === C.BLACK && !!s.fen, arrows: arr(s.arrows), marks: mk(s.marks) });
    const p = panelTop();
    p.append(h('div', { class: 'ln-text v-inset', html: `<h3>${s.page}</h3>` + s.text.map(t => `<p>${t}</p>`).join('') }));
    navRow('Next', advance);
  }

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
    debug: () => (V ? { id: V.m.id, k: V.k, ok: V.ok, step: V.m.steps[V.k] && (V.m.steps[V.k].ex || 'page'), move: !!V.onMove, fen: ctx.bv.pos && ctx.bv.pos.fen ? ctx.bv.pos.fen() : null } : null) };
})();
