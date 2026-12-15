# CLOSEST

**Guess the number. Keep your hearts. Be the last one standing.**

A pixel-art party game for 2–40 players. Everyone gets the same weird question (*"How many hearts does an octopus have?"*). Lock in a number before the timer runs out. The worst guesses lose a heart, run out of hearts and you're a ghost, and the last player standing wins.

**No servers, no accounts, nothing to pay.** The host's browser *is* the game server. Players connect straight to it, browser to browser (WebRTC).

---

## Play it: three free options

### 1. Just open the file (simplest)

Open **`closest.html`** in Chrome, Edge or Firefox. That's the whole game in one file.

- The host clicks **Host a room** and reads out the 4-letter code.
- Everyone else opens the same `closest.html` on their own device (share it by Google Classroom, Teams, email or USB) and types the code.

Everyone needs internet, because browsers use a free public matchmaking service to find each other. After that the game runs directly between the browsers.

### 2. Get a free link with GitHub Pages (best for a class)

1. Make a free account at <https://github.com>, then create a new **public** repository (e.g. `closest`).
2. Click **Add file → Upload files**, upload `closest.html`, **rename it to `index.html`**, and commit.
3. Go to **Settings → Pages**. Under *Build and deployment* choose **Deploy from a branch**, branch **main**, folder **/ (root)**, then **Save**.
4. After a minute your game is live at `https://YOUR-NAME.github.io/closest/`.

When you host, the **invite link** (`…/closest/#ABCD`) drops players straight into your room.

### 3. Netlify Drop / Cloudflare Pages

Put `closest.html` in a folder, rename it to `index.html`, and drag the folder onto <https://app.netlify.com/drop>. Sign in with a free account so the site doesn't expire. Cloudflare Pages works the same way.

---

## How to play

1. The host picks the **hearts** each player starts with, **how many players lose a heart each round**, the seconds per question and the categories. The lobby shows roughly how many rounds that will take.
2. Each round everyone guesses a number. Shortcuts work: `2.5k`, `3 million`, `1,200`, `1 200`, `-89,2`.
3. Guesses drop onto a number line and the answer slams down.
4. **The worst guesses lose a heart.** Not answering in time also costs a heart.
5. **Bullseye bonus:** land within 1% of the answer twice and you earn an extra heart. A small target meter shows your progress.
6. Out of hearts? You become a **ghost**. Ghosts can keep guessing for fun (only they see their own guess) but can't affect the game.
7. Last survivor wins and takes the podium, followed by awards: Sharpshooter, Bullseye, Speed Demon and Wildest Guess.

### Settings

| Setting      | Options                | Notes                                                           |
| ------------ | ---------------------- | --------------------------------------------------------------- |
| Hearts each  | 1–9                    | more hearts = longer game                                       |
| Lose a heart | 1–20 players or 5–90%  | % = share of the players still alive (good for big classes)     |
| Seconds      | 5–120                  | time per question                                               |
| Speed        | fast / normal / slow   | how long the screens between questions stay up                  |
| Categories   | 11 categories + your own | 300+ built-in questions, plus any you make yourself              |
| Bonus heart  | on / off               | two bullseyes (within 1% of the answer) earn an extra heart     |
| Lock         | on / off               | stops new players joining (dropped players can still get back in) |

Fair-play rules: everyone tied for the worst spot loses a heart together. Someone always survives a round: if *every* survivor would lose a heart (e.g. nobody answered), nobody does.

**Host tools:** kick players (hover their tile), lock the room, **Skip** to hurry a step, **End** to return to the lobby, and **Play again** for an instant rematch.

---

## Draw your own character

In **Your player**, open the **DRAW** tab and tap **NEW**. You get a 16×16 pixel editor with a pencil, eraser, fill bucket, colour picker, mirror mode (paint both sides at once), undo/redo, move, flip and clear. You can start from a blank board or from one of the ready-made characters. The first three colours follow the colour you pick for your player, so you can recolour a drawing later, and hats still fit on top. Drawings are saved in your browser (up to 16), and everyone in the room sees yours.

## Your own categories

