# DECISIONS

Newest at the bottom. Each entry: date, decision, reason.

- 2026-11-27: **Hotspot host, not Bluetooth.** A local Wi-Fi network with a Node server and phones in browsers is more reliable for 3-6 players than Bluetooth, and Web Bluetooth doesn't work on iPhones.
- 2026-11-27: **Host is an old Android with no SIM** (likely a Pixel 2), running Node in Termux with the hotspot on. Raspberry Pi Zero 2 W is the fallback. The 2013 Pi has no Wi-Fi, so it won't work.
- 2026-11-27: **Players use iPhone Safari**, with no app install.
- 2026-11-27: **Host phone is host-only.** It launches the server and does nothing else. *(Updated 2026-11-28: it also runs the admin page.)*
- 2026-11-27: **Web first.** Build and test as a normal website so I can play with my mom and sister online, then move to the offline setup. Reason: get the game and interface right before the network work.
- 2026-11-27: **Keep it offline-ready from day one.** No CDNs, fonts, or remote images; relative URLs; ws/wss from the page protocol.
- 2026-11-27: **Phase 0 hotspot test postponed** a few days until the Pixel 2 is available. Run it as early as possible after that, since it's the biggest unknown.
- 2026-11-27: **3-4 players now**, 5-6 players later.
- 2026-11-27: **Boards in order:** fixed base board, then random, then extended.
- 2026-11-27: **Rules stack:** base Catan, then family rules, then Seafarers/Cities & Knights components only (not full expansions).
- 2026-11-27: **No development cards.**
- 2026-11-27: **Rules as plug-in modules and config.** Family rules and expansions have to be added later without rewrites.
- 2026-11-27: **Deferred:** event die, metropolis. **Dropped:** settlement majority.
- 2026-11-27: **Approved defaults:** 10 VP (adjustable), standard ports and bank trades, walls +2 hand limit each, discard half rounded down, 15 boats, hand-designed island layout first, simple flat-colored hexes. *(VP default changed to 8 on 2026-11-28.)*
- 2026-11-27: **Tooling:** Claude Pro with Claude Code; a Claude Project for planning chats; the repo (`docs/` and `CLAUDE.md`) is the source of truth.
- 2026-11-27: **Private project.** Not published or distributed; own name and art.

## 2026-11-28: audit fixes

### Architecture
- 2026-11-28: **Seeded PRNG in game state.** The engine stays pure: dice, steals, and random boards draw from `state.rng`; `shared/` never calls `Math.random` or `Date`. Reason: purity, and simulator failures can be replayed from a seed.
- 2026-11-28: **No fixed join URL.** The server prints its URLs at startup and the admin page shows the URL each session. *(QR code dropped 2026-11-28; see below.)* Reason: the Pixel 2 (Android 11) hotspot subnet can change when the hotspot restarts.
- 2026-11-28: **Client-side heartbeat and reconnect.** Client pings every 10 s, reconnects on a missed pong, `visibilitychange`, and `pageshow`; the server sends a full per-player snapshot on every connect. Reason: iOS suspends Safari on lock or app switch, and the page can't see server pings.
- 2026-11-28: **Every intent carries `clientActionId` and `expectedVersion`.** Reason: double taps and retries after reconnect must not apply twice.
- 2026-11-28: **Screens stay awake through iPhone settings only:** Auto-Lock Never and Low Power Mode off. No Wake Lock or NoSleep tricks. Reason: Wake Lock needs HTTPS, the video trick is unreliable, and Low Power Mode caps Auto-Lock at 30 seconds.
- 2026-11-28: **Safari bookmarks, not Home Screen web apps.** Reason: Home Screen web apps have storage separate from Safari, so the reconnect token would be lost. Lost tokens are recovered with "Reclaim my seat" plus admin approval.
- 2026-11-28: **Pixel 2 is the admin and doesn't play.** It sets values before the start (VP, family rules, board, seat order) and can fix stuck games (resolve prompt, force end turn, undo, approve reclaim). The admin page is PIN-protected and shows card counts only. Reason: replaces the SPEC's "host fix screen", which no one could reach on a host-only phone.
- 2026-11-28: **Atomic saves with 20 snapshots.** Write temp, then rename; snapshots back undo. Reason: a crash mid-write must not corrupt the game.
- 2026-11-28: **Per-player views filter the log and events,** not only hands. Reason: log lines like "stole Wheat from Bob" leak hidden cards.
- 2026-11-28: **Rule-module hook interface** defined in SPEC.md (`config`, `handLimit`, `afterSteal`, `afterRoll`, `legalBuilds`, `actions`). Reason: without a fixed shape, each session would invent its own pattern.
- 2026-11-28: **No build step.** Plain ES modules; server serves `shared/` to the browser; relative `.js` imports. esbuild and Preact dropped. Reason: fewer moving parts, and esbuild is a native binary that adds risk on Termux.
- 2026-11-28: **Dependencies:** runtime `ws` only; tests on `node:test`. *(The vendored QR script exception was dropped 2026-11-28; see below.)* Reason: everything must be installed before the flight.
- 2026-11-28: **Node LTS everywhere:** Termux `nodejs-lts`, `engines` in package.json, lockfile committed, `npm ci` and `npm test` run on the host. Reason: Termux's plain `nodejs` package tracks the newest release.
- 2026-11-28: **Web-phase hosting:** laptop behind a tunnel first (free host as backup). Reason: free hosts may sleep or wipe the disk.

