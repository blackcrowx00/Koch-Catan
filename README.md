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
| `claude/enhancements` | **Where new work goes.** Started identical to stable; enhancements land here so the stable build never breaks. |
| `claude/peaceful-faraday-v0q1pg` | The branch used up to the stable build. Left as it is (same as stable). |

A git tag would be the usual way to mark the stable build, but this environment can push branches and not tags, so the frozen branch does that job. To make a real tag on GitHub: **Releases** → **Draft a new release** → **Choose a tag**: type `stable-2026-11-29` ("Create new tag on publish") → **Target**: `claude/stable-2026-11-29` → **Publish release**.

To download a branch: GitHub branch menu → pick the branch → **Code** → **Download ZIP**.
