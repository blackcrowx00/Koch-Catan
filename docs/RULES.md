# RULES

Rules for v1. Items marked **(assumed)** are defaults still to confirm: build each one behind a config flag and put "(assumed)" in its test name. Every count, cost, and limit lives in the rules config.

## Pieces, costs, and bank
| Piece | Per player | Cost | VP |
|---|---|---|---|
| Road | 30 | 1 brick + 1 wood | 0 |
| Settlement | 10 | 1 brick + 1 wood + 1 sheep + 1 wheat | 1 |
| City | 8 | 3 ore + 2 wheat | 2 |
| City wall (family module) | 3 | 2 brick | 0 |
| Boat | 20 | 1 sheep + 1 wood | 0 |

- **Pieces per player are double standard Catan** (standard: 15 roads, 5 settlements, 4 cities, 15 boats). Costs are standard.
- Upgrading a settlement to a city returns the settlement to the player's supply.
- Longest Road is worth 2 VP.
- **The bank has unlimited resource cards.** There is no bank-shortage rule.
- **No development cards.** So no knights, Largest Army, or card play.

## Lobby
- The host phone (Pixel 2) is the admin. It does not play.
- Before the game starts, the admin sets: VP target (**default 8**), family-rule toggles, board, and seat order (clockwise around the table). Then the admin starts the game.
- During the game, the admin can also skip a player's turn or kick a player (full list in SPEC.md).
  - Skip turn: any pending discard, robber, steal, or pot-roll prompt is resolved with a random legal choice first, then the turn ends.
  - Kick: the player leaves the turn order and their token stops working. Their buildings and roads stay on the board, and their cards are removed from the game.
- 3-4 players.

## Turn order
- Each player rolls both dice. Highest total goes first. Ties re-roll among the tied players (assumed).
- Play then goes clockwise in seat order.

## Setup (standard Catan)
- **Round 1**, in turn order: each player places 1 settlement on an empty vertex, then 1 road on an edge touching that settlement.
- **Round 2**, in reverse order (last player first): each player places 1 more settlement, then 1 road touching it.
- So each player starts with 2 settlements and 2 roads.
- The distance rule applies. Setup settlements don't need to connect to a road.
- After placing the second settlement, the player takes 1 resource for each producing hex next to it. Desert and sea give nothing.
- The first player then takes the first normal turn.
- On boards with boats enabled: either setup road may be a boat instead, if the settlement is on the coast and the edge is a legal boat edge.
- Island boards: setup settlements may go on any island.

## Turn structure
1. **Roll** both dice. Store each die, not only the sum.
2. **Production:** for every hex with the rolled number, each adjacent settlement gets 1 card and each city 2. The robber's hex produces nothing. The 2/12 hex produces on a roll of 2 or 12 (family rule; see "Board rules").
3. **On a 7:** see "Rolling a 7". No production. With the pot rule on, the turn ends right after the pot roll, so there's no trading or building on a 7 turn.
4. **Trade and build** in any order. Both happen only after rolling.
5. **End turn.** All open trade offers clear.

## Building
- **Distance rule:** a settlement can't be on a vertex next to any other settlement or city (anyone's).
- After setup, a new settlement must touch one of your own roads (or boats).
- A road must connect to your own road, settlement, or city. It can't connect through a vertex that holds an opponent's settlement or city.
- One piece per edge.
- A city replaces one of your own settlements.

## Trading
- Only the active player trades, and only after rolling.
- **Player trades:**
  - The active player can have several offers open at once.
  - Any other player can accept, decline, or counter. A counter goes only to the active player.
  - The active player can't counter a counter; they decline it or make a new offer.
  - An offer goes to everyone by default. The active player may instead aim it at one player; only that player can take it.
  - Each side must give at least 1 card (no gifts).
  - You can't trade a resource for the same resource.
  - Non-active players can't trade with each other.
  - An offer closes once everyone it was sent to has declined.
  - All open offers clear at the end of the turn.
- **Bank and ports:** active player only, after rolling.
  - Bank: 4:1.
  - 3:1 port: any resource.
  - 2:1 port: that resource only.
  - You use a port if you have a settlement or city on one of its two vertices.

## Rolling a 7
Order: discards, then robber, then steal, then the pot roll (if the pot rule is on).

1. **Discards.**
   - The hand limit is **9** (our base game; standard Catan is 7). Each city wall adds 2.
   - Each player is checked against their own limit at the moment of the 7.
   - Anyone holding more cards than their limit discards floor(hand / 2) and chooses which cards. Discards go to the bank.
   - All discards finish before the robber moves.
