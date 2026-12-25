# Koch-Catan

A private, offline, Catan-style game for the family's phones. One small Node server holds the game; every phone plays in Safari. It runs anywhere: on the Pixel 2's own Wi-Fi hotspot with no internet (made for a flight), on a PC at home, or online through a free tunnel. Current version: **2026-12-25.1** (branch `main`). Previous main: 2026-12-24.1 (commit `8092cdd`), to go back if needed; end any Leadville-opoly game first, because the older version can't carry on a newer game. The last one without Leadville-opoly is 2026-12-22.1 (commit `0fa173c`; end any Leadville-opoly game first; the older version can't open one).

Contributors: start with `CLAUDE.md` and `docs/` (SPEC, RULES, DECISIONS, ROADMAP).

## What's in the game

- **Base game for 3-4 players:** turn-order roll, snake setup, dice and production, robber and discards, building, bank/port and player trades (several offers, counters), Longest Road, win screen.
- **Family rules** (on by default, switchable per game): the **pot rule** (pot roll after a steal; a 7 ends the turn; snake eyes takes the pot), **city walls** (+2 hand limit each), and 2 and 12 sharing one hex.
- **11 maps:** Classic, Random, Lake, Highlands; with boats: Islands, Random Islands, Two Coasts; and four **test maps** from family-game photos, tagged "Test map": Triangle Lake, Big Island, Seafarer Isles, Grand Archipelago.
- **Boats** on island maps (20 per player; a moved boat stays attached to its corner).
- **Computer players** to fill seats (admin page).
- **Pass and play:** one phone for everyone (`?pass`, or the link under the lobby), with a "pass the phone to..." cover so nobody sees another hand.
- **Main lobby:** everyone joins here first, chats as a group, and votes for a game; the host picks one and every phone opens its start page. Catan and Leadville-opoly are ready.
- **Leadville-opoly** (2-4 players): a property-trading game about the family's Leadville trips, with buying, auctions, building, trading, mortgages, and computer players. Rules: `property-game/RULES.md`.
- **Private chat:** tap a player's name (in the game or the lobby) to message them; they get a pop-up and a dot.
- **Waiting list:** someone who arrives mid-game joins the waiting list, can chat with the players, and is seated when the host ends the game.
- **Themes:** the admin picks the look for every phone: Classic, Retro Pixel, Sleek, Tabletop.
- **Extras:** dice animation and rattle, turn chime, end-of-game recap (dice chart, highlights), pieces pop-up, color-blind-friendly player colors.
- **Built to survive real life:** the server checks every move; hidden cards never leave the server; the game is saved after every move and resumes after a crash; phones reconnect on their own after the screen locks; admin page with undo, skip turn, resolve prompt, kick, and load save.

## Ways to run it

| Where | Guide | In short |
|---|---|---|
| **Pixel 2 hotspot, no internet** (the plane) | `docs/GAME_DAY.md` | Hotspot on, tap **Start Catan**; phones open **http://catan.local:3000** |
| **PC at home** (Windows) | `docs/ONLINE_PLAYTEST.md` ("Windows PC") | `npm ci`, `set ADMIN_PIN=...`, `npm start`; phones on the Wi-Fi open the link on the admin page |
| **Online, everyone at home** | `docs/ONLINE_PLAYTEST.md` | Cloudflare quick tunnel + `PUBLIC_URL`; text the link |
| **One phone** | open `/?pass` | Pass and play, no network needed after the page loads |

Admin page: `http://localhost:3000/admin` on the host (on the Pixel: `http://127.0.0.1:3000/admin`), with the PIN.

## Commands

```
npm ci            # install (one runtime dependency: ws)
npm test          # all tests (578); the Pixel-script tests are skipped on Windows
npm start         # server on 0.0.0.0, PORT 3000; prints join links and the admin PIN
npm run simulate  # thousands of seeded computer games; prints any that get stuck
```

