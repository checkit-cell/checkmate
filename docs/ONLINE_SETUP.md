# Turning on online play (free, with Firebase)

Checkmate's online play (Quick match and Play a friend) uses **Firebase**, Google's free
"backend in a box". You don't run a server. You create a free Firebase project, paste its settings
into `js/config.js`, and upload the site to itch.io as usual.

It takes about 15 minutes. You need a Google account. You do **not** need a credit card: stay on
the free **Spark** plan and never click "Upgrade".

---

## What the free limits can and can't affect

The site itself is hosted on **itch.io**, not Firebase. Firebase is only used for:

| Feature | Uses Firebase? | If the daily free limit is reached |
|---|---|---|
| Bots, puzzles, Learn, openings, variants, Game Review, settings | **No**, they run in the browser | Not affected at all |
| Online games (Quick match / Play a friend) | Yes | Paused until the daily reset (midnight Pacific time). Players see a message; everything else keeps working |
| Cloud save for Google-signed-in players | Yes (a few writes per game) | Progress is still saved in the browser and syncs again after the reset |

The free plan allows roughly 20,000 database writes and 50,000 reads **per day**. An online game
uses about one write per move (~85 for a typical game), so that's **about 200 complete online
games per day**. If you go over, Firebase stops answering until the reset; it never charges you on
the Spark plan.

---

## Step 1: Create the project

1. Go to **https://console.firebase.google.com** and sign in with Google.
2. Click **Create a project** (or **Add project**). Name it, e.g. `checkmate-chess`.
3. Google Analytics: turn it **off** (not needed). Click **Create project**, then **Continue**.

## Step 2: Turn on sign-in

1. Left menu: **Build > Authentication**, then **Get started**.
2. Tab **Sign-in method**:
   - Click **Anonymous**, switch it **on**, then **Save**. *(Required. This is how players play online
     as guests without logging in.)*
   - Optional: click **Google**, switch it on, pick a support email, then **Save**. This enables
     "Sign in with Google" for cloud save and admin roles.
3. Tab **Settings > Authorized domains**: click **Add domain** and add
   `html-classic.itch.zone` (the address itch.io runs HTML games from).
   *If Google sign-in later says "unauthorized domain", right-click the game on itch, choose
   "Open frame in new tab", and add the domain shown in that address bar.*

## Step 3: Create the database

1. Left menu: **Build > Firestore Database**, then **Create database**.
2. Location: pick one near your players (e.g. `nam5 (United States)` or `eur3 (Europe)`).
   This can't be changed later.
3. Choose **Start in production mode**, then **Create**.
4. When it's ready, open the **Rules** tab. Delete everything there, paste the **entire contents of
   `firestore.rules`** from this folder, and click **Publish**.
   *(These rules stop players from editing other people's games or accounts.)*

## Step 4: Connect the site to the project

1. Click the **gear icon** (top left), then **Project settings**.
2. Scroll to **Your apps**, click the **`</>`** (Web) icon, name it `checkmate`, leave
   "Firebase Hosting" **unticked**, and click **Register app**.
3. You'll see a block of code containing `const firebaseConfig = { apiKey: ..., ... }`.
   Copy just the part in curly braces.
4. Open `js/config.js` in a text editor (Notepad is fine) and replace `firebase: null,` with your values:

   ```js
   firebase: {
     apiKey: "AIza...",
     authDomain: "checkmate-chess.firebaseapp.com",
     projectId: "checkmate-chess",
     storageBucket: "checkmate-chess.appspot.com",
     messagingSenderId: "1234567890",
     appId: "1:1234567890:web:abc123",
   },
   ```

   Keep the comma after the closing `}`. **These values are safe to publish.** They only identify
   your project; the rules from Step 3 are what protect the data.
5. Save the file.

## Step 5: Upload to itch.io

1. Zip the **contents** of the `ChessSite` folder so that `index.html` is at the top of the zip,
   not inside a subfolder. (On Windows: open `ChessSite`, select everything, right-click, then
   **Send to > Compressed (zipped) folder**.)
2. On itch.io: your project, then **Edit game**, then **Uploads**. Delete the old zip, upload the
   new one, and tick **"This file will be played in the browser"**. Save.
3. Open your game page, click **Play online**, then **Quick match**. Open the same page in a
   second browser (or on your phone) and search there too. They'll be matched.

## Step 6 (optional): Make yourself admin

1. Sign in on the site with Google once (top-right, then Sign in).
2. In the Firebase console: **Firestore Database > Data > users**, then click your document
   (your name is in it).
3. Click the `role` field, change `user` to `admin`, and save. Reload the site.

---

## Testing without Firebase

Open the site with `#localnet` at the end of the address (e.g. `index.html#localnet`) in **two
tabs of the same browser**. The two tabs can play each other with all online features. Nothing
leaves your computer. This is only for testing.

## Keeping an eye on usage

Firebase console, then **Firestore Database > Usage** shows reads and writes for today. If online
play gets popular and you regularly hit the limit, the cheapest fix is the pay-as-you-go
**Blaze** plan. It includes the same free amounts and then charges cents per extra 100k operations,
and you can set a budget alert. You never have to do this; on Spark, the worst case is online play
pausing until the reset.

## Troubleshooting

| Message on the site | Fix |
|---|---|
| "Online play is not switched on for this copy of the site yet" | `firebase:` in `js/config.js` is still `null`, or the zip on itch has the old `config.js` |
| "Guest sign-in is turned off" | Step 2: enable **Anonymous** |
| "The online service refused the request" | Step 3.4: the rules weren't published, or were pasted incompletely |
| "Could not reach the online service" | The player's internet connection or a browser extension is blocking `firestore.googleapis.com` |
| "Online play has reached today's free limit" | Daily quota used up; it resets at midnight Pacific time |
| Google sign-in: "unauthorized domain" | Step 2.3: add the domain shown in the game frame's address |

## How online games work (for reference)

- **Quick match** puts a "seek" in the `seeks` collection. The next player who searches with the
  same time control claims it, and a game is created in `games/{CODE}`.
- **Play a friend** creates `games/{CODE}` with a 6-letter code. The friend enters the code, or
  opens the copied link ending in `#join=CODE`.
- Each move is one transaction that only succeeds if it's the next move, so the two players can't
  get out of step. Both browsers check legality with the same chess engine.
- Online games are **casual**: they don't change your rating (bots do). Engine help (eval bar,
  hints, move grades, takebacks) is switched off until the game ends. After the game you get the
  normal Game Review.
- If a player leaves, their clock keeps running. When it reaches zero, the other player is given
  the win. Reloading the page offers **Rejoin online game** on the home screen. Resigning before
  both sides have moved aborts the game.
