# What's new

Each stable build is a frozen branch (and a tag made on GitHub). To go back to an older one, download that branch or tag: GitHub branch menu → pick it → Code → Download ZIP.

## main, 2026-12-25 (version 2026-12-25.1): Leadville-opoly trades, buildings, and who goes first

- **Trade screen:** offers are filled in and answered on their own screen, with "You give" and "You get" side by side. "Look at the board first" puts an offer aside, and a button brings it back.
- **Everyone sees a finished trade:** a card on every phone shows who gave what. It's in "What happened" too.
- **Rolling to go first:** after picking pieces, everyone rolls two dice. The highest goes first, ties roll again, and then play goes around in seat order.
- **Buildings show on the board:** a tent, camper, cabin or lodge takes the place of the space's picture (ski run signs at Ski Cooper). Building, selling and mortgaging are in "What happened", and building and selling pop up on every phone.
- Saved games carry on. **Pages need a reload.**

## main, 2026-12-24 (version 2026-12-24.1): Leadville-opoly on wide screens

- **Computers and iPads on their side:** the board fills most of the screen, and the buttons, list, and players are on the right. The board is wider than it is tall there, so its writing is bigger. It switches by itself when you turn the iPad or resize the window.
- **Zoom in** uses the left side, so the buttons stay in view.
- Phones, and iPads held upright, keep the same layout.
- The owner's initial now sits in the color strip, so it no longer covers the name.
- No rules changed, and saved games carry on. **Pages need a reload.**

## main, 2026-12-23 (version 2026-12-23.3): Leadville-opoly after the first family game

- **"Leave it" works.** It did nothing before.
- **Pieces walk** one space at a time. Then the space flashes red and the screen says where you landed.
- **Rent pops up:** it says how much and to whom, and the money moves when you tap OK.
- **Money messages:** "You received $200 for passing Start", rent, cards, fees, trades, and the Dump. Passing Start is in "What happened" too.
- **No round limit:** the round is still shown. Vote to end when you've had enough.
- The owner's initial on each place is in their color. "Family" is gone from the middle of the board. No more white strip behind pieces on card spaces.
- **New colors and sets,** matching the family's paper board: 9 color sets instead of 8, each named for its color. You need every place of one color to build there.
- **Update Catan button** on the Pixel's home screen: one tap gets the newest version and keeps your PIN and saved game. To get it the first time, paste one line into Termux (`docs/GAME_DAY.md`, "Updating to a new build").
- A game saved before this version keeps its 25-round limit but uses the new sets, so it's best to start a new game.
- **Pages need a reload.**

## main, 2026-12-23 (version 2026-12-23.2): small Leadville-opoly fixes

- An open property card says when a trade offer is waiting, with a button that takes you to it.
- Taps aren't lost when the screen updates while your finger is down.
- **Pages need a reload.**

## main, 2026-12-23 (version 2026-12-23.1): Leadville-opoly

- **A second game:** tap **Leadville-opoly** in the main lobby. Buy places around Leadville, build on full sets, trade, and collect the Dump pile. 2-4 players, 25 rounds, computer players welcome. Rules: `property-game/RULES.md`.
- **Works like Catan:** same seats, chat, waiting list, saves, undo, and reconnects. The host page can answer for someone, skip a turn, or remove a player.
- **If you can't pay,** the screen says how much you still owe and to whom. The owner gets what you can pay now, and the rest as you raise it.
- **"What happened"** under the board lists the last few moves, and big moments pop up on every phone.
- **Property cards:** tap any place on the board to see its card: rents, building cost, mortgage value, and who owns the set.
- **Who owns what:** a button that shows everyone's places, sets, buildings, and rents, and what's still for sale. Tap one for its card.
- It replaces the "Kocher Monopoly" button. Catan's rules and screens haven't changed.
- **Pages need a reload.** To install on the Pixel: `docs/GAME_DAY.md` ("Updating to a new build").

## main, 2026-12-22 (version 2026-12-22.1): the main lobby

- **Main lobby:** everyone lands here first. There's a group chat, and a button for each game to say what you want to play (tap again to take it back).
- **The host picks:** the admin page shows the votes. Tapping **Kocher Catan** opens the usual Catan start page on every phone. **Back to the main lobby** returns everyone.
- **Kocher Monopoly** is listed as "Coming soon": people can vote for it, but it can't be opened yet.
- After a Catan game ends, everyone goes back to the Catan start page, as before.
- Fix: the map name on the Catan start page no longer has "null" after it.
- No game rules changed. **Pages need a reload.** To install on the Pixel: `docs/GAME_DAY.md` ("Updating to a new build").

