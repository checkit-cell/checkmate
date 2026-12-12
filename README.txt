CHECKMATE - your own chess site (v0.5)
======================================

HOW TO PLAY
  Double-click index.html. It runs in your browser - no install, no server.

PAGES
  Home     Play vs Bot, quick match, your rating, stats and recent games.
  Play     Games against 11 bots (400-2400) with clocks, assists and review.
  Puzzles  Rated tactics puzzles with themes, hints and solutions.
  Learn    Interactive lessons and an opening library with practice drills.

MOVE GRADING (game review)
  Based on Chess.com's published "Expected Points" model: each move is judged
  by how much it lowers your expected score (0 to 1), which depends on the
  engine evaluation AND your rating. Same thresholds as Chess.com:
    Best 0 | Excellent <= .02 | Good <= .05 | Inaccuracy <= .10 | Mistake <= .20 | Blunder > .20
  Plus the special labels:
    Book       the move reaches a position from the opening database
    Brilliant  best (or nearly) and a sound piece sacrifice
    Great      the only good move in the position
    Miss       failing to punish your opponent's mistake (or letting a mate slip)
  A material safety net makes sure hanging pieces are always flagged, even
  when you were already winning or losing, and walking into a forced mate is
  always a Blunder. The game report shows accuracy, an estimated playing
  strength, and the opening name.

OPENING KNOWLEDGE (js/openings.js)
  181 real opening lines with ECO codes: Ruy Lopez (Berlin, Marshall, Open,
  Exchange...), Italian (Evans Gambit, Fried Liver, Traxler...), Scotch, King's
  Gambit, Vienna, Danish, Sicilian (Najdorf, Dragon, Sveshnikov, Smith-Morra...),
  French, Caro-Kann, Queen's Gambit, Slav, Nimzo/King's/Queen's Indian,
  Grünfeld, Benko, Budapest, Dutch, English, London and many more.
  Used for: naming the opening during games, "Book" move grading, the bots'
  opening repertoire (stronger bots know deeper theory), and the Learn course.

BOTS
  Bots now play like people of their rating: each move they roll for
  best / slip / inaccuracy / mistake / blunder using error rates typical for
  their level, and their mistakes are natural-looking moves (captures, checks,
  active moves), graded with the same Expected Points model.

PUZZLES (js/puzzles-data.js)
  Every puzzle is checked by the engine. They include famous opening traps
  (Fool's Mate, Scholar's Mate, Légal's Mate, Blackburne Shilling, Englund,
  Elephant, Lasker, Kieninger, Siberian, Noah's Ark, Fishing Pole, Caro-Kann
  smothered mate), Morphy's Opera Game finish, classic mating patterns, and
  tactics found in engine games played from real openings.
  Your puzzle rating changes with every puzzle.

LEARN
  Lessons: how the pieces move, castling / en passant / promotion, check and
  checkmate, stalemate and draws, piece values, tactics (fork, pin, skewer,
  discovered attack, mating patterns), opening principles, basic checkmates,
  endgames (square of the pawn, opposition), and the Opera Game.
  Opening library: 53 openings and gambits with their ideas and plans, a
  move-by-move board, related trap puzzles, practice drills (play the moves
  yourself, with corrections), and "play it vs a bot" from the end of the line.

FILES
  index.html          the page
  css/style.css       styling
  js/core.js          chess rules, engine, bot error model, expected points
  js/openings.js      opening database
  js/grader.js        move classification
  js/lessons.js       lesson content
  js/puzzles-data.js  puzzles
  js/puzzles.js       Puzzles page        js/learn.js     Learn page
  js/boardview.js     board used by Puzzles and Learn
  js/ui.js            home page, games, review, rating
  js/bots.js, pieces.js, icons.js, vgui.js, settings.js

Your rating, puzzle rating, progress and settings are saved in the browser.

PUTTING IT ON A WEBSITE
  Upload the whole ChessSite folder to any static host (GitHub Pages,
  Netlify, itch.io as an HTML game).


NEW IN v0.6
-----------
- Game Review: after a game, press "Game Review". You get an accuracy score for each
  player, a clickable eval graph, a coach note on every move explaining what went right
  or wrong, a best-move arrow, "Next mistake", "Key moment", and "Retry" so you can try
  to find the better move yourself.
- Starting rating is now 400, like chess.com. On first visit you pick a level
  (New 400 / Beginner 800 / Intermediate 1200 / Advanced 1600). The first few games
  move your rating faster until it settles.
