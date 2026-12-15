---
name: lan-party-game-kit
description: Use when designing or building a multiplayer game (board or card game) that friends or family play on their own phones over local Wi-Fi, a phone hotspot, or a tunnel — with hidden hands, turn rules, reconnects, and no accounts. Gives the proven architecture (pure rules engine, authoritative server, per-player views), the message protocol, the test strategy, and the reference files in the Koch-Catan repo.
---

# LAN party game kit

Architecture proven by Koch-Catan (a Catan-style game for 3-4 iPhones, played offline on a
plane via a phone hotspot and online via a Cloudflare tunnel). Reference files are in this repo;
`docs/ARCHITECTURE.md` has diagrams.

## Shape

- **One small Node server** (`ws` as the only dependency) serves the page and a WebSocket on one port, `0.0.0.0`, `PORT` env. No build step, no CDN, no web fonts: it must work with no internet (add a test that fails if `client/` contains `http://` or `https://`).
- **Phones are thin:** they send intents and draw whatever view they get. They never decide legality.
- **A pure rules engine shared by server and browser** (`shared/engine.js`): `applyAction(state, action) -> { state, events } | { error: { code, message } }`. Plain JSON state; no `Math.random`, `Date`, timers, network, or DOM; relative `.js` imports so it runs unchanged in Node and Safari. Randomness from a seeded counter-based PRNG stored in the state (`shared/rng.js`), so any game replays from its seed and undo can't re-roll dice.
- **Rules in config, variants as plug-in modules** with hooks (`afterRoll`, `afterSteal`, `handLimit`, `legalBuilds`, `actions`); see `shared/modules/`.

## Server rules

- **Authoritative:** every intent carries `clientActionId` and `expectedVersion`; reject duplicates (a resend after a reconnect) and stale versions, then send that client a fresh view.
- **Hidden information:** build one view per player (`shared/views.js`): own hand in full, others as counts; filter events too (a stolen card's type goes only to thief and victim). The admin view gets counts only. Test it: serialize every view and assert no other hand leaks.
- **Seats and reconnects:** join returns a token stored on the phone; reconnect with the token gets the seat back; one live socket per seat; heartbeat both ways; the client reconnects on `visibilitychange`/`pageshow` (iPhone Safari kills sockets when the screen locks).
- **Saves:** atomic write after every action plus the last N snapshots; load on start; admin undo/load save.
- **Admin page** (PIN): seats, rules, map, start; in game: skip turn, resolve a stuck prompt, kick, undo. It's what saves a game when a phone dies.
- **Extras that are not game state** (chat) go through a separate relay (`server/chat.js`): only sender and recipient get a message; no version check; dedupe by `clientActionId`; rate limit.

## Client

- Phone-first: 44px tap targets, no hover-only controls, bottom sheets for choices, a turn chime, a version stamp that shows "out of date, Reload" when the server's version differs, `cache-control: no-store`.
- Pass-and-play mode for free: run the shared engine in the browser behind a "pass the phone to X" cover (`client/local-net.js`, `shared/passplay.js`).

## Tests (node:test)

- A test for every written rule; rules marked "(assumed)" behind config flags.
- A seeded random-bot simulator that plays thousands of games and prints any seed that gets stuck (`tests/sim/`, `npm run simulate`). It caught strategy dead-ends, not just engine bugs.
- Integration: scripted WebSocket clients play a full game with a drop and reconnect; crash-resume from the save.
- Real devices early: the bugs that matter (sleeping sockets, changing hotspot addresses, stale browser copies) only show up there.

## Hosting

Offline on a phone hotspot: see `android-node-host`. Online: a Cloudflare quick tunnel (`cloudflared tunnel --url http://localhost:3000`) plus a `PUBLIC_URL` env so the admin page shows the link; https means the client automatically uses `wss`.
