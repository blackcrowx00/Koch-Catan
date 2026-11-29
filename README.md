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
| `claude/stable-2026-11-29` | **The stable build.** A frozen snapshot of the game tested on 2026-11-29 (version 2026-11-29.6, Phases 1-5 and 7). Nothing gets pushed to it. Use this one for real games. |
| `claude/enhancements` | **All enhancements together, for playing.** Each feature is also on its own `claude/feat-…` branch started from stable, so any one can be promoted to a new stable build on its own. |
| `claude/feat-family-defaults` | Feature: family rules (pot, walls) and the random board on by default. |
| `claude/feat-dice-anim` | Feature: dice roll animation and rattle. |
| `claude/feat-recap` | Feature: end-of-game recap (dice chart, highlights, per-player stats). |
| `claude/feat-bots` | Feature: computer players (add them on the admin page). |
| `claude/feat-maps` | Feature: map catalog (Classic, Random, Lake, Highlands). |
| `claude/feat-boats` | Feature: boats and the Islands map. Built on `claude/feat-maps`, so promoting it brings the map catalog too. |
| `claude/feat-island-maps` | Feature: Random Islands and Two Coasts maps; 15 boats per player. Built on `claude/feat-boats`. |
| `claude/feat-pass-play` | Feature: pass and play, one phone for everyone (open the page with `?pass`, or tap the link under the lobby). Built on `claude/enhancements`. |
| `claude/feat-themes` | Try-out only: look-and-feel themes (not merged into enhancements yet). |
| `claude/peaceful-faraday-v0q1pg` | The branch used up to the stable build. Left as it is (same as stable). |

The tag **`stable-2026-11-29`** (made on GitHub, 2026-11-29) points to the same commit as the frozen branch (`a012dbe`). The branch exists because Claude's environment can push branches but not tags. To make another tag on GitHub: **Releases** → **Draft a new release** → **Choose a tag**: type `stable-2026-11-29` ("Create new tag on publish") → **Target**: `claude/stable-2026-11-29` → **Publish release**.

To download a branch: GitHub branch menu → pick the branch → **Code** → **Download ZIP**.