2. **Robber** (standard robber: its hex produces nothing while it's there). Legal targets:
   - It must move to a different hex.
   - Land hexes only.
   - The hex must have at least one opponent's settlement or city touching it. The roller can't pick a hex where only they have buildings, or a hex with no buildings.
   - The desert follows the same rule: it's legal only if an opponent has a settlement or city touching it. It produces nothing, so blocking it has no effect, but the steal still happens.
   - If no hex is legal, any other land hex is allowed (never hang).
3. **Steal (blind).**
   - The roller chooses the victim from opponents who have a building on the robber's hex and at least 1 card.
   - The roller takes 1 random card from the victim without seeing the hand.
   - If no one qualifies, there's no steal and no pot roll. With the pot rule on, the turn still ends after the robber moves.

## Family rule: pot (plug-in module)
- After a steal, the thief rolls both dice once (the "pot roll").
  - Even sum: the thief keeps the stolen card.
  - Odd sum: the card goes into the pot.
  - The victim loses the card either way.
- The pot roll does nothing else: no production, no 7, no pot payout.
- **After the pot roll, the thief's turn ends immediately.** No trading or building; the dice pass to the next player.
- The pot is shown to everyone as a card count only, not card types.
- **Payout:** when a player's regular turn roll is snake eyes (both dice show 1), that player takes the whole pot. Hexes numbered 2 still produce. If the pot is empty, nothing happens.
- Pot cards count toward the hand limit like any other cards.

## Family rule: city walls (plug-in module)
- Cost: 2 brick. Maximum 3 per player.
- A wall goes only under one of your own cities, one wall per city.
- Each wall raises your hand limit by 2.
- Walls are permanent (there are no barbarians) and worth 0 VP.

## Longest Road
- A route's length is the longest path along your connected roads (and boats; see "Boats"). No edge is counted twice; vertices may repeat, so loops count.
- An opponent's settlement or city on a vertex breaks the route at that vertex.
- The first player to reach 5 takes the award (2 VP).
- Another player takes it only with a strictly longer route. A tie keeps the current holder.
- Recompute after every road, settlement, or boat build or boat move, by anyone. If the holder's route is broken:
  - If the holder is still tied for longest (5+), they keep it.
  - Otherwise, if exactly one player is longest with 5+, that player takes it.
  - Otherwise (a tie for longest without the holder, or no one has 5), no one holds it.

## Victory
- VP target is set in the lobby (default 8).
- You can only win on your own turn. Check after every action by the active player. The game ends as soon as they reach the target.
- VP is computed from the board and awards each time, never stored.

## Board rules
- Fixed base board first (below), then random boards, then island boards (Later).
- Map catalog: the admin picks a map per game. Besides the fixed base board ("Classic") and random boards there are fixed alternatives, **Lake** (water in the middle, no desert; the robber starts off the board until the first 7) and **Highlands** (ore and wheat in the middle). Every fixed map follows the same board rules below, and ports always face the sea or the board's edge. Map data lives in `shared/boards/`.
- Island maps (boats on): **Islands** (fixed), **Random Islands** (a new archipelago every game: a main island with the desert and 2-3 small islands that never touch, from the classic 19 land hexes and tokens, 9 ports with at least one on each small island), and **Two Coasts** (the family table layout from 2026-11-30: two big coasts, a sea channel, and a small middle island; 64 land hexes, tiles shuffled every game). Two Coasts scales the classic mix up (13 wood/sheep/wheat, 11 brick/ore, 3 deserts; three shared 2/12 hexes; 11 ports). All of them follow the number rules: no matching numbers and no 6/8 on neighbouring hexes.
- Test maps (marked "Test map" in every menu until played and promoted; from photos of family games, 2026-12-10; layout fixed, terrain, numbers, and ports shuffled every game, with the classic terrain mix and number tokens scaled to the map's size): **Triangle Lake** (an upside-down triangle of land 2 hexes thick around a lake with a 6-hex island whose 3 corners are desert; boats; 62 land hexes), **Big Island** (one 61-hex land hexagon, desert in the middle plus one more; no boats), **Seafarer Isles** and **Grand Archipelago** (framed seas with a big island and several small ones; boats; 53 and 59 land hexes). Shuffled deserts go only on islands of 8+ hexes and never touch each other. Same number rules as every map.
- Random boards:
  - 2 and 12 share one hex (family rule): it produces on a roll of either. So a board has one 2/12 token.
  - Adjacent hexes may not share the same number.
  - No two red numbers (6 or 8) adjacent.
  - Retry; if it keeps failing, relax a rule and flag it (never hang).
- Edge types:
  - land: land hexes on both sides
  - coast: land on one side, sea or the board's outer edge on the other
  - sea: sea on both sides
- Roads go on land and coast edges. Boats go on sea and coast edges, and only on boards with boats enabled.
- Water hexes are added only to form islands. Start with one hand-designed island layout; random island layouts come later.

### Fixed base board
Axial coordinates (q, r), pointy-top hexes. Side directions: E (+1, 0), NE (+1, -1), NW (0, -1), W (-1, 0), SW (-1, +1), SE (0, +1). The robber starts on the desert.

Rows from top (r = -2) to bottom (r = +2); each cell is terrain / number (q, r):

| Row | Hexes, left to right |
|---|---|
| r = -2 | sheep/11 (0,-2) · ore/9 (1,-2) · wood/4 (2,-2) |
| r = -1 | brick/9 (-1,-1) · wood/3 (0,-1) · sheep/10 (1,-1) · wheat/5 (2,-1) |
| r = 0 | wheat/11 (-2,0) · ore/6 (-1,0) · desert (0,0) · brick/4 (1,0) · wood/8 (2,0) |
| r = +1 | sheep/10 (-2,1) · wheat/5 (-1,1) · sheep/8 (0,1) · wheat/3 (1,1) |
| r = +2 | brick/6 (-2,2) · ore/2·12 (-1,2) · wood/9 (0,2) |

Ports (each sits on the outer side of a hex; its two vertices get the port):

| Port | Hex (q, r) | Side |
|---|---|---|
| 3:1 | (-2, 0) | NW |
| wheat 2:1 | (0, -2) | W |
| 3:1 | (1, -2) | NE |
| ore 2:1 | (2, -2) | E |
| sheep 2:1 | (2, 0) | NE |
| 3:1 | (1, 1) | SE |
| brick 2:1 | (0, 2) | SW |
| wood 2:1 | (-2, 2) | SE |
| 3:1 | (-2, 1) | W |

Counts: 4 wood, 4 sheep, 4 wheat, 3 brick, 3 ore, 1 desert. Numbers: one 2/12 hex (2 and 12 share it); 9 three times; 3-6, 8, 10, 11 twice each. (Changed 2026-11-29: the 2 moved onto the 12's sheep hex, and the brick hex that had the 2 got a 9, chosen to keep the board rules and balance resources. Changed 2026-11-30 after testing: the 2/12 token swapped with the bottom ore hex's 11, so the 2/12 is no longer on the top sheep hex; every resource keeps the same pips.) Ports: four 3:1 and one 2:1 per resource. Checked by script: no adjacent equal numbers, no adjacent 6/8, no two same terrains adjacent, 6s and 8s on four different resources, no two ports share a vertex. A Phase 2 test must confirm the same.

## Boats (Seafarers component, Later build)
- Cost: 1 sheep + 1 wood. 20 per player (decided 2026-11-30 after testing; was 15). Island boards only.
- **Placement:**
  - A boat goes on a sea or coast edge.
  - It must connect to your coastal settlement or city, or extend one of your boats.
  - A boat never connects directly to a road. Roads and boats join only at a vertex with your own settlement or city.
  - A boat chain can't pass through a vertex that holds an opponent's settlement or city.
  - A coast edge holds a road or a boat, not both.
- You may build a settlement on a vertex your boat reaches (distance rule applies). That's how you reach new islands.
- **Moving:**
  - Once per turn, after rolling (assumed).
  - Not a boat built this turn.
  - Only a boat at the open end of a chain: one of its two ends touches neither your settlement/city nor another of your boats.
  - A chain closed at both ends by your settlements/cities can't move.
  - **Family rule:** the boat stays attached where it was. Its fixed end is the corner that touches your settlement, city, or another of your boats; the boat swings to another edge at that corner. (Config `boatMoveStaysAttached`; off = Seafarers, any legal boat spot.)
  - The new spot must be a legal boat spot, judged after removing the boat from its old spot.
  - Recompute Longest Road after every move.
- **Longest Road:** a route may switch between roads and boats only at a vertex with your own settlement or city.
- No pirate, gold hexes, fog, or island bonus VP in v1.

## Deferred (separate later builds)
- Boats and island boards (rules above): built 2026-11-30, in the stable build.
- Local single-phone (pass-and-play) mode: built 2026-11-30, in the stable build.
- Event die (black-die robber move) and the third die for commodity development.
- Metropolis piece (3 VP).
- Market, abbey, town hall, and commodity cards (rock/coin, wood/paper, sheep/cloth).
- 5-6 player extension and extended boards.
- Settlement majority role (dropped; ignore).

## Open items
1. Turn-order roll ties: re-roll among the tied players. (assumed)
2. Boat moves happen after rolling. (assumed)
3. Which Seafarers and Cities & Knights components come next after v1.
