# Koch-Catan

Private, offline Catan-style family game for phones on a local hotspot. Start with `CLAUDE.md` and `docs/`.

```
npm ci          # install (ws only)
npm test        # all tests
npm start       # server on 0.0.0.0, PORT defaults to 3000; prints join URLs
npm run simulate
```

`phase0/` is a separate test kit for the hotspot host (see `phase0/README.md`).

## Branches

| Branch | Purpose |
|---|---|
| `main` | GitHub's default branch: the same as `claude/enhancements` as of 2026-12-15 (the flight build plus the four test maps), after the family test. |
| `claude/stable-2026-12-10` | **The stable build for the flight** (code freeze Sun 12-13). Everything in stable-2026-12-02, plus Start Catan opening `http://127.0.0.1:3000/admin` so Chrome can't show a stale offline copy. Online playtest and the 3-hour Pixel test passed. Version 2026-12-01.1. Nothing gets pushed to it. What changed: `docs/WHATS_NEW.md`; how to run it: `docs/GAME_DAY.md`. |
| `claude/stable-2026-12-02` | Previous stable build: stable-2026-12-01 plus one fix: Start Catan waits for the server before opening Chrome (no stale "Offline" admin page), and the architecture diagrams (`docs/ARCHITECTURE.md`) and Windows online-playtest steps. Version 2026-12-01.1. Kept frozen. |
| `claude/stable-2026-12-01` | Previous stable build: everything in stable-2026-11-30b plus game day on the Pixel: Start/Stop Catan home-screen buttons and http://catan.local:3000 (version 2026-12-01.1; tested on the Pixel). Kept frozen. |
| `claude/stable-2026-11-30b` | Previous stable build: same game as stable-2026-11-30 with tidied docs (version 2026-11-30.5). Kept frozen. |
| `claude/stable-2026-11-30` | Previous stable build: everything tested on 2026-11-30 except Themes (version 2026-11-30.5). Kept frozen. |
| `claude/stable-2026-11-29` | The previous stable build (version 2026-11-29.6, Phases 1-5 and 7), kept frozen so you can always go back to it. |
| `claude/enhancements` | **Work in progress, for playing.** New work lands here first and is promoted to a new stable build after testing. |
| `claude/feat-playtest-2` | Fixes from the 2026-11-30 enhancements test (merged into enhancements and stable-2026-11-30). |
| `claude/feat-family-defaults` | Feature: family rules (pot, walls) and the random board on by default. |
| `claude/feat-dice-anim` | Feature: dice roll animation and rattle. |
| `claude/feat-recap` | Feature: end-of-game recap (dice chart, highlights, per-player stats). |
| `claude/feat-bots` | Feature: computer players (add them on the admin page). |
| `claude/feat-maps` | Feature: map catalog (Classic, Random, Lake, Highlands). |
| `claude/feat-boats` | Feature: boats and the Islands map. Built on `claude/feat-maps`, so promoting it brings the map catalog too. |
| `claude/feat-island-maps` | Feature: Random Islands and Two Coasts maps; 15 boats per player. Built on `claude/feat-boats`. |
| `claude/feat-pass-play` | Feature: pass and play, one phone for everyone (open the page with `?pass`, or tap the link under the lobby). Built on `claude/enhancements`. |
| `claude/feat-gameday` | Game day on the Pixel: Start/Stop Catan home-screen shortcuts and http://catan.local:3000 (see `docs/GAME_DAY.md`). In stable-2026-12-01. |
| `claude/feat-maps-2` | Test maps from photos of family games: Triangle Lake, Big Island, Seafarer Isles, Grand Archipelago (marked "Test map"). In enhancements; not in stable. |
| `claude/feat-chat` | Private chat: tap a player's name to message them; they get a pop-up and a dot. In enhancements; not in main yet. |
| `claude/feat-themes` | Themes: a Look switch on the admin page (Classic, Retro Pixel, Sleek, Tabletop) that changes every phone. Brought up to date with `main` on 2026-12-15; in enhancements, not in main or stable yet. |
| `claude/peaceful-faraday-v0q1pg` | The branch used up to the stable build. Left as it is (same as stable). |

Tags: **`stable-2026-11-29`** (made on GitHub, 2026-11-29) points to the same commit as its frozen branch (`a012dbe`); **`stable-2026-11-30`**, **`stable-2026-11-30b`**, **`stable-2026-12-01`**, **`stable-2026-12-02`**, and **`stable-2026-12-10`** are made the same way for their `claude/stable-…` branches. The branches exist because Claude's environment can push branches but not tags. To make a tag on GitHub: **Releases** → **Draft a new release** → **Choose a tag**: type the name, e.g. `stable-2026-12-10` ("Create new tag on publish") → **Target**: the matching `claude/stable-…` branch → paste that build's section of `docs/WHATS_NEW.md` as the description → **Publish release**.

To download a branch: GitHub branch menu → pick the branch → **Code** → **Download ZIP**.
