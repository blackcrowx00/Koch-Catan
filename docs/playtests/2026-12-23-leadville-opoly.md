# Playtest: Leadville-opoly, 2026-12-23

Tested by Hawk on branch `agent/corvin/leadville-opoly` (commit 2f5aa85). I checked the rules with small scripts and played on simulated iPhone SE and iPhone 13 screens through the real server.

**In short:** the game is playable start to finish. All 71 checks of normal play matched `RULES.md`. The trouble is in what happens when someone can't pay, and in how little the screen explains. No blockers.

## Bugs: should fix

1. **Rent is handed over before it is really paid.** The owner's cash goes up by the full rent at once, even if the other player can't pay.
   - *Owner spends it:* A has $100 and owes B $1,400. B (now showing $2,900) trades $2,700 to C, then A goes bankrupt. B drops to -$1,100 and goes bankrupt too. B's places then still belong to B, who is out.
   - *Host removes the player who owes:* B keeps all $1,400, though A had $100.
   - *Players vote to end while someone owes:* the unpaid rent counts in B's total.
   - Expected: B only ever gets what A can pay.
2. **The owner can lose money when someone goes bankrupt.** A has $20, fails the third try for doubles (pays $50), lands on B's Koda Lake (rent $13), and goes bankrupt. B ends with $1,470 instead of at least $1,500.
3. **Buildings vanish at bankruptcy.** With 8 levels on Manhattan Bar and Tabor Opera House, tapping "Declare bankruptcy" gives the owner $100. Selling the buildings first gives $480; the host's Resolve button gives $670 with the places mortgaged. Rule 28 says selling and mortgaging come first, so the result should not depend on the button.
4. **End votes aren't counted again after a bankruptcy.** A and B vote to end, then C goes bankrupt. Everyone still playing has agreed, but the game goes on until someone takes a vote back and votes again.
5. **A trade doesn't say a place is mortgaged.** The offer reads "Koda Lake for $100", and the trade form doesn't say either.
6. **Being in debt isn't explained.** The player sees "$-100" and no Roll or End turn button. Nothing says to open "Build / mortgage" to raise money.
7. **"Resolve: end of turn" on the host page can sell a player's things.** If that player is in debt, it sells and mortgages for them, or makes them bankrupt. The question the host sees doesn't mention it.
8. **Playing alone with computers, one tap on "Vote to end game" ends the game.** It doesn't ask first.

## Bugs: nice to have

9. The Dump gets money nobody paid: with $10, a $500 card adds $500.
10. A tie on points goes to whoever sits first, and the screen doesn't say it was a tie. `RULES.md` doesn't cover ties.
11. Two "Lose a turn" cards in one turn (after doubles) skip only one turn. The rule isn't clear about this.
12. An offer that isn't allowed (too much cash, for example) says only "That trade is not allowed now", and the form is emptied.
13. When zoomed in, the board jumps back to the current space every time anyone moves.
14. The host's Skip message says choices are "made at random". They aren't: during an auction, Skip cancels the auction and the bids.

## Opinions

- **Biggest one: say what just happened.** There is no message when someone wins an auction, collects the Dump, goes to jail, goes bankrupt, or is skipped, or when a trade is accepted, refused, or wiped by the next roll.
- The last card stays up into the next player's turn without a name, so "Lose a turn" looks like it is yours.
- A bankrupt player isn't told they are out. If only computers are left, they play on until round 25 unless the host ends it.
- Nothing on the phone shows a place's rent, its set, or a list of what you own.
- Bids go up only by $10 or $50, so you can't bid your last few dollars.
- "2 voted to end" doesn't say how many are needed.

## Worked well

Reloading mid-turn and mid-trade, half-filled trade forms when someone else moves, auctions with a phone offline, trading with a computer, the waiting list, undo, loading a save, removing a player, and Play again. No page errors, and every button checked was at least 44px tall.

## Not tested

Real iPhones or Safari, the Pixel as host, four people on four phones, sound, screen readers, and whether 25 rounds takes about 60 minutes. Some browser situations (debt, last round) were set up by editing the running game rather than played from the start.

## After the playtest (same day)

Fixed: findings 1 to 9, 12, 13 and the wording in 14. The debt and bankruptcy ones have tests in `property-game/tests/rules.test.js`. Also added: a "What happened" list and pop-ups for the big moments, "You're out of the game", whose card it is, "1 of 3 voted", and bidding your last few dollars.

Decided by the owner: a die roll settles a tie (10), and two "Lose a turn" cards in one turn skip one turn (11).

Still open: skipping or removing the player whose turn it is calls off an auction (the host page now says so when skipping). (Rents, sets and what you own are now in the property cards and "Who owns what".)
