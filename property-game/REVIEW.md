# Review of steps 1 to 3 (2026-12-23)

The code in this folder is exactly as received. It is not connected to the lobby. All 24 of its tests pass, but they miss the bugs below, which turned up in random games and a phone-size browser check.

## Must fix before it can be played
1. **Owning a water breaks the money sums.** Waters have no `cost` in `config.js`, so `raisable()` and `worth()` in `engine/index.js` become `NaN`.
   - A player in debt who owns a water and has nothing left to sell or mortgage can't declare bankruptcy, so their turn is stuck until the host steps in (example: 2 placeholder computer players, seed 348).
   - The wrong player can win on points: a player with $5,000 lost to one with $1,500 in a two-player check.
   - Fix: give waters `cost: 0`. Add a test for each case.
2. **Half dollars.** Selling a building that cost $35 pays $17.50. Round down in all three places: `raisable()`, `manage()` and the button label.
3. **Buildings and mortgages never show on the board.** In `ui/index.js` the space label checks `sp.price` first, so it always shows the price. Check mortgaged and levels before the price.
4. **The trade form empties itself.** Every update redraws the whole screen, so another player's move wipes a half-filled offer. Keep what was typed when redrawing.

With 1 and 2 patched in a scratch copy, 2,000 computer-only games, 541 random games and 1,458 random games with host kicks and skips all finished with no problems found.

## Still to do
- Real computer players: `decide` never bids, builds or trades.
- `gameView` ignores `connected`, so nobody can see who has dropped off. Add `connected` to each player.
- `propose` stores the offer exactly as sent. Copy only `places`, `cash` and `cards`.
- A test that plays 1,000 seeded computer-only games and prints any seed that gets stuck.
- Try it on a real iPhone in Safari.
