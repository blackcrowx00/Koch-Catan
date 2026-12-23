# Review, second version (2026-12-23)

The code in this folder is exactly as received. It is not connected to the lobby yet. All 35 of its tests pass.

## Fixed since the first review
All four "must fix" items (water money sums, half dollars, board labels, trade form), plus real computer players, `connected`, clean trade offers and the 1,000-game test.

## Checked
No stuck games, refused computer moves or bad amounts in:
- 1,479 computer-only games (new seeds)
- 1,500 games mixing a random person with computer players, host kicks and skips
- 337 random games and 700 random games with kicks and skips

At iPhone size in Chromium: no page errors, no outside requests, and no buttons, fields or trade rows under 44px on the screens checked.

## Small things to fix
1. **The owner's color border cuts through the price, building and "Mortgaged" labels.** Leave room for the 5px border at the bottom of the space.
2. **Computer players can be tricked in trades** (`value()` and `goodTrade()`):
   - They pay full price for a mortgaged place. Example: $400 for a mortgaged Cabin.
   - They sell the last two places of a set together at list price, because the "completes a set" check looks at one place at a time.
3. **A computer player waits forever for an answer to its offer.** Use `memo` and `now` in `decide` to cancel after about 30 seconds.

## Worth knowing
Computer-only games nearly always (96 to 98%) end at the 25-round limit, with few bankruptcies. That follows rule 29.

## Still to do
- Connect it to the lobby, server and saves.
- Try it on a real iPhone in Safari.
