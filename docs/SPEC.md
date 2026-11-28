# SPEC: Offline Catan-Style Family Game

## Vision
A from-scratch, Catan-style game our family can play on separate phones during a Southwest flight with no internet. One old Android phone (a Pixel 2, no SIM) runs the hotspot, the game server, and the admin page. It doesn't play. Everyone else joins from iPhone Safari. We build and test it as a normal website first (so I can play with my mom and sister in different cities), then move it onto the offline hotspot setup.

Private family project: not published, not distributed, own name and art.

## Goals
- 3-4 players now; 5-6 players in a later phase.
- Base Catan rules plus our family rules (see RULES.md). Default VP target 8.
- Works offline over a local hotspot with no internet.
- Reliable reconnects and crash recovery.
- Small and quiet: one host phone, a power bank in plain sight, headphones for sound.

## Non-goals (v1)
- Public release, accounts, matchmaking, app stores.
- Full Seafarers or Cities & Knights (components only, see RULES.md).
- Development cards (removed in our rules).
- Boats and island boards (rules written; Later build).
- Pass-and-play / single-phone mode (Later build). If the crew says to turn the hotspot off, there is no in-app fallback in v1.
- Event die and metropolis.

## Constraints
- Airline: Southwest. Phones in airplane mode with Wi-Fi on. Crew can say no.
- Plain HTTP and ws:// on the plane (no certificates).
- **iPhone over plain HTTP:**
  - No Wake Lock and no service workers (both need HTTPS). Don't build NoSleep-style tricks. Screens stay awake through settings: Auto-Lock "Never" and Low Power Mode off. Low Power Mode limits Auto-Lock to 30 seconds.
  - Safari suspends the page when the screen locks or the user switches apps, so sockets die. The client must detect this and reconnect (see "Client").
  - Use a Safari bookmark or the QR code, not "Add to Home Screen". A Home Screen web app has its own storage, separate from Safari, so it won't see the reconnect token.
- **Android 11 hotspot address changes.** The Pixel 2's hotspot subnet can change when the hotspot is turned off and on. There is no fixed join URL: the server shows the current one each session.
- Everything installed ahead of time. No internet dependencies at runtime.

## Architecture
```
[iPhone Safari] x 3-4  <--WebSocket-->  [Host: Node server]
                                         - serves client/ and shared/
                                         - authoritative game state + rules engine
                                         - saves after every action
[Admin page] (Chrome on the host) <----> - /admin: settings and fixes
Web phase: server on my laptop behind a tunnel (or a free host)
Flight phase: server in Termux on the Pixel 2, hotspot on, no SIM
```

### Server
- One Node service serves static files and WebSocket on the same port.
- Listen on `0.0.0.0`. Read the port from `process.env.PORT` (default 3000). Add a `/health` route.
- At startup, print every join URL found in `os.networkInterfaces()`. The admin page shows the URL in large text and as a QR code.
- QR code: drawn by one small, vendored, MIT-licensed QR script in `client/vendor/` (the only client dependency).
- **Heartbeat:** send a WebSocket ping every 30 s; terminate sockets that miss a pong. A disconnect is not a forfeit: the player is marked disconnected and keeps their seat.
- One live socket per player token. A new connection replaces the old one.
- **Saves:** after every action, write `saves/state.json` atomically (write a temp file, then rename). Keep the last 20 snapshots for undo. Each save holds `schemaVersion`, the rules config, and the PRNG state. Load the latest save on startup.
- **Actions:** every client intent carries `clientActionId` and `expectedVersion`. The server rejects duplicates and stale versions with an error code, so double taps and retries after a reconnect can't apply twice.

### Admin page (`/admin`)
- Protected by a PIN from `process.env.ADMIN_PIN` (printed at startup). On the flight it is opened in Chrome on the Pixel 2 while Termux keeps running.
- Shows card counts only, never hands (in the web phase I am both admin and a player).
- Before the game: VP target (default 8), family-rule toggles, board, seat order, start game. Shows the join URL and QR code.
- During the game:
  - Resolve a pending prompt for a player: discard, robber, steal, pot roll. The server makes a random legal choice.
  - Skip turn: resolve any pending prompts randomly, then end the current turn.
  - Kick a player: remove them from the turn order and revoke their token. Their pieces stay on the board; their cards are removed.
  - Undo the last action (from snapshots).
  - Approve a "reclaim my seat" request.
  - Load a save or reset.

### Client
- Plain ES modules, no build step. The server also serves `shared/` at `/shared/` so the client runs the same rules code for highlights. All imports are relative paths ending in `.js`.
- Relative URLs only. Pick `ws` or `wss` from `location.protocol`.
- **Heartbeat:** send `{type: "ping"}` every 10 s. If no `pong` arrives within 5 s, close and reconnect.
- Also reconnect on `visibilitychange` (when visible) and `pageshow`. Back off from 0.5 s to a 2 s cap.
- On every connect and reconnect, the server sends a full snapshot of that player's view with its `version`. The client replaces its state wholesale (no diffs).
- The player token lives in `localStorage`. If it's missing, the player taps "Reclaim my seat", picks their name, and the admin approves.
- Show a "Reconnecting..." banner while disconnected.