On the start screen, tap **MAKE YOUR OWN CATEGORIES** (under Host a room). Name a category, then add questions. Each question needs a number as its answer, and can have a unit and a fun fact. They're saved in your browser. When you host, they show up in the room's category list next to the built-in ones. **ONLY MINE** plays just yours, and you can edit them from the lobby too. **COPY SHARE CODE** gives you a code that a friend (or your other device) can paste into **IMPORT A CODE**.

## Time running out

If the timer hits zero before you press LOCK IN, whatever number you'd typed still counts as your guess. Only an empty box costs you a heart for not answering.

## Daily 5 (single player)

Tap **PLAY TODAY'S 5** on the start screen, or open the game link with `#daily` at the end. Everyone in the world gets the same 5 questions each day (new ones at midnight UTC). Each guess scores up to 100 points, depending on how close it is. There's one try per day, and refreshing doesn't help. You get a streak, stats and a **Share** button that copies your result to paste for friends. Progress is saved in your browser, with no account needed.

## Public rooms

The host can set a room to **Public** in the lobby settings. It then shows up in **Public rooms** on everyone's start screen, where anyone can join with one tap (or watch if a game is running). Locked rooms are hidden. Rooms are **Private** by default. Public rooms need the free Cloudflare helper with a small database: see [SCHOOL-WIFI.md](SCHOOL-WIFI.md), step 4b.

## Good to know

- **The host's tab runs the game.** Keep it open until the game ends. Switching to other tabs is fine, because the game clock runs in a background worker. If the host accidentally **refreshes**, the game is restored and players reconnect automatically. If the host **closes** the tab, the room ends.
- **Players can refresh or lose Wi-Fi** and keep their seat and hearts. They reconnect automatically.
- **School Wi-Fi:** many school networks block direct browser-to-browser connections, so the game works at home but not at school. The fix is a free Cloudflare relay that carries the game over port 443, like any secure website. It takes about 10 minutes to set up once, and then works for everyone who plays from your link. See **[SCHOOL-WIFI.md](SCHOOL-WIFI.md)**. Tap **network check** at the bottom of the start screen to see what a network blocks.
- **Matchmaking** uses the free public PeerJS server (`0.peerjs.com`). It only helps browsers find each other and never sees the game. To use your own [peerjs-server](https://github.com/peers/peerjs-server), add `?signal=wss://your-server/` to the game's address.

---

## Building from source

You need Node.js 20.19+ (<https://nodejs.org>).

```bash
npm install
npm run build      # builds the whole game into index.html (one file)
npm run build:dev  # readable test build in test/out/closest.html
npm run typecheck
```

The page template is `app.html`; `index.html` is generated, so don't edit it by hand. Testing tools are in `test/`, and project notes for Claude Code are in `CLAUDE.md`.

### Adding your own questions

Easiest: use **MY CATEGORIES** in the game. To add built-in questions, append them to the END of `src/game/questions.ts` (the Daily 5 relies on the order of the first 333):

```ts
['animals', 'How many hearts does an octopus have?', 3, 'hearts', 'Fun fact shown after the reveal.'],
['history', 'In what year did the Titanic sink?', 1912, '', 'Fact…', { year: true }],
```

Categories: `animals`, `space`, `body`, `earth`, `history`, `food`, `sport`, `tech`, `games`, `gross`, `random`.

### Project structure

```
src/game/      the game itself (runs in the host's browser)
  engine.ts      rounds, timers, hearts, eliminations, awards, refresh snapshots
  rules.ts       who loses a heart each round
  questions.ts   300+ questions in play (or make your own in the game: MY CATEGORIES)
src/p2p/       networking without a server
  signal.ts      tiny client for the PeerJS matchmaking protocol
  peers.ts       WebRTC data channels (host ↔ each player)
  clock.ts       background-proof game clock (Web Worker)
  config.ts      matchmaking + STUN/TURN settings
src/net.ts     connects the UI to the engine (host) or to the host (player)
src/screens/   Home, Lobby, Game, Podium
src/components NumberLine reveal, survivors board, hearts, player list…
src/pixel/     hand-drawn sprites, avatars, icons, confetti
tools/         pixel-font generator
```
