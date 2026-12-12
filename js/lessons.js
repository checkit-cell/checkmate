/*
 * lessons.js — the Learn course. Each lesson is a list of steps:
 *   { text, fen, arrows: [['e2','e4','green']], marks: {e4:'hint'},
 *     task: { accept: ['d4d6'] | from: 'e4' | mate: true | seq: ['d5g8','a8g8','h6f7'], ok: 'feedback' },
 *     play: ['e2e4', ...]   // demonstration moves, played with the ▶ button
 *   }
 * Squares use normal names (e4). Promotion moves can be given without a piece (d7d8).
 */
(function (global) {
  'use strict';
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  const CHAPTERS = [
    {
      id: 'rules', title: 'How the pieces move', blurb: 'The board, the six pieces and how each one moves and captures.',
      lessons: [
        { id: 'board', title: 'The chessboard', steps: [
          { fen: START, text: 'Chess is played on a board of 64 squares. Each player starts with 16 pieces: a king, a queen, two rooks, two bishops, two knights and eight pawns. White always moves first, then the players take turns.' },
          { fen: START, marks: { d1: 'hint', d8: 'hint', h1: 'good' }, text: 'Columns are called files (a to h) and rows are ranks (1 to 8), so every square has a name, like e4. Two setup tips: the bottom-right square is always light ("light on the right"), and the queen starts on her own color: the white queen on d1, the black queen on d8.' },
        ] },
        { id: 'rook', title: 'The rook', steps: [
          { fen: '7k/8/8/8/3R4/8/8/K7 w - - 0 1', arrows: [['d4', 'd8'], ['d4', 'd1'], ['d4', 'a4'], ['d4', 'h4']], text: 'The rook moves in straight lines: up, down, left or right, as many squares as it likes. It cannot jump over other pieces. A rook is worth about 5 pawns.' },
          { fen: '7k/8/3p4/8/3R4/8/8/K7 w - - 0 1', task: { accept: ['d4d6'], ok: 'Nice! Pieces capture by moving onto the enemy piece\'s square.' }, text: 'Capture the black pawn with your rook.' },
        ] },
        { id: 'bishop', title: 'The bishop', steps: [
          { fen: '8/7k/8/8/3B4/8/8/K7 w - - 0 1', arrows: [['d4', 'h8'], ['d4', 'a7'], ['d4', 'g1'], ['d4', 'a1']], text: 'The bishop moves diagonally, any number of squares. A bishop always stays on the same color, so each side has a light-squared and a dark-squared bishop. It is worth about 3 pawns.' },
          { fen: '7k/8/8/5n2/8/3B4/8/K7 w - - 0 1', task: { accept: ['d3f5'], ok: 'Correct. The bishop took the knight along the diagonal.' }, text: 'Capture the knight with the bishop.' },
        ] },
        { id: 'queen', title: 'The queen', steps: [
          { fen: '8/7k/8/8/3Q4/8/8/K7 w - - 0 1', arrows: [['d4', 'd8'], ['d4', 'h4'], ['d4', 'h8'], ['d4', 'a7'], ['d4', 'a4'], ['d4', 'd1'], ['d4', 'a1'], ['d4', 'g1']], text: 'The queen combines the rook and the bishop: she moves any number of squares in a straight line or diagonally. She is the most powerful piece, worth about 9 pawns.' },
          { fen: '8/7k/1r6/8/3Q4/8/8/K7 w - - 0 1', task: { accept: ['d4b6'], ok: 'Great. Always look for free pieces you can take.' }, text: 'Capture the rook with your queen.' },
        ] },
        { id: 'king', title: 'The king', steps: [
          { fen: '8/8/8/8/4K3/8/8/7k w - - 0 1', marks: { d5: 'hint', e5: 'hint', f5: 'hint', d4: 'hint', f4: 'hint', d3: 'hint', e3: 'hint', f3: 'hint' }, text: 'The king moves one square in any direction. The king can never move to a square where it could be captured. If your king is attacked, you must deal with it right away. Protecting your king is the whole point of the game.' },
          { fen: '8/8/8/8/4K3/8/8/7k w - - 0 1', task: { from: 'e4', ok: 'Good. One square at a time.' }, text: 'Move your king one square in any direction.' },
        ] },
        { id: 'knight', title: 'The knight', steps: [
          { fen: '7k/8/8/8/4N3/8/8/K7 w - - 0 1', marks: { d6: 'hint', f6: 'hint', g5: 'hint', g3: 'hint', f2: 'hint', d2: 'hint', c3: 'hint', c5: 'hint' }, text: 'The knight moves in an L shape: two squares in one direction, then one square to the side. It is the only piece that can jump over other pieces. A knight is worth about 3 pawns.' },
          { fen: '7k/8/8/3p4/8/4N3/8/K7 w - - 0 1', task: { accept: ['e3d5'], ok: 'Exactly. Knights are tricky because they attack in unusual ways.' }, text: 'Capture the pawn with your knight.' },
        ] },
        { id: 'pawn', title: 'The pawn', steps: [
          { fen: START, arrows: [['e2', 'e4'], ['d2', 'd3']], text: 'Pawns move straight forward one square. On its very first move a pawn may move two squares. Pawns never move backward.' },
          { fen: '7k/8/8/8/8/8/4P3/K7 w - - 0 1', task: { accept: ['e2e4'], ok: 'Good. Only a pawn\'s first move can be two squares.' }, text: 'Move the pawn forward two squares.' },
          { fen: '7k/8/8/8/3p4/4P3/8/K7 w - - 0 1', task: { accept: ['e3d4'], ok: 'Right: pawns move straight but capture diagonally.' }, text: 'Pawns capture one square diagonally forward. Capture the black pawn.' },
        ] },
      ],
    },
    {
      id: 'special', title: 'Special moves', blurb: 'Castling, en passant and promotion.',
      lessons: [
        { id: 'castling', title: 'Castling', steps: [
          { fen: 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1', arrows: [['e1', 'g1'], ['h1', 'f1']], text: 'Castling moves your king to safety and brings a rook into play, all in one move. The king moves two squares toward a rook, and the rook jumps to the other side of the king. You may castle only if: neither piece has moved, the squares between them are empty, and the king is not in check and does not pass through or land on an attacked square.' },
          { fen: 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1', task: { accept: ['e1g1'], ok: 'That\'s kingside castling, written O-O.' }, text: 'Castle kingside: move your king two squares to the right.' },
          { fen: 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1', task: { accept: ['e1c1'], ok: 'That\'s queenside castling, written O-O-O.' }, text: 'Now castle queenside: move your king two squares to the left.' },
        ] },
        { id: 'enpassant', title: 'En passant', steps: [
          { fen: 'r1bqkbnr/ppp1pppp/2n5/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3', arrows: [['d7', 'd5', 'blue']], text: 'Black just moved a pawn two squares, landing right beside your pawn on e5. On the very next move only, you may capture it "in passing" (en passant) as if it had moved just one square.' },
          { fen: 'r1bqkbnr/ppp1pppp/2n5/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3', task: { accept: ['e5d6'], ok: 'En passant! Your pawn lands on d6 and the d5 pawn disappears.' }, text: 'Capture the d5 pawn en passant by moving your pawn to d6.' },
        ] },
        { id: 'promotion', title: 'Promotion', steps: [
          { fen: '7k/3P4/8/8/8/8/8/K7 w - - 0 1', arrows: [['d7', 'd8']], marks: { d8: 'good' }, tags: { d8: ['= queen', 'good'] }, text: 'When a pawn reaches the last rank it must be promoted: it turns into a queen, rook, bishop or knight of your choice. Almost always you pick a queen.' },
          { fen: '7k/3P4/8/8/8/8/8/K7 w - - 0 1', task: { accept: ['d7d8'], ok: 'Promoted! A pawn that runs all the way can become a new queen.' }, text: 'Push the pawn to promote it.' },
        ] },
      ],
    },
    {
      id: 'check', title: 'Check, checkmate and draws', blurb: 'How games are won and drawn.',
      lessons: [
        { id: 'check', title: 'Check', steps: [
          { fen: '4k3/8/8/8/8/8/8/4R1K1 b - - 0 1', arrows: [['e1', 'e8', 'red']], text: 'When a king is attacked it is in check. The player in check must get out of check immediately. There are three ways: move the king, block the attack, or capture the attacking piece.' },
          { fen: '4r2k/8/8/8/8/8/8/4K3 w - - 0 1', task: { from: 'e1', ok: 'Safe. Moving the king off the file escapes the check.' }, text: 'Your king is in check from the rook. Move the king out of check.' },
          { fen: '4r2k/8/8/8/8/8/3B1P2/4K3 w - - 0 1', task: { accept: ['d2e3'], ok: 'Blocked! The bishop stands between the rook and your king, and the f2 pawn protects it.' }, text: 'This time, block the check with your bishop.' },
          { fen: '7k/8/8/8/8/8/4q3/4K3 w - - 0 1', task: { accept: ['e1e2'], ok: 'The queen was unprotected, so your king could simply take it.' }, text: 'The queen gives check, but nothing protects it. Capture it with the king.' },
        ] },
        { id: 'mate', title: 'Checkmate', steps: [
          { fen: '3R2k1/5ppp/8/8/8/8/8/6K1 b - - 0 1', arrows: [['d8', 'g8', 'red'], ['d8', 'h8', 'red']], marks: { g8: 'bad', f7: 'hint', g7: 'hint', h7: 'hint' }, tags: { g8: ['mate', 'bad'], g7: ['blocks', 'info'] }, text: 'Checkmate is check with no way out: the king cannot move to safety, the check cannot be blocked, and the attacker cannot be captured. Checkmate ends the game. This is a back-rank mate: Black\'s own pawns trap the king.' },
          { fen: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', task: { mate: true, ok: 'Checkmate! The king has no escape squares.' }, text: 'Deliver checkmate in one move.' },
          { fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', task: { mate: true, ok: 'Scholar\'s Mate! f7 was defended only by the king.' }, text: 'This position comes from a real opening mistake. Find the checkmate.' },
        ] },
        { id: 'stalemate', title: 'Stalemate and draws', steps: [
          { fen: '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', marks: { h8: 'hint', g8: 'bad', g7: 'bad', h7: 'bad' }, tags: { h8: ['no check', 'info'], g8: ['covered', 'bad'] }, text: 'Stalemate: it is Black\'s turn, the king is NOT in check, but Black has no legal move. Stalemate is a draw! Be careful when you are winning.' },
          { fen: '7k/8/6K1/8/8/8/8/5Q2 w - - 0 1', task: { mate: true, ok: 'Checkmate, not stalemate. Qf7?? would have been stalemate.' }, text: 'Checkmate Black in one move, and don\'t stalemate!' },
          { fen: '8/8/4k3/8/8/3NK3/8/8 w - - 0 1', tags: { d3: ['not enough', 'info'] }, text: 'Other draws: insufficient material (for example king and knight against king can never checkmate), threefold repetition of the same position, the 50-move rule (50 moves each with no capture or pawn move), and agreement between the players.' },
        ] },
      ],
    },
    {
      id: 'material', title: 'Piece values and trades', blurb: 'Counting material and making good captures.',
      lessons: [
        { id: 'values', title: 'What pieces are worth', steps: [
          { fen: START, text: 'Approximate values: pawn 1, knight 3, bishop 3, rook 5, queen 9. The king is priceless. Use these numbers to decide whether a capture or a trade is good for you.' },
          { fen: '6k1/8/2n5/8/2R1p3/8/8/6K1 w - - 0 1', tags: { e2: ['1', 'info'], g1: ['3', 'info'], f1: ['3', 'info'], h1: ['5', 'info'], d1: ['9', 'info'], e1: ['king', 'good'] }, task: { accept: ['c4c6'], ok: 'Correct: a knight (3) is worth more than a pawn (1).' }, text: 'Your rook can take a pawn or a knight. Take the more valuable piece.' },
          { fen: '6k1/5ppp/8/8/3q4/8/5PPP/3R2K1 w - - 0 1', task: { accept: ['d1d4'], ok: 'You won a queen for nothing.' }, text: 'Look for pieces that are attacked and undefended ("hanging"). Win the black queen.' },
        ] },
      ],
    },
    {
      id: 'tactics', title: 'Tactics', blurb: 'Forks, pins, skewers and discovered attacks.',
      lessons: [
        { id: 'fork', title: 'The fork', steps: [
          { fen: 'r3k3/2N5/8/8/8/8/8/4K3 b - - 0 1', arrows: [['c7', 'e8', 'red'], ['c7', 'a8', 'red']], text: 'A fork is one piece attacking two or more enemy pieces at once. The opponent can only save one. Knights are famous for forks: here the knight checks the king and attacks the rook.' },
          { fen: 'r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', task: { accept: ['b5c7'], ok: 'Fork! After the king moves, you take the rook.' }, text: 'Find the knight fork.' },
          { fen: '7k/8/8/2n1b3/8/3P4/8/K7 w - - 0 1', task: { accept: ['d3d4'], ok: 'Even a pawn can fork. One of the pieces will fall.' }, text: 'Fork two pieces with a pawn.' },
        ] },
        { id: 'pin', title: 'The pin', steps: [
          { fen: '4k3/8/2n5/1B6/8/8/8/4K3 b - - 0 1', arrows: [['b5', 'e8', 'red']], text: 'A pin attacks a piece that cannot move without exposing a more valuable piece behind it. Here the knight on c6 is pinned: if it moves, the black king is in check, so it is not allowed to.' },
          { fen: '4k3/8/8/4q3/8/8/5K2/R7 w - - 0 1', task: { accept: ['a1e1'], ok: 'The queen is pinned to the king. The best Black can do is give it up for your rook.' }, text: 'Pin the queen to the king.' },
        ] },
        { id: 'skewer', title: 'The skewer', steps: [
          { fen: 'q7/8/8/3k4/8/5B2/8/7K b - - 0 1', arrows: [['f3', 'a8', 'red']], text: 'A skewer is a pin in reverse: the more valuable piece is in front. When it moves out of the way, you capture the piece behind it.' },
          { fen: 'q7/8/8/3k4/6B1/8/8/7K w - - 0 1', task: { accept: ['g4f3'], ok: 'Skewer! The king must move and the queen behind it falls.' }, text: 'Check the king so that you win the queen behind it.' },
        ] },
        { id: 'discovered', title: 'Discovered attack', steps: [
          { fen: '3qk3/8/8/8/8/3B4/8/3RK3 w - - 0 1', arrows: [['d1', 'd8', 'red']], text: 'A discovered attack happens when one piece moves out of the way and uncovers an attack by another piece. If the moving piece also gives check, it is devastating.' },
          { fen: '3qk3/8/8/8/8/3B4/8/3RK3 w - - 0 1', task: { accept: ['d3b5', 'd3g6'], ok: 'The bishop checks the king and uncovers your rook\'s attack on the queen.' }, text: 'Move the bishop with check and win the queen.' },
        ] },
        { id: 'patterns', title: 'Checkmate patterns', steps: [
          { fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', task: { mate: true, ok: 'Back-rank mate.' }, text: 'Back-rank mate: the king is boxed in by its own pawns. Mate in one.' },
          { fen: '6r1/4N1pk/8/8/8/8/PP6/K3R3 w - - 0 1', task: { mate: true, ok: 'Anastasia\'s Mate: knight and rook together.' }, text: 'Anastasia\'s Mate: the knight covers the escape squares. Mate in one.' },
          { fen: 'r6k/6pp/7N/3Q4/8/8/1q3PPP/6K1 w - - 0 1', task: { seq: ['d5g8', 'a8g8', 'h6f7'], ok: 'Smothered mate! The king was surrounded by its own pieces.' }, text: 'Smothered mate (Philidor\'s Legacy): sacrifice your queen so Black\'s rook blocks its own king, then mate with the knight. Two moves.' },
        ] },
      ],
    },
    {
      id: 'openings101', title: 'Opening principles', blurb: 'How to start a game well.',
      lessons: [
        { id: 'principles', title: 'The three golden rules', steps: [
          { fen: START, arrows: [['e2', 'e4', 'green'], ['d2', 'd4', 'green']], marks: { d4: 'hint', e4: 'hint', d5: 'hint', e5: 'hint' }, text: 'Rule 1: fight for the center. The four center squares (d4, e4, d5, e5) are the most important on the board. Pieces in the center control more squares.' },
          { fen: START, play: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'e1g1'], text: 'Rule 2: develop your pieces. Bring knights and bishops off the back rank quickly. Rule 3: castle early to keep your king safe. Press ▶ to watch a model start (the Italian Game).' },
          { fen: 'rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 2', play: ['b8c6', 'f1c4', 'g7g6', 'h5f3', 'g8f6'], text: 'Avoid bringing the queen out too early. Here White played 2.Qh5. Black develops with gain of time, attacking the queen, and soon leads in development. Press ▶.' },
          { fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', task: { accept: ['g7g6', 'd8e7', 'd8f6'], ok: 'f7 is defended. (...g6 even attacks the queen.)' }, text: 'White threatens Qxf7# (Scholar\'s Mate). Defend!' },
        ] },
      ],
    },
    {
      id: 'mates', title: 'Basic checkmates', blurb: 'Finishing the game with a queen or a rook.',
      lessons: [
        { id: 'kq', title: 'King and queen', steps: [
          { fen: 'k7/8/1K6/8/8/8/8/6Q1 w - - 0 1', task: { mate: true, ok: 'Mate. The queen covers the rank while your king guards the escape squares.' }, text: 'With king and queen against a lone king, drive the king to the edge, bring your king close, then mate. Finish it: mate in one.' },
        ] },
        { id: 'kr', title: 'King and rook', steps: [
          { fen: '7k/8/6K1/8/8/8/8/R7 w - - 0 1', task: { mate: true, ok: 'Mate with the rook on the back rank.' }, text: 'A rook can also mate a lone king on the edge when your king stands in front of it. Mate in one.' },
          { fen: 'k7/7R/8/8/8/8/8/6RK w - - 0 1', task: { mate: true, ok: 'The "ladder": one rook cuts off the king, the other mates.' }, text: 'With two rooks it is even easier: they take turns, like climbing a ladder. Mate in one.' },
        ] },
      ],
    },
    {
      id: 'endgames', title: 'Endgame basics', blurb: 'Opposition and the square of the pawn.',
      lessons: [
        { id: 'square', title: 'The square of the pawn', steps: [
          { fen: '7k/8/8/8/p7/8/8/4K3 w - - 0 1', marks: { a4: 'hint', d4: 'hint', a1: 'hint', d1: 'hint' }, text: 'Can a king catch a passed pawn? Imagine a square from the pawn to its promotion rank (here a4-d4-d1-a1). If the king can step into that square, it catches the pawn.' },
          { fen: '7k/8/8/8/p7/8/8/4K3 w - - 0 1', task: { accept: ['e1d2', 'e1d1'], ok: 'You are inside the square. The pawn will not escape.' }, text: 'Step into the square to stop the pawn.' },
        ] },
        { id: 'opposition', title: 'The opposition', steps: [
          { fen: '8/8/4k3/8/4K3/4P3/8/8 b - - 0 1', marks: { e5: 'bad', d5: 'bad', f5: 'bad' }, arrows: [['e6', 'e4', 'blue']], tags: { e5: ['no-go', 'bad'] }, text: 'Kings can never stand next to each other. When they face each other with one square between them, the side that has to move must give way. That is called the opposition, and it decides most king and pawn endgames.' },
          { fen: '8/8/4k3/8/8/4K3/4P3/8 w - - 0 1', task: { accept: ['e3e4'], ok: 'You took the opposition. Black\'s king must step aside and your king advances.' }, text: 'Take the opposition with your king.' },
        ] },
      ],
    },
    {
      id: 'famous', title: 'Famous games', blurb: 'Learn from the classics.',
      lessons: [
        { id: 'opera', title: 'The Opera Game (Morphy, 1858)', steps: [
          { fen: START, play: ['e2e4', 'e7e5', 'g1f3', 'd7d6', 'd2d4', 'c8g4', 'd4e5', 'g4f3', 'd1f3', 'd6e5', 'f1c4', 'g8f6', 'f3b3', 'd8e7', 'b1c3', 'c7c6', 'c1g5', 'b7b5', 'c3b5', 'c6b5', 'c4b5', 'b8d7', 'e1c1', 'a8d8', 'd1d7', 'd8d7', 'h1d1', 'e7e6', 'b5d7', 'f6d7'], text: 'Paul Morphy played this game during an opera in Paris against the Duke of Brunswick and Count Isouard. Watch how White develops every piece and opens lines while Black wastes time. Press ▶ to replay it.' },
          { fen: '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 1 17', task: { seq: ['b3b8', 'd7b8', 'd1d8'], ok: 'Morphy\'s famous finish: a queen sacrifice and mate with the rook.' }, text: 'Finish the game like Morphy: mate in two.' },
        ] },
      ],
    },
  ];

  global.LESSONS = CHAPTERS;
})(typeof window !== 'undefined' ? window : globalThis);