### Rules engine (`shared/`)
- `applyAction(state, action) -> { state, events } | { error: { code, message } }`. It never throws for an illegal action.
- Pure and deterministic. State is plain JSON (no classes or Maps).
- No `Math.random`, `Date`, timers, network, or DOM. Randomness (dice, steals, random boards) comes from a seeded PRNG whose state lives in `state.rng`, so any simulator failure can be replayed from its seed.

### Rule modules (plug-ins)
Family rules and expansions are modules that hook into the base engine. The base engine calls these hooks; a module implements only the ones it needs:
- `config(baseConfig) -> config`: add pieces, costs, and flags.
- `handLimit(state, playerId, base) -> number` (walls: base + 2 per wall).
- `afterSteal(state, ctx) -> state` (pot: pot roll, then end the turn). Called after every robber move, with `ctx.stolenCard` null when there was nothing to steal.
- `afterRoll(state, dice) -> state` (pot: snake-eyes payout).
- `legalBuilds(state, playerId, base) -> builds` (walls, boats).
- `actions`: extra action types and their handlers (boats: `moveBoat`).

Changing this list needs a DECISIONS entry.

## Game state (sketch)
```
GameState {
  schemaVersion
  version                       // +1 per applied action
  rng: { seed, counter }
  phase: lobby | orderRoll | setup | main | ended
  players: [{ id, name, color, seat, resources, pieces, walls, connected }]  // VP is computed, not stored
  board: { hexes, vertices, edges, ports, robberHex }   // edges typed: land | sea | coast
  turn: {
    activePlayerId,
    dice: [d1, d2] | null,
    step: roll | discard | robber | steal | potRoll | main,
    pendingDiscards,
    offers,
    boatMovedThisTurn
  }
  awards: { longestRoad: playerId | null }
  pot: { cards }               // per-player views show the count only
  log: [events]
  rules: config
}
```
- No bank object: the bank is unlimited.
- Axial hex coordinates; vertices and edges derived once, with stable IDs.
- Board is data (not code) so base, random, island, and extended boards all work. The fixed base board is in RULES.md.

## Per-player views
- Your own hand in full. Other players: card counts only.
- The log and events are filtered too: the stolen card's type goes only to the thief and the victim, and others see discard counts, not card types.
- Pot: count only.
- Admin view: counts only.

## Messages
- Client to server: `join`, `reclaimSeat`, `rollForOrder`, `placeSetup`, `rollDice`, `build`, `discard`, `moveRobber` (with `victimId`), `potRoll`, `proposeTrade`, `respondTrade` (accept, decline, or counter), `cancelTrade`, `bankTrade`, `endTurn`, `ping`. Later: `moveBoat`.
- Admin to server: `setRules`, `setSeats`, `startGame`, `resolvePrompt`, `skipTurn`, `kickPlayer`, `undo`, `approveReclaim`, `loadSave`, `resetGame`.
- Server to client: `state` (per-player snapshot with `version`), `event`, `error` (`code`, `message`), `prompt`, `pong`.
- Every client intent includes `clientActionId` and `expectedVersion`.

## Testing
- Unit tests for every rule in RULES.md, especially Longest Road (breaks and ties), robber targets, discard with walls, and the pot.
- Test that the fixed base board obeys the board rules.
- Hidden-info test: player A's serialized view never contains another player's card types.
- Offline guard: a test fails if `client/` contains any `http://` or `https://` URL.
- Duplicate and stale action test.
- Random-bot simulator: 1,000+ headless seeded games per config; a game that can't finish is a bug, and the failing seed is printed.
- Integration: scripted WebSocket clients play a full game, including a socket dropped mid-turn and reconnected.
- Crash-resume: kill the server mid-game, restart, and the game continues from the save.
- Device tests: real iPhones, Safari, airplane mode, screens locking and unlocking.
- Soak test: 2+ hours on the host phone on a power bank.

## Hosting
- **Web phase:** run the server on my laptop behind a tunnel (for example a Cloudflare quick tunnel). It gives https, so the client picks wss automatically. Free hosts may sleep or wipe their disk, which loses saves.
- **Flight phase:** Termux on the Pixel 2 with `nodejs-lts` (Termux's plain `nodejs` package tracks the newest release, not LTS). Run `npm ci` and `npm test` on the phone itself.
- **Fallback host:** Raspberry Pi Zero 2 W, ordered now as insurance. It needs a microSD card, power, and access-point setup. The 2013 Pi has no Wi-Fi and won't work.

## Risks
| Risk | Mitigation |
|---|---|
| Android hotspot won't run without a SIM | Test early (Phase 0); Pi Zero 2 W already ordered |
| Hotspot address changes | Join URL and QR shown each session; no fixed URL |
| Android kills Termux in background | Wake lock, battery Unrestricted, screen on |
| Host overheats or dies | Plugged in, visible on tray table, airflow |
| iPhones drop a "no internet" network | Airplane mode, test each phone |
| iPhones auto-join the airline network | Turn off Auto-Join for "SouthwestWiFi" |
| iPhone screen locks mid-game | Auto-Lock Never, Low Power Mode off |
| Socket dies on lock or app switch | Client heartbeat, auto-reconnect, full snapshot |
| Game stuck on a prompt (disconnected player) | Admin "resolve prompt", skip turn, or kick |
| Rules bugs in edge cases | Seeded simulator, admin undo |
| Crew says turn it off | No v1 fallback; pass-and-play is a Later build |
| Time runs out | Follow the dates and cut order in ROADMAP.md |
