# CLOSEST: project notes for Claude

CLOSEST is a pixel-art multiplayer number-guessing party game made by Fredrik (GitHub `FredrikHW1`), live at **https://cubeshooters.com**. It was inspired by Krillion's social feel, but the gameplay is its own. A question appears, everyone guesses a number, and the worst guesses lose a heart. The last player standing wins.

## How Fredrik likes to work
- He's not a programmer. Explain things in plain words, and give short, numbered click-by-click steps for anything he has to do in a website (GitHub, Cloudflare, AdSense).
- He wants finished things he can open or click, not code to copy and paste.
- He writes mostly English, sometimes Norwegian. Reply in the language he used.
- **Ask before pushing to `main`**, because every push goes live on the website within a minute or two. Tell him what changed.
- Never ask him to paste secrets (API tokens, TURN keys) into chat. Those go straight into Cloudflare.

## Hosting and live setup
- **GitHub Pages** serves this repo's `main` branch from the root. `CNAME` = `cubeshooters.com`, with the domain's DNS pointing at GitHub Pages.
- **`index.html` is the BUILT game** (a single 440 KB file with all JS, CSS and fonts inlined). It is generated; never edit it by hand. The page template is **`app.html`**.
- `ads.txt` (Google AdSense, pub-2322399353298213) must stay at the root. The AdSense script tag is in `app.html`'s `<head>`. In Dec 2026 the AdSense site review was pending, and no ad slots have been placed yet.
- `relay.txt` holds the address of Fredrik's Cloudflare Worker (`closest-relay`). It isn't secret; the game reads it at startup.
- **Cloudflare Worker** (`relay/turn-worker.js`, deployed by hand in the Cloudflare dashboard; Claude cannot deploy it):
  - `GET /` hands out short-lived TURN relay credentials (Cloudflare Realtime TURN over TLS/443), so the game works on school Wi-Fi that blocks UDP.
  - `GET/POST /lobbies` and `POST /lobbies/remove` serve the **public rooms** list, stored in a D1 database bound as `DB`.
  - Secrets: `TURN_KEY_ID`, `TURN_KEY_API_TOKEN`. Text var: `ALLOWED_ORIGINS` (should include `https://cubeshooters.com,https://www.cubeshooters.com,https://fredrikhw1.github.io`).
  - If you change the worker file, tell Fredrik to paste the new version into Cloudflare (Workers & Pages → closest-relay → Edit code → Deploy).
  - TURN is billed per GB after 1,000 GB/month free. A game uses KBs, so usage is tiny.
- `SCHOOL-WIFI.md` is Fredrik's step-by-step Cloudflare setup guide. `README.md` is the player/feature overview.

## Build, test, deploy
```bash
npm install                  # React 19, TypeScript, esbuild, ws (+ vite, unused for building)
npm run build                # -> index.html (prod, minified). ALWAYS run before committing source changes
npm run build:dev            # -> test/out/closest.html (readable, for testing)
npm run typecheck            # tsc on src/
```
Local multiplayer test (no internet needed): run `npm run signal:test` (fake PeerJS server on :9000), `npm run serve:test` (serves test/out/closest.html on :4000), and optionally `npm run worker:test` (runs the real worker on :4001 with SQLite instead of D1 and a fake TURN API; put `http://localhost:4001/` in `test/out/relay.txt` to use it). Then open `http://localhost:4000/?signal=ws://localhost:9000/`. Add `&turn=URL` to force a relay endpoint.

Playwright end-to-end scripts are in `test/e2e/` (Python, `pip install playwright`, `playwright install chromium`; run from the repo root with the servers up):
- `p2p.py`: 4 players, full game, refreshes, rematch, host close. **Run this after any change to engine, net or p2p.**
- `daily.py`: Daily 5. `cats.py`: custom categories plus auto-submit on timeout. `draw.py`: pixel editor. `pub.py`: public rooms (needs worker:test).
- `test/bots.html` runs many WebRTC bot players for 40-player tests.

Deploy = build, commit and push to `main` (after Fredrik says yes). Pages updates in about 1–2 minutes; tell him to hard-refresh (Cmd+Shift+R).