Environment: `PORT`, `ADMIN_PIN` (random if unset), `SAVE_DIR` (default `saves/`), `PUBLIC_URL` (tunnel link to show), `MDNS_NAME` (default `catan`, so phones can use catan.local; `off` to skip), `BOT_DELAY_MS` (computer-player pace, default 900).

## Where things are

| Folder | What's in it |
|---|---|
| `shared/` | The rules engine (pure, runs on the server and in the browser), maps, computer-player decisions, per-player views, themes and games lists |
| `server/` | HTTP + WebSocket server, sessions and saves, admin operations, catan.local responder, chat relay |
| `property-game/` | Leadville-opoly: its rules, config, screen, tests, and a stand-alone test page |
| `client/` | The phone page, the admin page, board drawing, themes |
| `termux/` | Start/Stop Catan scripts for the Pixel's home screen |
| `tests/` | Unit, integration, and simulator tests |
| `phase0/` | The hotspot test kit used to pick the Pixel as host |
| `docs/` | SPEC, RULES, DECISIONS, ROADMAP, TIMELINE, WHATS_NEW, ARCHITECTURE, GAME_DAY, ONLINE_PLAYTEST |

How it fits together, with diagrams: `docs/ARCHITECTURE.md`. What changed in each build: `docs/WHATS_NEW.md`.

## Claude skills (`.claude/skills/`)

Lessons from this project, packaged so Claude Code uses them automatically in this repo (copy a folder to `~/.claude/skills/` on a computer to use it in other projects too):

| Skill | Use it for |
|---|---|
| `estimating-work` | Estimates split into Claude's build time, your hands-on time, and waiting, from measured numbers (log in `CALIBRATION.md`) |
| `release-build` | Promoting `claude/enhancements` to `main` or a frozen stable branch, with every doc and the What's New entry updated |
| `android-node-host` | Running a Node app on an Android phone with Termux: setup, home-screen buttons, `name.local`, updates, reading error photos |
| `device-setup-instructions` | Writing step-by-step guides for phones and PCs that survive small keyboards and platform quirks |
| `lan-party-game-kit` | The architecture for any phones-on-Wi-Fi multiplayer game: pure engine, authoritative server, hidden views, reconnects, tests |
| `fairness-and-stuck-check` | Answering "is it rigged or luck?" and "is it stuck?" with statistics and simulated games |

## Status (2026-12-15)

All phases are done: offline host test on the Pixel (Go), rules engine, networking and admin, phone UI, trading, online playtest (no bugs), family rules, and offline hardening (catan.local, home-screen buttons, a 3-hour battery test). The Pixel runs `main`. Next ideas are in `docs/ROADMAP.md` ("Later").

## Branches

| Branch | Purpose |
|---|---|
| `main` | **What to use.** GitHub's default branch and what the Pixel runs (version 2026-12-15.2): everything below plus test maps, themes, and chat. |
| `claude/enhancements` | Where new work lands first; promoted to `main` after testing. Same as `main` today. |
| `claude/stable-2026-12-10` | The frozen flight build (version 2026-12-01.1), kept as a fallback. Tag `stable-2026-12-10`. |
| `claude/stable-2026-12-02`, `-12-01`, `-11-30b`, `-11-30`, `-11-29` | Older frozen stable builds, kept so you can always go back. |
| `claude/feat-…` | One branch per feature as it was built (pass-play, maps, boats, island-maps, maps-2, gameday, bots, recap, dice-anim, family-defaults, playtest-2, themes, chat). All merged into `main`. |
| `claude/peaceful-faraday-v0q1pg` | The branch used up to the first stable build. Left as it is. |

To download a branch: GitHub branch menu → pick it → **Code** → **Download ZIP**.

Tags are made on GitHub (Claude's environment can push branches but not tags): **Releases** → **Draft a new release** → **Choose a tag**: type a name such as `stable-2026-12-10` ("Create new tag on publish") → **Target**: the matching branch → paste that build's section of `docs/WHATS_NEW.md` → **Publish release**.
