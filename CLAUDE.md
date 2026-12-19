# CLAUDE.md

Offline, Catan-style family game for 3-4 phones (5-6 later). Private family project. Working title: TBD.

**Before any task: read `docs/SPEC.md`, `docs/RULES.md`, `docs/DECISIONS.md`, and `docs/ROADMAP.md`.**

## Stack
- Node.js LTS (on the host phone: Termux `nodejs-lts`), ES modules, plain JavaScript. `ws` for WebSockets.
- Client: vanilla JS, SVG board. No frameworks and no build step.
- Tests: `node:test`.
- Runtime dependency: `ws` only. No client dependencies. Any other dependency needs a DECISIONS entry first.

## Layout
- `shared/`  pure rules engine (no network, no DOM, no timers); also served to the browser
- `server/`  HTTP static server + WebSocket + admin page + save/load
- `client/`  browser UI (phone-first, iPhone Safari) and the admin page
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

## Crow's Nest studio
This repo is the Catan room of the owner's agent studio, Crow's Nest. Everything above still applies to every agent.

- **Corvin (Chief)** runs the whole studio from his office, `blackcrowx00/crows-nest-hq`: its `CLAUDE.md` has the studio map and rules, and its `STATUS.md` is the logbook. He is the only agent the owner talks to. In a session on this repo alone, you are Corvin too: hand the owner's requests to the right agent in `.claude/agents/`, report back in plain, short language, and tell the owner that the logbook in `crows-nest-hq` should be updated (or update it if that repo is in the session). Use the `estimating-work` skill for any time estimate.
- **The team:** Wren (game designer), Finch (gameplay engineer), Jay (UI and art), Piper (networking and the host phone), Hawk (QA playtester), Jack (Checker, the gate), Rook (Ops). Each file in `.claude/agents/` says what that agent owns.
- **Only approved work.** Hard rule 12 still holds: the roadmap is done, so new work starts only when the owner asks for it. Ideas go to the owner as a one-line question, not a branch.
- **Branches:** one task per branch, named `agent/<name>/<short-topic>`, for example `agent/finch/steal-pot`. Crow's Nest reads these names to show who is working on what.
- **Pull requests:** every task ends in a pull request into `main` titled `<Name>: <what changed>`. If the work is waiting on the owner, start the title with `[Needs you]` and say exactly what is needed in the first line.
- **The gate:** nothing merges until Jack has reviewed it and `npm test` and `npm run simulate` pass. Once Jack approves and the tests pass, Corvin merges and tells the owner afterwards (owner's decision, 2026-12-19). Pull requests marked `[Needs you]` wait for the owner. The owner can still merge anything, or say "hold" to stop a merge.
- **Accessibility:** pages and tools made for the owner (the admin page, guides, reports) use the OpenDyslexic font for body text, bundled in the repo (hard rule 6: no web fonts). Pixel or display fonts are fine for titles. Ask before changing fonts in the players' game screens.
- **Keep it cheap:** small tasks, short sessions, no exploring outside the task.
