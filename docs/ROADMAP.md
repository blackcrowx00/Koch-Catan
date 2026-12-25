# ROADMAP

Flight: **Tue 2026-12-15**. The dates below were the plan; every phase finished early. Rough effort for the core game was estimated at ~45-70 hours.
Status key: [ ] not started, [~] in progress, [x] done, [!] blocked.

**Status (2026-12-15):** all phases done. The Pixel runs an earlier `main` until it's updated; `main` is now version 2026-12-22.1 (adds the main lobby). Before each trip, use the "Before each trip" checklist below.
**Checklists (claude.ai docs):** [Phase 0 Pixel Setup Steps](https://claude.ai/artifact/V19CR47pdVrGTffzR53RrW) · [Phase 6 and 8 Checklist](https://claude.ai/artifact/Uvqko7YkKo5rbfbF5A6gXz).
**Builds:** `main` is what to use (how to run it on the Pixel: `docs/GAME_DAY.md`). The frozen flight build `claude/stable-2026-12-10` stays on the Pixel as a fallback; older stable branches (`-12-02`, `-12-01`, `-11-30b`, `-11-30`, `-11-29`) stay frozen as the way back. New work goes on `claude/enhancements` first, then `main` after testing. What changed: `docs/WHATS_NEW.md`.
**Next:** see "Later" below; two small fixes from the Big Island test are waiting for a yes (show the family rules in the lobby; move the rule switches below the map list).
**Insurance:** a Raspberry Pi Zero 2 W (with microSD and power cable) in case Phase 0 is no-go.

## Key dates
| Date | Milestone |
|---|---|
| Sat 11-28 | Phase 1 done; Pi ordered |
| Wed 12-2 | Phase 2 done (rules engine + simulator) |
| Thu 12-3 | **Phase 0 go/no-go** (Pixel 2 or Pi) |
| Fri 12-4 | Phase 3 done (networking + admin) |
| Sun 12-6 | Phase 4 done (playable on phones) |
| Tue 12-8 | Phase 5 done (trading UI) |
| Wed-Thu 12-9/10 | Online playtest (Phase 6) |
| Sat 12-12 | Family rules done or cut (Phase 7) |
| Sun 12-13 | **Code freeze** (bug fixes only after this) |
| Mon 12-14 | Dress rehearsal |
| Tue 12-15 | Flight |

Phase 0 runs out of order because it waits on the Pixel 2. Start it the day the Pixel is available.

## Phase 0: Offline network test  [x] done 2026-12-01: Go
Step-by-step: [Phase 0 Pixel Setup Steps](https://claude.ai/artifact/V19CR47pdVrGTffzR53RrW).
Test kit in `phase0/`. Result in DECISIONS.md (2026-12-01).

- [x] Install Termux (F-Droid) and `pkg install nodejs-lts` (Node v24.22.3, Android 10); hotspot on with no SIM; "turn off hotspot automatically" disabled
- [x] Battery Unrestricted; `termux-wake-lock`
- [x] Hello-world HTTP + WebSocket server listening on `0.0.0.0`, run on the Pixel
- [~] Phones in airplane mode (Wi-Fi on) exchange messages with screens locking and unlocking: 3 devices for 26 minutes, every reconnect automatic (the 4-phone, 30+ minute bar is covered by the Phase 8 soak test)
- [x] Hotspot address: **changes** after hotspot off/on and after a reboot (.65, .34, .74 on 192.168.43.x)
- [x] Chrome on the Pixel opens a localhost page while Termux keeps running
- [x] Go/no-go: **Go** (2026-12-01), two days early

Done when: the result and notes are in DECISIONS.md.

## Phase 1: Repo and skeleton  [x] done 2026-11-28
- [x] Private GitHub repo; `CLAUDE.md` and `docs/` committed
- [x] Folders: `shared/`, `server/`, `client/`, `client/vendor/`, `tests/`; `saves/` gitignored
- [x] `package.json`: `engines` set to Node LTS, lockfile committed, scripts `test`, `start`, `simulate`; runtime dependency `ws` only; tests on `node:test`
- [x] Server serves `client/` and `shared/`, accepts WebSockets, has `/health`, listens on `0.0.0.0`, reads `PORT`
- [x] Lobby page works
- [x] Offline guard test (no `http://` or `https://` in `client/`)

Done when: `npm test` is green and two browsers see each other join the lobby.

Result: 19 tests green; two emulated iPhones joined and saw each other, and a page reload kept the seat. Not yet tried on a real iPhone. Lobby has join, rejoin by token, and leave; there is no start button yet (admin page is Phase 3).

## Phase 2: Rules engine (base game, no UI)  [x] done 2026-11-28
- [x] Board data: axial coordinates, vertex/edge IDs, edge types, ports
- [x] Fixed base board from RULES.md as data, with a test that it obeys the board rules
- [x] Seeded PRNG in state
- [x] Turn-order roll; setup in snake order with starting resources
- [x] Two dice, production, robber blocking
- [x] Rolling a 7: discard (hand limit 9), robber targets (opponent building touching the hex, desert included), blind steal
- [x] Building with legality checks (distance rule, connectivity, opponent buildings break connections, doubled piece limits; a city returns the settlement)
- [x] Bank and port trades; player trades (several open offers, counters, no gifts, no same-resource trades, offers clear at end of turn)
- [x] Longest Road, including break and tie rules; victory check (own turn only, VP computed)
- [x] Rule-module hook interface (SPEC.md) with an empty family-rules module
- [x] Unit tests for all of the above
- [x] Random-bot simulator (`npm run simulate`), seeded, prints failing seeds

Done when: every base rule in RULES.md has a test and 1,000 simulated games finish with 0 stuck.

Result: 178 tests green. `npm run simulate`: 1,000 games each for 3 and 4 players, 0 stuck (avg ~98 turns, max 298). Engine is in `shared/engine.js`; board geometry in `shared/board.js` and `shared/hex.js`; bots in `tests/sim/`.

## Phase 3: Networking and admin  [x] done 2026-11-28
- [x] Message protocol and validation; `clientActionId` + `expectedVersion`
- [x] Per-player views (hands, log, and events filtered) and a leak test
- [x] Join, reconnect with token, reclaim seat with admin approval, one socket per token
- [x] Server heartbeat (30 s ping, terminate dead sockets); client heartbeat and auto-reconnect
- [x] Atomic save after every action; last 20 snapshots; load on startup
- [x] Admin page `/admin` (PIN): pre-game settings (VP default 8, family toggles, board, seat order) and start; in-game resolve prompt, skip turn, kick player, undo, load save
- [x] Startup prints join URLs; admin page shows the URL in large text (no QR code, by decision)
- [x] Integration test: scripted clients play a full game, including a drop and reconnect mid-turn

Done when: the scripted full game passes, and killing and restarting the server mid-game resumes it.

## Phase 4: Phone UI  [x] done 2026-11-29
- [x] SVG board that fits the screen, zoom buttons, legal-spot highlights, `touch-action: none` on the board
- [x] Hand, build menu, dice, end turn
- [x] Player panels (VP, card counts, Longest Road)
- [x] Discard, robber, and victim prompts
- [x] Game log (filtered per player)
- [x] "Reconnecting..." banner
- [x] Tested on a real iPhone (iPhone 18, iPhone 15, iPad, MacBook; two human games)

Done when: a full game runs on 3 browsers, including one iPhone.

## Phase 5: Trading UI and polish  [x] done 2026-11-29
- [x] Trade composer with several open offers; incoming-offer prompts with accept, decline, counter
- [x] Bank/port shortcut using the best ratio
- [x] Win screen and play again

Done when: every trade flow works on an iPhone.

## Phase 6: Online playtest (moved before family rules)  [x] done by 2026-12-10
Checklist: [Phase 6 and 8 Checklist](https://claude.ai/artifact/Uvqko7YkKo5rbfbF5A6gXz). Use `main`.
- [x] Run on the Windows PC behind a Cloudflare quick tunnel; wss works. Steps in `docs/ONLINE_PLAYTEST.md`; `PUBLIC_URL` shows the tunnel link on the admin page.
- [x] Played with Mom and Sis online: no issues, no bugs reported.

Done when: one full game is played online.

Open bugs (pinned 2026-11-29):
- A Mac browser showed other players' pieces grey and no color picker, i.e. it was running an older copy of the page. Fixes so far: no-store caching, color fallback, version stamp. Still to check: which browser, its version line, whether a Private window fixes it, and whether an old server was still running.

## Phase 7: Family rules (plug-in modules)  [x] done 2026-11-29
(Done early at the playtest's request: 2 and 12 share one hex, on the fixed board.)

- [x] Pot rule: pot roll (even keep, odd pot), turn ends after it, count shown to everyone, snake-eyes payout
- [x] City walls: under own cities, one per city, +2 hand limit each
- [x] Random board with number rules and a fallback

Done when: module tests pass and the simulator passes with all family rules on.

Result: pot, walls, and random-board tests green (269 total). Simulator with pot + walls: 1,000 games each for 3 and 4 players on the fixed board and on random boards, 0 stuck. Family rules are switched on per game on the admin page (off by default). Not yet played by people.

## Phase 8: Offline hardening  [x] done by 2026-12-15
Checklist: [Phase 6 and 8 Checklist](https://claude.ai/artifact/Uvqko7YkKo5rbfbF5A6gXz).
- [x] Move to the Pixel 2 host; `npm ci` on the host; a real game played on the hotspot with a reconnect, no issues (2026-12-01)
- [x] Game-day shortcuts and catan.local (2026-12-01, in stable-2026-12-01): Start/Stop Catan home-screen buttons (Termux:Widget) and http://catan.local:3000. Tested on the Pixel: catan.local opened on an iPhone, and the seat was kept after a hotspot restart and after a server stop and start. Steps in `docs/GAME_DAY.md`.
- [x] Seat after an address change: solved by catan.local (one-tap seat recovery not needed)
- [x] Crash-resume and reconnect: server stopped and restarted mid-session, phones rejoined in the same seat; screens locked 10 s, 1 min, 5 min with automatic reconnects (Phase 0 and the catan.local test, 2026-12-01)
- [x] 2+ hour soak test (2026-12-02): almost 3 hours of all-computer games on the Pixel's hotspot, screen off, not plugged in; battery 50% at the end; several games finished. The power bank (25,600 mAh) is plenty for the flights.
- [x] In-person family tests (2026-12-14/15) on the Random map and Big Island. Findings: 7s felt frequent (dice checked: fair, and a fairness test added); building after a 7 on Big Island traced to the pot rule being off for that game (the engine enforces it on every map); the stale "Offline" admin page fixed by opening 127.0.0.1.
- iPhone setup (bookmark, Auto-Lock, airplane mode, SouthwestWiFi) moved to the "Before each trip" checklist below.

## Later (not before the flight)
Done (details in `docs/WHATS_NEW.md`):
- [x] Choose the map (admin page; the lobby shows it): Classic, Random, Lake, Highlands, Islands, Random Islands, Two Coasts
- [x] Boats and island boards (20 boats per player; a moved boat stays attached)
- [x] Random island layouts (Random Islands) and the family-table layout (Two Coasts)
- [x] Local single-phone (pass-and-play) mode
- [x] Computer players, dice animation, end-of-game recap, family rules and Random map on by default
- [x] Game day on the Pixel: catan.local and the Start/Stop Catan home-screen buttons (2026-12-01)
- [x] Test maps from the user's photos (2026-12-10, in main, still tagged "Test map"): Triangle Lake (stands in for the "more water" Lake), Big Island, Seafarer Isles, Grand Archipelago. Remove the tag once each has been played and adjusted.
- [x] Themes: the admin's Look switch for every phone: Classic, Retro Pixel, Sleek, Tabletop (2026-12-15, in main)
- [x] Private chat between players (2026-12-15, in main)
- [x] Main lobby: group chat, game votes, and the host picks the game (2026-12-22, in main). Not yet tried on the Pixel.
- [x] Leadville-opoly, the lobby's second game (2026-12-23): built by the user's sister, connected to the lobby, saves, host page, chat, and computer players. Rules in `property-game/RULES.md`

Still later:
- [x] Leadville-opoly property cards and "Who owns what" (2026-12-23)
- [x] Leadville-opoly on the Pixel and a first family game (2026-12-23)
- [x] Leadville-opoly feedback from that game (2026-12-23, version 2026-12-23.3)
- [x] Update Catan button installed on the Pixel (2026-12-24)
- [x] Leadville-opoly side-by-side layout for computers and iPads (2026-12-24, version 2026-12-24.1); not yet checked on a real iPad
- [x] Leadville-opoly: new colors and sets from the user's numbered list (2026-12-23)
- [ ] Leadville-opoly trade screen, trade details for everyone, rolling to go first, and pictures of buildings (branch `agent/corvin/leadville-trades-and-start`, version 2026-12-25.1): built, waiting for review
- [ ] Show the family rules in the lobby next to the map; move the rule switches below the map list (suggested after the Big Island test; waiting for a yes)
- [ ] Trading extras (ideas not chosen yet)
- [ ] 5-6 players and extended boards
- [ ] Event die
- [ ] Metropolis, markets/abbey/town hall, commodities

## Cut order if time runs short
Kill dates: if the game isn't playable on phones by Sun 12-6, cut the random board. If family rules aren't done by Sat 12-12, cut what's left of them.
1. Random board
2. Pot rule and polish

Protect: Phase 0 result, base game, trading, admin fixes, and the dress rehearsal.

## Before each trip (was the pre-flight checklist)
- [ ] The build you want on the Pixel (`main`), installed with `npm ci` and `bash termux/setup.sh` (steps: `docs/GAME_DAY.md`)
- [ ] Host phone and power bank charged; power bank in plain sight (Southwest rule)
- [ ] Hotspot: plain name like "CatanGame", password set, auto-off disabled
- [ ] Hotspot on, tap Start Catan; the admin page opens at `http://127.0.0.1:3000/admin`
- [ ] All iPhones: charged, Auto-Lock Never, Low Power Mode off, airplane mode on with Wi-Fi on, Auto-Join off for "SouthwestWiFi", joined "CatanGame", game opened in Safari from the bookmark http://catan.local:3000 (not Add to Home Screen)
- [ ] Backup if the hotspot fails: pass and play on one phone (`http://localhost:3000/?pass` in Chrome on the Pixel); a physical game too if you like
- [ ] Headphones; follow crew instructions if asked to turn anything off
