# SPEC: Offline Catan-Style Family Game

## Vision
A from-scratch, Catan-style game our family can play on separate phones during a Southwest flight with no internet. One old Android phone (likely a Pixel 2, no SIM) runs a hotspot and the game server and doesn't play. Everyone else joins from iPhone Safari. We build and test it as a normal website first (so I can play with my mom and sister in different cities), then move it onto the offline hotspot setup.

Private family project: not published, not distributed, own name and art.

## Goals
- 3-4 players now; 5-6 players in a later phase.
- Base Catan rules plus our family rules (see RULES.md).
- Works offline over a local hotspot with no internet.
- Reliable reconnects and crash recovery.
- Small and quiet: one host phone, a power bank in plain sight, headphones for sound.

## Non-goals
- Public release, accounts, matchmaking, app stores.
- Full Seafarers or Cities & Knights (components only, see RULES.md).
- Development cards (removed in our rules).
- Event die and metropolis (deferred to later builds).

## Constraints
- Airline: Southwest. Phones in airplane mode with Wi-Fi on. Crew can say no; fallback is pass-and-play.
- Plain HTTP and ws:// on the plane (no certificates).
- iPhone quirks: no Wake Lock or service workers over plain HTTP. Plan for Auto-Lock off and a NoSleep-style trick.
- Everything installed ahead of time. No internet dependencies at runtime.

## Architecture
```
[iPhone Safari] x 3-4  <--WebSocket-->  [Host: Node server]
                                         - serves client files
                                         - authoritative game state + rules engine
                                         - saves state.json after every action
Web phase: server on a free host or tunnel
Flight phase: server in Termux on the old Android, hotspot on, no SIM
```
- One Node service serves static files and WebSocket on the same port.
- Read the port from `process.env.PORT`. Add a `/health` route. Send WebSocket pings about every 30 seconds.
- Fallback host: Raspberry Pi Zero 2 W (about $15) if the Android hotspot fails. The 2013 Pi has no Wi-Fi and won't work.

## Game state (sketch)
```
GameState {
  phase: lobby | setup | main | ended
  players: [{ id, name, color, resources, pieces, vp, connected }]
  board: { hexes, vertices, edges, ports, robberHex }   // edges typed: land | sea | coast
  turn: { activePlayerId, diceRolled, pendingDiscards, pendingTrades }
  bank: { resources }
  awards: { longestRoad }
  pot: { cards }
  log: [events]
  rules: config
}
```
- Axial hex coordinates; vertices and edges derived once, with stable IDs.
- Board is data (not code) so base, random, island, and extended boards all work.

## Messages
- Client to server: `join`, `startGame`, `rollDice`, `build`, `moveRobber`, `discard`, `proposeTrade`, `respondTrade`, `bankTrade`, `endTurn`.
- Server to client: `state` (per-player view), `event`, `error`, `prompt`.
- Players reconnect with a token stored in localStorage.

## Testing
- Unit tests for every rule, especially Longest Road (with boats), robber, discard, and pot.
- Random-bot simulator: 1,000+ headless games per config; a game that can't finish is a bug.
- Integration: scripted WebSocket clients play a full game.
- Device tests: real iPhones, Safari, airplane mode, locked screens.
- Soak test: 2+ hours on the host phone on a power bank.

## Risks
| Risk | Mitigation |
|---|---|
| Android hotspot won't run without a SIM | Test early (Phase 0); Pi Zero 2 W fallback |
| Android kills Termux in background | Wake lock, battery Unrestricted, screen on |
| Host overheats or dies | Plugged in, visible on tray table, airflow |
| iPhones drop a "no internet" network | Airplane mode, test each phone |
| iPhone screen locks mid-game | Auto-Lock off, NoSleep-style trick |
| Rules bugs in edge cases | Random-bot simulation, host "fix" screen |
| Crew says turn it off | Pass-and-play fallback |
| Time runs out | Follow the cut order in ROADMAP.md |
