# CLAUDE.md

Offline, Catan-style family game for 3-4 phones (5-6 later). Private family project. Working title: TBD.

**Before any task: read `docs/SPEC.md`, `docs/RULES.md`, `docs/DECISIONS.md`, and `docs/ROADMAP.md`.**

## Stack
- Node.js (current LTS), ES modules, JavaScript. `ws` for WebSockets.
- Client: vanilla JS (Preact only if it clearly helps), SVG board. No frameworks that need a build server.
- Tests: `node:test` or Vitest. Optional bundler: esbuild.

## Layout
- `shared/`  pure rules engine (no network, no DOM, no timers)
- `server/`  HTTP static server + WebSocket + save/load
- `client/`  browser UI (phone-first, iPhone Safari)
- `tests/`   unit, integration, simulation
- `docs/`    spec, rules, decisions, roadmap

## Commands (keep these working)
- `npm install`
- `npm test`
- `npm start`  (reads `process.env.PORT`, default 3000)
- `npm run simulate`  (random-bot games to find stuck states)

## Hard rules
1. The server is authoritative. Clients send intents; the server validates everything.
2. Never send a player another player's hand. Send card counts only.
3. The rules engine is pure: `applyAction(state, action) -> newState | error`.
4. Nothing is hard-coded: counts, costs, limits, and variants live in a rules config. Family rules are plug-in modules.
5. The game must work with NO internet: no CDN scripts, web fonts, remote images, or analytics. Use relative URLs. Pick `ws` or `wss` from `location.protocol`.
6. Write tests first for rules. Every rule in `docs/RULES.md` needs a test.
7. Phone-first UI: tap targets of at least 44px, no hover-only controls.
8. Do not change `docs/RULES.md` rules without asking. Flag ambiguities instead of guessing.
9. Stay inside the current roadmap phase. No extra features.
10. Keep dependencies minimal. Install everything ahead of time (the flight has no internet).

## End of every session
- Update `docs/ROADMAP.md` (check off done items, note what's next).
- Add any new decisions to `docs/DECISIONS.md` with the date and the reason.
- Commit with a clear message. One phase per session where possible.
