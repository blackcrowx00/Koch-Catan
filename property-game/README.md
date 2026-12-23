# Leadville-opoly

Run: `node dev/server.js`, then open http://localhost:8080 (pass-the-phone page, 2 players). Test: `node --test`.

## Done (steps 1 to 3)
Moving, Start pay, doubles, buying, auctions, jail, speeding, the Dump, fees, optional round limit, rent, both card decks, lose a turn, building, trading, mortgages, bankruptcy, vote to end.

## Computer players
`decide(view, playerId)` picks a move, or returns `null` when there is nothing to do. They buy, bid, build, mortgage, and offer double price for a place that completes a set. Call it for the player whose turn it is, and for any computer player who has been sent a trade. After a computer player sends an offer, it waits up to `offerWaitMs` for the answer, then takes it back. That needs `memo` (an object it keeps notes in) and `now` (milliseconds): `decide(view, playerId, memo, now)`.

## In the family app
The server uses it through `server/games.js`, and `client/leadville.js` shows its screen. Pass the set of connected player ids as `gameView(state, viewerId, connected)`. Without it everyone shows as connected.

## Not done
The screen has not been tried on a real iPhone in Safari.