## main, 2026-12-15 (version 2026-12-15.3): lobby chat and the waiting list

- **Chat in the lobby:** tap a name in the lobby's player list to message them before the game starts.
- **Join during a game:** someone who opens the game while one is running taps **Join the waiting list**. They can chat with the players; every player gets a pop-up ("🙋 Dad wants to play") and a **waiting** chip at the top to tap and chat. The admin page lists who's waiting; **End game and go back to the lobby** seats them for the next game.
- Fix: the page no longer stops updating for someone who isn't in the running game.

## main, 2026-12-15 (version 2026-12-15.2)

Branch `main` (GitHub's default; what the Pixel runs). Everything in the flight build, plus:

**New**
- **Private chat:** tap another player's name at the top to message them privately, with quick replies (👍, Trade?, Nice!, 😂, Hurry up 😄). They get a pop-up and a red count on your name until they open it. Not for computer players or pass and play; messages last until the server stops.
- **Themes:** a **Look (every phone)** card on the admin page switches every screen at once, even mid-game: Classic, Retro Pixel, Sleek, Tabletop. Phones remember the last look for pass and play.
- **Four test maps** from family-game photos, tagged "Test map" at the end of the map list: **Triangle Lake** (a land triangle around a lake with a desert-cornered island; boats), **Big Island** (a 61-hex all-land board), **Seafarer Isles** and **Grand Archipelago** (seas of islands; boats). Layouts fixed, tiles shuffled every game.

**Checked**
- **Dice are fair:** 20 million rolls and 21,000 in-game rolls match fair odds (7 about 1 time in 6). A fairness test now guards it.
- **"Built after a 7" on Big Island:** the engine ends the turn after a 7 on every map when the pot rule is on; that game most likely had the pot rule switched off.

**Fixes**
- `npm test` on Windows: the Pixel-script tests are skipped there (no bash).

**Pages need a reload** (version 2026-12-15.2). Steps to install on the Pixel: `docs/GAME_DAY.md` ("Updating to a new build"); on a Windows PC: `docs/ONLINE_PLAYTEST.md`.

## stable-2026-12-10 (version 2026-12-01.1): the flight build

Branch `claude/stable-2026-12-10`. Same game as stable-2026-12-02; phones don't need to reload. Frozen for the flight.

- **Fix:** Start Catan opens `http://127.0.0.1:3000/admin` instead of localhost, so Chrome can never show a stale saved copy of the admin page.
- Phase 6 (online playtest, no bugs) and the Phase 8 battery test (almost 3 hours on the Pixel, screen off, 50% battery left) recorded.

## stable-2026-12-02 (version 2026-12-01.1)

Branch `claude/stable-2026-12-02`. Same game as stable-2026-12-01; phones don't need to reload.

- **Fix:** Start Catan waits until the server answers before opening Chrome. On the Pixel 2 the server can take more than 3 seconds to start, and Chrome then showed an old saved copy of the admin page (marked "Offline") where no button worked.
- Online playtest steps for a Windows PC (`docs/ONLINE_PLAYTEST.md`); start the tunnel first, then the game with `PUBLIC_URL` and `MDNS_NAME=off`.
- Architecture diagrams: `docs/ARCHITECTURE.md`.

## stable-2026-12-01 (version 2026-12-01.1)

Branch `claude/stable-2026-12-01`. Game day on the Pixel, tested on the Pixel on 2026-12-01. Steps: `docs/GAME_DAY.md`.

**New**
- **Join at http://catan.local:3000** from any phone on the hotspot. It stays the same when the hotspot hands the Pixel a new IP address, so everyone keeps one Safari bookmark, and keeps their seat after a hotspot or server restart. The admin page shows it as the join link, with the IP address under it as a backup.
- **Start Catan and Stop Catan buttons** on the Pixel's home screen (Termux:Widget). Start keeps the phone awake, starts the game, and opens the admin page; Stop ends it (the game is saved). One-time setup: `bash termux/setup.sh`.
- Phase 0 result (Go) and the updated roadmap.

**Pages need a reload** (version 2026-12-01.1).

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
