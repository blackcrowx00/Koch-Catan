# What's new

Each stable build is a frozen branch (and a tag made on GitHub). To go back to an older one, download that branch or tag: GitHub branch menu → pick it → Code → Download ZIP.

## stable-2026-11-30b (version 2026-11-30.5)

Branch `claude/stable-2026-11-30b`. The same game as stable-2026-11-30; only the docs changed, so phones don't need to reload.

- Roadmap and timeline show where the project is: Phases 0, 6, and 8 left, with links to their checklists.
- The online playtest guide and the Phase 0 kit's README point at this build's download and folder name.
- Pass and play is listed as the backup if the hotspot fails.

## stable-2026-11-30 (version 2026-11-30.5)

Branch `claude/stable-2026-11-30`. Everything from the enhancements test, except Themes.

**New**
- **Family rules and the Random map are on by default** for a new lobby (the admin can still change them).
- **Dice roll animation:** the dice tumble and flash red and orange, with a rattle sound (same bell switch as the chime).
- **End-of-game recap:** dice chart, highlights, and a table per player on the win screen.
- **Computer players:** add them on the admin page in the lobby.
- **Map catalog:** Classic, Random, Lake, Highlands, Islands, Random Islands, Two Coasts. The lobby shows the chosen map in bold with its emoji.
- **Boats** on the island maps (Islands, Random Islands, Two Coasts): 20 per player, 1 sheep + 1 wood.
- **Pass and play:** one phone for everyone. Tap "Play on one phone" under the lobby, or open the page with `?pass`.
- **Pieces left** is now a Pieces button beside your cards that opens a pop-up.

**Rule changes**
- Classic map: the 2/12 moved from the top sheep hex to the bottom ore hex (the sheep hex got the 11).
- Moving a boat: it stays attached at its fixed end and swings to another edge there (family rule).

**Fixes**
- Pass and play: End game and Undo now ask on the page (iPhone Safari could block the browser's confirm box).

## stable-2026-11-29 (version 2026-11-29.6)

Branch `claude/stable-2026-11-29`, tag `stable-2026-11-29`. The first stable build: Phases 1-5 and 7 (the base game on phones, trading, admin page, save and undo, pot rule and city walls).