- Accounts: click your name (top right). Guest mode saves to this browser. Google
  sign-in is built in but turns on only after you add a Firebase config to
  js/config.js -- see docs/ONLINE_SETUP.md.
- Admin tools: when the site is opened from your own computer, the Account window
  has "Unlock admin tools". The ADMIN button (or Ctrl+Shift+A) opens the console:
  set rating / games / puzzle rating, force a win, loss or draw, change the bot
  rating, set clocks, open any puzzle, reset or complete lessons, back up and
  restore data, and view the error log. Online, admin comes from your account's
  "role" in Firestore (firestore.rules stops players from making themselves admin).

NEW IN v0.7
-----------
- Phones and tablets: the site now fits any screen. On a phone the page buttons move to
  a bar at the bottom, the board fills the width, and windows open as full-width sheets.
  Tap a piece then a square, or drag with your finger. Phones in landscape, tablets,
  laptops, wide monitors and 4K screens each get their own layout.
  To try it on your phone: put the site online (see docs/ONLINE_SETUP.md), or run
  "python -m http.server 8000" in this folder and open http://<your-PC's-IP>:8000
  on a phone connected to the same Wi-Fi.
- Learn > Opening courses: 18 real openings and gambits taught move by move, with the
  reason for every move (yours and your opponent's). Learn a line with arrows, then
  practice it from memory; a perfect run marks it Mastered. Courses are grouped by
  level, and each ends with plans for the middlegame and a classic trap to watch for.
  White: Italian, Ruy Lopez, Scotch, Vienna, London, Queen's Gambit, King's Gambit,
         Evans Gambit, Smith-Morra Gambit.
  Black: Sicilian Najdorf, Sicilian Dragon, French, Caro-Kann, Scandinavian,
         Stafford Gambit, Slav, King's Indian, Benko Gambit.
- Learn > Opening quiz: name the opening from the position, plus a random drill of the
  courses you have learned.
- Opening library entries link to their course.

NEW IN v0.8 — VARIANTS (step 1)
--------------------------------
- New "Variants" section (top bar, or the star in the phone's bottom bar) with ten variants,
  each with its own rules page and bots from 400 to 2400:
  Chess960, Crazyhouse, Atomic, King of the Hill, Three-check, Antichess, Racing Kings,
  Horde, Placement and Duck Chess. Crazyhouse, Atomic, King of the Hill, Three-check,
  Antichess and Horde can also start from a shuffled 960 position.
- Variants run on their own engine (js/variants/vcore.js) and their own board
  (js/variants/vboard.js). Regular chess is untouched: the chess engine files are byte-for-byte
  the same as before, and its moves, evaluations and move grades were checked to be identical.
- Variant games are unrated and keep their own win/loss/draw record per variant.
  A game in progress is saved, so you can leave and continue it later.

NEW IN v0.9 — VARIANTS (step 2: new pieces and bigger boards)
-------------------------------------------------------------
- 21 more variants (31 in total), grouped on the Variants page:
  New pieces and bigger boards: Capablanca (with Caparandom 960 and Gothic starts), Capahouse,
  S-Chess (gating, 960 option), S-House, Dragon Chess, Grand Chess (10x10), Grandhouse, Shako
  (10x10 with cannons), Shogun, Hoppel-Poppel, Mansindam (9x9), Shatranj.
  Army battles: Orda, Khan's Chess, Synochess, Shinobi+, Empire, Orda Mirror, Spartan (two kings),
  Chak (9x9 Mayan game with a river and altars), Chennis (7x7, pieces flip every move).
- Every rules window now has a piece guide showing each new piece and how it moves.
- About 30 new pieces drawn in the same style and finishes as the regular set
  (js/variants/vpieces.js). Promoted pieces show a small red badge.
- The variant engine (js/variants/vcore.js) describes pieces with a compact movement notation, so
  it handles any board from 7x7 to 10x10, gating, shogi-style promotion zones, flipping pieces,
  two-king armies, kings that may not face each other, and win-by-reaching-a-square rules.
- Regular chess is still untouched: its engine files are byte-for-byte the same and its
  moves, evaluations and grades were re-checked and are identical.

NEW IN v0.9.1 — REALISTIC THINKING TIME
---------------------------------------
- New toggle "Realistic thinking time" (New game window under Time control, the variant New game
  window, and Options > Gameplay). Off by default.
- When on, bots take about as long as a human of their rating: stronger bots think longer, opening
  and recapture moves are quick, complicated positions take longer, and faster time controls make
  them move faster (roughly 1 s a move at 1 minute, 4-5 s at 5 minutes, 9-10 s at 10 minutes).
  Long games are capped at about 18 s a move. The bot's clock runs while it thinks, it never uses more
  than a tenth of its remaining time on one move, and it speeds up when short on time.
- It only adds waiting time: the move the bot chooses is exactly the same either way.

NEW IN v1.0 — ONLINE PLAY
- "Play online" on the home page: Quick match (meet a stranger with the same time
  control) or Play a friend (share a 6-letter code or a link).
- Online games are timed and casual (no rating change). Engine help is off during
  the game; Game Review works afterwards. Draw offers, resigning, aborting, rematch
  (colours swap) and rejoining after a reload are all supported. If someone leaves,
  their clock runs out and you get the win.
- Uses a free Firebase project. Setup steps: docs/ONLINE_SETUP.md. Until it's set
  up, the Play online button explains it isn't switched on, and nothing else changes.
- Only online play and cloud save use Firebase. Bots, puzzles, Learn, variants and
  review run in the browser, so the free daily limits can never affect them.
- Test online play without Firebase: open index.html#localnet in two tabs.

NEW IN v1.1 — BOARD VISION AND BLINDFOLD
- Learn > Board vision: a course for learning the coordinates until square names
  and called moves are instant, from both sides of the board. Nine levels:
  Meet the board, Find the square, Name the square, Black's view, Light or dark?,
  Call the move, Play the call, Blindfold memory, and a Blindfold game.
- Squares and moves are read aloud (browser speech). "Call the move" and blindfold
  games also accept spoken moves where the browser supports speech recognition.
- Blindfold games: Play a bot > More options > Blindfold game. Pieces are invisible,
  the bot's moves are read aloud, type/say/tap your moves, hold Peek to look.
- Also in v1.1: new home screen, one-page bot setup, faster rendering (pre-drawn
  background), better touch controls on phones.

NEW IN v1.2 — PIECE STYLES AND SITE THEMES
- Options > Pieces: Piece style (Classic, Rounded, Modern) plus a Finish (Frost,
  Steel, Ivory & Ebony, Copper, Gold & Onyx, Cobalt, Flat). Any style works with
  any finish, including in variants.
- Options > Interface > Theme: Dark, Light, Midnight, Coffee, High contrast.

NEW IN v1.3 — STOP BLUNDERING (Learn > Stop blundering)
- A course for players who hang pieces, miss chances, or get lost after the opening:
  The blunder check (lesson), What's loose?, What's the threat? (spot it, then stop
  it), Safe or blunder? (real blunders from real games), Spot the chance, After the
  opening (lesson), Your worst piece, and Blunder guard games.
- Blunder guard (Play a bot > More options): stops a move that loses material and
  shows the opponent's reply. Guard games are unrated.

NEW IN v1.4 — PLAY LIKE THE GREATS, OPENINGS PACK, CLEANER LAYOUT
- Learn > Play like the greats: style courses for Capablanca, Fischer, Tal,
  Petrosian, Nimzowitsch, Kasparov, Carlsen and Morphy. Each has the principles
  of that style (shown on a board) and exercises: hand-made positions checked with
  the engine, real-game sacrifices and combinations, prophylaxis, and opening
  theory. "Find my style" asks four questions and marks the two players that fit.
- Learn > Openings now holds Courses, Library and Quiz. New "Modern & tricky
  gambits" courses (Alien, Martian, Tennison/ICBM, Halloween, Jerome, Fishing
  Pole, Bongcloud).
- Home: the platform name and logo replace the old slogan; less text overall.
- Game over window has a Home button.

NEW IN v1.5 — LEARNING PATH, OPENING OVERVIEWS, ANIMATED WALKTHROUGHS
- Learn > Learning path (also linked from the home page): 9 units from the pieces
  to attack and calculation, built from the site's lessons, drills, courses,
  Play like the greats, puzzles and bot games. Three placement questions pick
  the starting unit; earlier units stay open for review. Anything finished
  elsewhere counts. Each unit unlocks the next (or skip ahead).
- Opening courses start with "About this opening": why it is played, what it
  sets up, play style, who it suits and risk, with an annotated key position.
- Walkthrough moves now play one at a time with animation (and a Replay link).