### Schedule
- 2026-11-28: **Pi Zero 2 W ordered now** as insurance; Phase 0 go/no-go by Wed 12-2. Reason: if the Pixel fails late, the Pi still needs shipping and setup.
- 2026-11-28: **Boats and island boards moved to Later.** Rules stay written in RULES.md. Reason: scope for two weeks.
- 2026-11-28: **Pass-and-play mode not in v1;** Later build. Reason: scope.
- 2026-11-28: **Online playtest moved before family rules;** dates, kill dates, and "done when" lines added to ROADMAP.md.

### Rules
- 2026-11-28: **VP target default 8** (adjustable in the lobby). Reason: no development cards, so 10 VP runs long for a flight.
- 2026-11-28: **Hand limit 9 in the base game**; walls add 2 each; over-limit players discard floor(hand / 2).
- 2026-11-28: **City walls only under your own cities, one per city,** max 3, permanent, 0 VP.
- 2026-11-28: **Robber:** standard robber; must move to a different land hex with at least one opponent's building; desert always legal (blocking it does nothing); roller chooses the victim. *(Desert part changed below.)*
- 2026-11-28: **Pot roll** decides keep (even) or pot (odd) and does nothing else; no more rolls that turn. Pot shown as a count. Snake eyes = both dice show 1, on a regular turn roll only. *(Turn now ends after the pot roll; see below.)*
- 2026-11-28: **Bank has unlimited cards;** no shortage rule. Piece limits stay standard (15 roads, 5 settlements, 4 cities). *(Piece limits doubled; see below.)*
- 2026-11-28: **Turn order by starting roll,** highest first, then clockwise. **Setup is standard Catan** (2 settlements and 2 roads each, second round in reverse, second settlement pays out); a setup road may be a boat on boat boards.
- 2026-11-28: **Longest Road break and tie rules** written out (standard).
- 2026-11-28: **Boats:** roads on land and coast edges, boats on sea and coast edges; roads and boats join only at your own settlement or city; only the open-end boat moves.
- 2026-11-28: **Trading:** active player only, after rolling (bank and ports too); several open offers; no gifts or same-resource trades; offers clear at end of turn.
- 2026-11-28: **Win only on your own turn; VP is computed,** never stored.
- 2026-11-28: **Fixed base board written into RULES.md** as coordinates, checked by script against the board rules. Reason: Claude Code can't check a physical rulebook.