## Architecture (src/)
- **No game server.** The host's browser runs the authoritative `Engine` (`game/engine.ts`), and players connect to it over **WebRTC data channels** (`p2p/peers.ts`: `HostNet`/`ClientNet`, one RTCPeerConnection per player; the host's own player uses a loopback).
- **Signaling** uses the free PeerJS cloud server's wire protocol (`p2p/signal.ts`, `wss://0.peerjs.com`). It only carries the WebRTC handshake. The PeerJS server silently drops messages unless OFFER/ANSWER/CANDIDATE payloads match the PeerJS library shape exactly (`offerPayload` etc.). Never send game traffic through PeerJS.
- **Peer ids** are `closest-pixel-game-v2-` + room CODE (4 letters from BCDFGHJKLMNPQRSTVWXZ). Room links are `#CODE`; `#daily` opens the Daily 5. `?signal=` and `?turn=` override endpoints.
- `p2p/config.ts`: STUN servers, relay endpoint (`?turn=` → `TURN_ENDPOINT` → `relay.txt`), and `getIceServers()` with a 1-hour cache and STUN fallback.
- `p2p/diagnose.ts` plus `components/NetworkCheck.tsx`: the "network check" link on the start screen (matchmaking / direct / relay).
- `p2p/lobbies.ts`: public room list fetching, plus `LobbyBeacon` (the host lists its room while it's public and unlocked, with a 25 s heartbeat; it expires about 75 s after the host stops).
- `p2p/clock.ts`: Web Worker timer, so the host keeps ticking in background tabs.
- `net.ts`: the app store, host mode (Engine + HostNet + snapshot in sessionStorage so a host refresh restores the game; it also saves on `pagehide`), player mode (requests with acks, auto-reconnect for 120 s), and `actions`.
- `game/`:
  - `types.ts`: Settings, RoomState (includes `catalog` of categories), ClientMsg (`join`, `guess`, `draft`, `profile`, `leave`, `ping`), HostMsg.
  - `rules.ts`: `judgeRound`, the elimination rules.
  - `constants.ts`: limits, options, `CATEGORIES` (label, blurb, colour, pixel icon), `categoryInfo()`.
  - `questions.ts`: rows of `[category, text, answer, unit, fact, {year?, scale?}]`.
  - `daily.ts`: Daily 5, seeded by UTC day from Daily #1 = 2026-12-02, with scoring 0–100 per question and stats/streaks in localStorage.
- `lib/`: `custom.ts` (host-made categories in localStorage with share codes `CLOSEST-CAT:`), `profile.ts`, `format.ts` (`parseGuess` understands "3 million" etc.), `sound.ts` (WebAudio sfx), `share.ts`, `route.ts` (#daily), `hooks.ts`.
- `pixel/`:
  - `sprites.ts`: 22 characters (16×16 palette-key grids), 19 hats (16×7, placed at `headTop-1`), ICONS, FIXED_COLORS; keys b/d/l = player colour.
  - `drawing.ts`: hand-drawn characters, stored run-length-encoded in `avatar.px` and validated by `cleanDrawing` in the engine.
  - `Avatar.tsx`, `Icon.tsx`.
- `screens/`: Home, Lobby, Game, Podium, Daily. `components/` includes AnswerForm, PixelEditor, CategoryEditor, PublicLobbies, DailyCard, CatChip, NumberLine, Standings, Hearts, PlayerList, TopBar (clickable logo reloads the page). Modals render through `createPortal` to `document.body`.
- `styles.css` holds the whole design system: dark charcoal, lime accents, pixel font `assets/closest-pixel.woff` (made by `tools/make-font.py`), responsive breakpoints at about 1260 / 980 / 760 / 640 px.

## Game rules (don't change without asking)
- 2–40 players. The host sets hearts (1/2/3/5), the cut (1/2/3/5 players or 25%/50%; positive = count, negative = percent, capped at alive−1), seconds (10/20/30), categories, bonus heart on/off, lock, and public/private.
- Each round the worst guesses lose a heart. Everyone tied with the first losing spot also loses one. If everyone would lose, the round is void. Alive players who don't answer always lose a heart.
- **Time runs out → whatever the player had typed counts** (clients send `draft` messages; the engine uses them in `endQuestion`).
- Bonus heart: 2 bullseyes (within 1%; years use a 100-year scale) give +1 heart, up to a maximum of 9.
- Eliminated players and people who join late are ghosts: they can guess, but it has no effect.

## Gotchas
- **Daily 5 is frozen to the first 333 questions** (`DAILY_BASE_COUNT`). Only ever append new questions at the END of `questions.ts`, and never edit the text of existing ones, or past and current dailies change for everyone.
- Question facts must be accurate. Write them in your own words, and use stable facts (no follower counts, prices or "current" records that change).
- Custom categories and drawings live in the host's or player's browser (localStorage), not on a server.
- Avatars travel in every room state message. Keep `avatar.px` compact (validated, max 700 chars).
- The visual style uses no emojis, only pixel icons drawn as SVG grids.
- AdSense: ads only after approval, never during questions (a later plan is between rounds), and an EEA consent message is needed (AdSense "Privacy & messaging").
