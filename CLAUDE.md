# CLAUDE.md

Offline, Catan-style family game for 3-4 phones (5-6 later). Private family project. Working title: TBD.

**Before any task: read `docs/SPEC.md`, `docs/RULES.md`, `docs/DECISIONS.md`, and `docs/ROADMAP.md`.**

## Stack
- Node.js LTS (on the host phone: Termux `nodejs-lts`), ES modules, plain JavaScript. `ws` for WebSockets.
- Client: vanilla JS, SVG board. No frameworks and no build step.
- Tests: `node:test`.
- Runtime dependency: `ws` only. One exception: a small vendored QR script in `client/vendor/`. Any other dependency needs a DECISIONS entry first.

## Layout
- `shared/`  pure rules engine (no network, no DOM, no timers); also served to the browser
- `server/`  HTTP static server + WebSocket + admin page + save/load
- `client/`  browser UI (phone-first, iPhone Safari); `client/vendor/` for the QR script
- `tests/`   unit, integration, simulation
- `docs/`    spec, rules, decisions, roadmap
- `saves/`   game saves (gitignored)

## Commands (keep these working)
- `npm ci` (or `npm install` when changing dependencies; commit the lockfile)
- `npm test`
- `npm start`  (reads `process.env.PORT`, default 3000; listens on `0.0.0.0`; prints the join URLs)
- `npm run simulate`  (seeded random-bot games to find stuck states; prints failing seeds)

## Hard rules
1. The server is authoritative. Clients send intents; the server validates everything.
2. Hidden information: each player gets their own view. Never send a player another player's hand, only card counts. This includes the log and events (a stolen card's type goes only to the thief and the victim). The admin view shows counts only.
3. The rules engine is pure: `applyAction(state, action) -> { state, events } | { error }`. State is plain JSON. No `Math.random`, `Date`, timers, network, or DOM in `shared/`; randomness comes from the seeded PRNG in `state.rng`.
4. `shared/` must run unchanged in Node and Safari: relative imports ending in `.js`, no package imports, no `node:` imports.
5. Nothing is hard-coded: counts, costs, limits, and variants live in the rules config. Family rules are plug-in modules that use the hook interface in `docs/SPEC.md`.
6. The game must work with NO internet: no CDN scripts, web fonts, remote images, or analytics. Use relative URLs. Pick `ws` or `wss` from `location.protocol`. A test fails if `client/` contains any `http://` or `https://` URL.
7. Every client intent carries `clientActionId` and `expectedVersion`; the server rejects duplicates and stale versions.
8. Write tests first for rules. Every rule in `docs/RULES.md` needs a test. Rules marked (assumed) go behind a config flag, and their test names say "(assumed)".
9. A roadmap item is done only when its tests pass, `npm test` is green, and (for engine changes) `npm run simulate` finishes with 0 stuck games. Never delete, skip, or weaken a test to get to green.
10. Phone-first UI: tap targets of at least 44px, no hover-only controls.
11. Do not change `docs/RULES.md` rules or config defaults without asking. Flag ambiguities in the "Open items" section of `docs/RULES.md` instead of guessing.
12. Stay inside the current roadmap phase. No extra features. If the phase is blocked or finished, stop and ask; don't start the next phase on your own.
13. Keep dependencies minimal. Install everything ahead of time (the flight has no internet).

## End of every session
- Update `docs/ROADMAP.md` (check off done items, note what's next).
- Add any new decisions to `docs/DECISIONS.md` with the date and the reason.
- Commit with a clear message, including `package-lock.json` if it changed. One phase per session where possible.