## 2026-11-28: follow-up answers
- 2026-11-28: **Flight is Tue 12-15.** Dates in ROADMAP.md moved: Phase 0 go/no-go Thu 12-3, code freeze Sun 12-13, dress rehearsal Mon 12-14.
- 2026-11-28: **A 7 with the pot rule on ends the turn.** Order: discards, robber to a hex with an opponent's building, blind steal, pot roll (even keep, odd pot), then the turn ends immediately (no trading or building). Victim loses the card either way. Reason: family rule as played.
- 2026-11-28: **Desert follows the normal robber rule:** legal only if an opponent has a settlement or city touching it; the steal still happens. Replaces "desert always legal".
- 2026-11-28: **Pieces per player doubled:** 30 roads, 10 settlements, 8 cities, 30 boats; walls stay at 3; costs unchanged. Confirmed: double the pieces, not the costs.
- 2026-11-28: **A 7 with no one to steal from still ends the turn** (pot rule on).
- 2026-11-28: **Admin can also skip a turn or kick a player.** Skip resolves pending prompts randomly, then ends the turn. Kick removes the player from turn order and revokes their token; their pieces stay and their cards are removed.
- 2026-11-28: **Island boards: setup settlements may go on any island.**
- 2026-11-28: **Docs folder renamed `Docs/` to `docs/`.** Reason: CLAUDE.md and the docs refer to `docs/`, and Linux (Termux included) treats the names as different.
- 2026-11-28: **TIMELINE.md rewritten from ROADMAP.md's key dates** (flight Tue 12-15, Day 18). ROADMAP.md wins if they disagree. Reason: the old timeline had no flight date and outdated scope (boats, pass-and-play, Home Screen shortcuts).
- 2026-11-28: **Phase 0 test kit lives in `phase0/`,** a standalone folder with its own `package.json` and lockfile (runtime dependency `ws` only, tests on `node:test`). It's separate from the game so it can run on the Pixel before Phase 1 is finished, and it can be deleted after the go/no-go. Reason: Phase 0 is the biggest unknown and shouldn't wait on the game skeleton.
- 2026-11-28: **Phase 1 lobby: join, rejoin by token, and a `leave` intent.** `leave` is not in SPEC.md's message list; it frees a lobby seat so a closed tab or a wrong name doesn't fill the game while there is no admin page yet. Lobby only; it has no effect once a game starts. Reason: testing with 3-4 people needs a way to fix a wrong join.
- 2026-11-28: **Placeholder title "Family Catan"** on the client until a working title is picked. Reason: the page needs a heading; easy to change in `client/index.html`.

## 2026-11-28: Phase 2 engine choices
- 2026-11-28: **Board geometry is derived, not stored.** `state.board` holds hexes, ports, robber, buildings, roads, and a layout key. Vertices, edges, edge types, and port vertices are derived from the hexes and cached by layout (terrain is never cached). Vertex id `q,r,N|S`; edge id is its two vertex ids, sorted, joined by `|`. Reason: the SPEC sketch put vertices and edges in state, but storing them made saves large and the simulator about 4x slower; the derived data is a pure function of the hexes, so nothing is lost.
- 2026-11-28: **Pieces left are computed from the board,** not stored per player (config limit minus pieces on the board). Reason: nothing to keep in sync; a city automatically returns its settlement.
- 2026-11-28: **Hidden info in events:** an event's secret part sits in `private: { to: [playerIds], ... }` (stolen card type, discarded card types). Phase 3 views strip `private` for everyone not listed. Reason: one event format; the filter lives in one place.
- 2026-11-28: **`moveRobber` does the steal in the same action** (`victimId`, or none when no one qualifies). The separate `steal` step in the SPEC sketch isn't used. Reason: matches the SPEC message list and avoids an extra prompt.
- 2026-11-28: **Trade offers may name one player** (`to`); open offers to everyone are the default. **The active player can't counter a counter;** they make a new offer. Both are flagged in RULES.md Open items 4 and 5. Reason: needed a concrete behavior to test; easy to change.
- 2026-11-28: **Simulator:** random bots with their own seeded RNG; a game is "stuck" if it hasn't ended after 500 turns, a bot has no move, the engine throws, or an invariant breaks (negative cards, piece limits, distance rule, roads on sea). `npm test` runs a 35-game slice; `npm run simulate` runs 1,000 games each for 3 and 4 players.
- 2026-11-28: **Simulator bot trades with the bank toward its next build.** The first full run had 2 of 1,000 three-player games pass 500 turns; both still had legal moves and open spots, but the bot kept giving 4 cards for a random card. The 500-turn limit stays. Reason: a smarter bot, not a looser test.
- 2026-11-28: **Open items 4 and 5 confirmed:** the active player can't counter a counter (they decline or make a new offer), and an offer can be aimed at one player (default: everyone). Moved into RULES.md "Trading".

## 2026-11-28: Phases 3-5
- 2026-11-28: **Admin page never joins as a player,** even in the same browser as a player tab (web phase: I'm both). Reason: it would otherwise take over the player's seat and bump their tab.
- 2026-11-28: **Board is SVG markup set with innerHTML;** taps use data attributes. Zoom buttons sit above the board so they never cover ports. Reason: simple re-render on every state, and no element covers the board edge.
- 2026-11-28: **Builds and robber moves are two taps:** pick a glowing spot, then confirm. Reason: avoids mis-taps on a small phone board.
- 2026-11-28: **"Play again"** is open to any player once the game ends; it returns everyone to the lobby with the same seats, and the admin starts the next game.
- 2026-11-28: **No QR code.** The admin page shows the join URL in large text; players type it into Safari once and bookmark it. `client/vendor/` is gone, and the client has no dependencies. Reason: the small MIT QR library has web addresses in its comments and in an unused SVG helper, which the offline guard rejects; editing the vendored copy to slip past the guard isn't acceptable, and typing a short address once per session is fine for 3-4 people.

## 2026-11-29: Playtest feedback (rounds 1-2)
- 2026-11-29: **Playtest on real devices** (iPhone 18, iPhone 15, iPad, MacBook; two human games): everything worked. The pot roll and "turn ends after a 7" are the pot family rule, still scheduled for Phase 7 (kept there by choice).
- 2026-11-29: **An offer closes once everyone it was sent to has declined** (RULES.md Trading). Reason: the proposer's offer stayed open with no one left to answer.
- 2026-11-29: **Turn alert = 1 s full-screen yellow flash + short chime,** chime switchable per phone (🔔). iPhones don't allow websites to vibrate, and the chime is silent with the ringer switch off.
- 2026-11-29: **Player colors changed for red-green color blindness:** blue, orange, white, black, pink, sky blue (Okabe-Ito based), picked in the lobby; every piece and chip shows the player's initial; 6/8 tokens get a heavy outline, not just red text. Config default `colors` changed at the user's request.
- 2026-11-29: **Full-screen board** is a CSS overlay (iPhone Safari can't go truly full screen); real full screen is also requested where the browser allows it (iPad, Mac). **Landscape** puts the board left and the panels right. Neither can be forced: iPhone Safari can't lock orientation.
- 2026-11-29: **2 and 12 share one hex (family rule).** On the fixed board the 2 moves onto the 12's sheep hex (0,-2), which now produces on a 2 or a 12; the brick hex (-1,-1) that had the 2 gets a 9 (asked for: a number from 3-11, not 6 or 8). 9 was picked because it passes every board rule and leaves resources most balanced (sheep 13, wood 14, brick 12, wheat 12, ore 11 pips). Board data allows `number: [2, 12]`.
- 2026-11-29: **Files are served with `cache-control: no-store`.** Reason: after an update, a computer kept an old copy of the board code that didn't know the new colors and drew other players' pieces grey. A player color the page doesn't recognize now falls back to a distinct palette color, never grey.
- 2026-11-29: **Rolled hexes flash orange; robber choices flash a darker yellow, faster.** Asked for in the second playtest.
- 2026-11-29: **Version stamp** (`shared/version.js`): the server prints it at startup and in `/health`; pages show it at the bottom of the lobby and the game log, and show an "out of date, Reload" banner if they don't match the server. Bump it with every update players should reload for. Reason: a computer kept running an old copy of the page, and there was no way to see which version each device had.
- 2026-11-29: **Online playtest uses a Cloudflare quick tunnel** from the Mac (no account; the link changes each run). `PUBLIC_URL` puts the tunnel link first on the admin page. Use a 6-digit admin PIN because the admin page is reachable through the link. Steps: `docs/ONLINE_PLAYTEST.md`.

## 2026-11-29: Phase 7 (family rules), done before the online playtest
- 2026-11-29: **Phase 7 done before Phase 6** because the family is together for two days and the online playtest needs everyone apart.
- 2026-11-29: **Family rules are separate modules, `pot` and `walls`,** each a switch on the admin page (off by default; turn them on before Start). The empty `family` placeholder module is gone. Reason: the family may want one without the other.
- 2026-11-29: **Hook calls pass an `emit(event)` helper** as an extra last argument to `afterRoll` and `afterSteal`, so modules can announce events (pot paid, turn ended). The hook list is unchanged.
- 2026-11-29: **Pot state:** `state.pot` starts empty in every game; views show only its count. The stolen card waiting for the pot roll sits in `state.turn.potRoll`, which views never send. Pot roll and snake-eyes payout card types go only to the players involved.
- 2026-11-29: **Walls** live in `state.board.walls` and are built with a `buildWall` action; wall spots also appear in `legalBuilds` (piece `wall`) so the UI can highlight them.
- 2026-11-29: **Random board:** the base board's 19 positions and port sides, with terrain, number tokens (including 2/12), and port types shuffled from the game seed. If the number rules can't be met after 2,000 tries, "no adjacent equal numbers" is relaxed first, then "no adjacent 6/8", and the board records it in `relaxed` (never hangs). In 300 tested seeds no relaxing was needed.
- 2026-11-29: **Client reads building costs from the game's rules config** instead of its own copy (hard rule 5).

## 2026-11-29: Stable build
- 2026-11-29: **Branch `claude/stable-2026-11-29` marks a known-good build** (a frozen branch: this environment can't push git tags) (Phases 1-5 and 7 done, version 2026-11-29.6, 269 tests, simulator clean). Enhancements happen on the branch `claude/enhancements`; `claude/peaceful-faraday-v0q1pg` stays at the stable build until something is ready to bring over. Reason: play with enhancements while waiting for the Pixel 2 without risking the working game.

## 2026-11-30: Enhancements (branch claude/enhancements)
- 2026-11-30: **New lobbies start with the family rules (pot, walls) on and a random board** (`lobbyDefaults` in the rules config, at the user's request). The admin can still change them before Start; the choice is saved and kept for later games and restarts.
- 2026-11-30: **Dice roll animation:** every roll (turn, pot, turn order) tumbles for 0.7 s on all screens with a rattle (same 🔔 switch as the chime); the rolled-hex glow and roll pop-ups wait until the dice land. Skipped with the phone's Reduce Motion setting. Client only; the random tumbling faces are display-only (the result always comes from the server).
- 2026-11-30: **End-of-game recap.** The engine keeps `state.stats` (turn-roll totals, cards from production per player, and counts of discards, robber moves, steals, robbed, player and bank trades, pot won, cards lost to the pot). Only public information: no stolen or discarded card types. The win screen shows a dice chart, highlights, and a per-player table. Older saves get stats on first use.
- 2026-11-29: **Tag `stable-2026-11-29` marks a known-good build** (Phases 1-5 and 7 done, version 2026-11-29.6, 269 tests, simulator clean). Enhancements happen on the branch `claude/enhancements`; `claude/peaceful-faraday-v0q1pg` stays at the stable build until something is ready to bring over. Reason: play with enhancements while waiting for the Pixel 2 without risking the working game.
- 2026-11-30: **Computer players** (`server/bots.js`). Added on the admin page in the lobby; they play on the server through the same intents and checks as phones, deciding only from their own player view (own hand, counts for others, public board). One "normal" strategy: best-producing setup corners, cities > settlements > walls (big hand) > roads toward open corners, bank trades toward the next build, one 1-for-1 offer per turn (withdrawn after 8 s), robber on the leader's best hex, accept only trades that help and never help someone within 2 VP of winning. Moves are spaced by `BOT_DELAY_MS` (default 900 ms). Names come from a fixed list (Robo Rosie, Bot Bea, ...). If a move is ever refused, the server falls back to a random legal choice so the game can't stall. 4 computer players finish an 8 VP game in about 13 rounds.
- 2026-11-30: **Map catalog** (`shared/boards/index.js`): Classic (the fixed base board), Random, Lake, and Highlands, each with a name and description shown on the admin page; the lobby tells players which map is chosen. Lake and Highlands were found by a search over the classic terrain and number tokens (no same terrains touching, no matching or 6/8 numbers touching, 6s and 8s on four resources, production within 12-13 pips per resource) and saved as fixed data. One test file checks every fixed map against the board rules and plays simulated games on it.
- 2026-11-30: **Boats and the Islands map** (built on the map catalog). Boats follow RULES.md "Boats": sea or coast edges, 1 sheep + 1 wood, connect to your own coastal settlement/city or your boat (never directly to a road, and not through an opponent's building), one piece per edge, settlements may be built where your boats reach, one move per turn of an open-ended boat not built this turn (after rolling: the assumed flag `boatMoveAfterRoll`), Longest Road counts roads and boats and switches between them only at your own settlement or city, and either setup road may be a boat. Boats are on only for maps that set `boats: true`. 30 boats per player (Pieces table and the doubled-pieces decision; flagged in RULES.md Open items because the Boats section says 15). Ports must face the sea or the board's edge.
- 2026-11-30: **Islands map:** 37 hexes; the classic 19 land hexes split into a main island (12, with the desert) and two small islands (4 and 3) across a channel, found by the same balanced search (12-13 pips per resource; the north island has 14 pips, the south 9, and each has a port).
- 2026-11-30: **Simulator bot got two small upgrades** after 3 of 1,000 three-player Islands games passed 500 turns with plenty of legal moves left: it saves for a settlement instead of building more roads/boats once an open corner is within reach, and picks the best of three random setup corners. The 500-turn limit is unchanged. Result: 10,000 games on all five maps, 0 stuck.
- 2026-11-30: **Computer players use boats on boat maps** (only on `claude/enhancements`, where both features exist): when no open corner is within reach they extend with a road or a boat toward the best open corner, and may take a boat as a setup road. On Islands, 3 computer players build boats in most games and settle the small islands in nearly all of them.
- 2026-11-30: **15 boats per player** (user decision; closes the RULES.md open item). Not doubled like the other pieces.
- 2026-11-30: **Generated island maps** (branch `claude/feat-island-maps`, built on boats): **Random Islands** grows a compact main island and 2-3 small islands on a 37-hex sea (islands never touch), and **Two Coasts** copies the family-table layout from a photo with tiles shuffled each game. Shared helpers in `shared/boards/generate.js`: numbers placed by backtracking with random restarts so the number rules hold even on 64 hexes (relaxing and flagging a rule instead of hanging), and ports spread along coasts with no shared or touching corners. Generated from the game seed, so a game replays exactly. Simulator: Random Islands 2,000 games, 0 stuck.
- 2026-11-30: **Pass and play** (branch `claude/feat-pass-play`; replaces the 2026-11-28 "not in v1" decision for the enhancements branch only). One phone runs the whole game: open the page with `?pass` (link under the lobby). The rules engine runs in the browser (`shared/passplay.js`, `client/local-net.js`), so no server is needed once the page has loaded. Hard rule 1 (server authoritative) doesn't apply because there is no other device; every move still goes through `applyAction`. Hidden information: whenever the next move belongs to a different person (their turn, a discard, a trade offer to answer, a counter-offer), a full-screen "Pass the phone to Sis" cover hides everything until "I'm Sis" is tapped, and only that person's hand is in the view behind it. Pop-ups from the last person are cleared at the cover. Trade offers to everyone go round the other players in turn order. Computer players can fill seats (at least one person); they use the same decision code as on the server, moved to `shared/bots.js` (pure, the page passes the clock), and `shared/views.js` moved from `server/` so the page can build views. Undo (☰ menu, or on the cover) goes back to the last person's move, up to 30 moves, undoing computer moves in between; the dice come out the same because the random seed is part of the saved state. The game saves in the phone's browser storage after every move (under 1 MB even on Two Coasts) and resumes behind the cover after a reload. Reason: asked for; lets the family play with one phone when the hotspot or other phones aren't available.

## 2026-11-30: Fixes from testing the enhancements (Enhancements Test Plan doc)
- 2026-11-30: **20 boats per player** (was 15): 15 ran out on the island maps.
- 2026-11-30: **Moving a boat keeps it attached (family rule).** A moved boat must still touch its fixed end (the corner with your settlement, city, or other boat) and swings to another edge there; it can't jump to another settlement. Config `boatMoveStaysAttached` (true); false = Seafarers (any legal spot). RULES.md "Boats" updated at the user's request.
- 2026-11-30: **Classic map: 2/12 moved off the top sheep hex.** It swapped with the bottom ore hex's 11 (ore 2/12 at (-1,2), sheep 11 at (0,-2)). Of the swaps that keep every board rule and the 6/8s in place, this one leaves every resource's pips unchanged (sheep 13, wood 14, brick 12, wheat 12, ore 11).
- 2026-11-30: **Dice flash red and orange while rolling.**
- 2026-11-30: **Lobby shows the chosen map in bold with its emoji;** every map has one (`MAP_ICONS` in `shared/boards/index.js`), also shown on the admin page and the pass-and-play setup.
- 2026-11-30: **Pieces left moved into a pop-up** (a Pieces button beside the cards) to save space.
- 2026-11-30: **Pass and play asks on the page instead of with the browser's confirm box** (End game, Undo). A tester's End game did nothing on an iPhone; Safari can block `window.confirm`. The cover's Undo asks for a second tap. The page also scrolls to the top when the screen changes.
- 2026-11-30: **New stable build `claude/stable-2026-11-30`** (version 2026-11-30.5): everything on `claude/enhancements` after the test fixes; Themes stay out (user decision). `claude/stable-2026-11-29` and its tag stay frozen as the way back. `docs/WHATS_NEW.md` lists what each stable build added, for the GitHub release notes. Lake gets more water later from the user's example.
- 2026-11-30: **Stable build `claude/stable-2026-11-30b`:** the same game as stable-2026-11-30 (version unchanged, 2026-11-30.5) with the docs tidied, so the downloaded build's guides match the checklists. A docs-only build keeps the version number because phones don't need to reload.

## 2026-12-01: Phase 0 result
- 2026-12-01: **Phase 0 result: GO (Pixel 2).**
  - Host: Pixel 2, Android 10, Termux from F-Droid, Node v24.22.3 (nodejs-lts). Install needed `pkg upgrade` first (`pkg update` alone left Node unable to start: "CANNOT LINK EXECUTABLE"), and every install needs home Wi-Fi with the hotspot off.
  - Hotspot with no SIM: works. Auto-off disabled: yes.
  - Phones: 3 devices (2 iPhones and an iPad in Chrome), airplane mode + Wi-Fi, 26 minutes.
  - Drops: 10 in total (4, 4, 2), all from the lock tests and a hotspot restart; every reconnect after lock/unlock was automatic.
  - Termux kept running while Chrome showed /status: yes.
  - Address: 192.168.43.65 at start; 192.168.43.34 after hotspot off/on; 192.168.43.74 after a reboot. It changes every time, and a phone that opens a new address counts as a new player (browser storage is per address).
  - The real game (stable-2026-11-30b) also ran on the Pixel's hotspot with no issues, including a reconnect.
  - Reason: every reconnect was automatic and Termux survived in the background. The 4-phone, 30+ minute bar was not quite met (3 devices, 26 minutes); the Phase 8 soak test (2+ hours with phones) covers it. Plan for the flight: start the hotspot once and don't restart it mid-game; read the join address off Termux or the admin page each session.

## 2026-12-01: Game day on the Pixel
- 2026-12-01: **catan.local:** the server answers multicast DNS (Bonjour) questions for `catan.local` with its current IPv4 address (`server/mdns.js`, Node's built-in `dgram`, no new dependency). Phones join at http://catan.local:3000 whatever address the hotspot hands out, so one bookmark works every time, and seats survive an address change (browser storage is per address, and this one stays the same). On by default from the command line; `MDNS_NAME=off` turns it off (tests run with it off). If the port can't be opened the server logs it and carries on with IP addresses. The admin page shows catan.local as the join link, with the IP addresses under it. The `:3000` stays: Android won't let a normal app use port 80. Reason: Phase 0 showed the hotspot address changes on every hotspot or Pixel restart, and players on a plane aren't sitting together to read a new one. Not yet tested on the Pixel: Android may block it; the fallback is the IP address plus AirDrop, and one-tap seat recovery.
- 2026-12-01: **Start Catan and Stop Catan home-screen shortcuts** (`termux/`, via the Termux:Widget app from F-Droid). `bash termux/setup.sh` once (folder and admin PIN saved in `~/.catan/`); Start keeps the phone awake, starts the server, and opens the admin page in Chrome; Stop ends it and releases the wake lock. The hotspot itself stays a manual Quick Settings tap: Android doesn't let apps turn it on without root. Steps in `docs/GAME_DAY.md`. Reason: game day was several typed Termux commands.
