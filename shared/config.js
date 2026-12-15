// Base rules config. Every count, cost, and limit lives here (CLAUDE.md hard rule 5).
// Values come from docs/RULES.md. Do not change defaults without asking.
// Pure module: runs unchanged in Node and Safari (no node: or package imports).

export const baseConfig = {
  minPlayers: 3,
  maxPlayers: 4,
  // People who join while a game runs wait for the next one (they can chat meanwhile).
  maxWaiting: 4,
  maxNameLength: 16,
  // Player colors, picked in the lobby. Chosen to stay distinct with red-green color
  // blindness (Okabe-Ito based); pieces also show the player's initial.
  colors: ['blue', 'orange', 'white', 'black', 'pink', 'sky'],

  vpTarget: 8,
  vp: { settlement: 1, city: 2, longestRoad: 2 },
  longestRoadMin: 5,

  // Double standard Catan (RULES.md "Pieces, costs, and bank").
  pieces: { road: 30, settlement: 10, city: 8, boat: 20 },
  costs: {
    road: { brick: 1, wood: 1 },
    settlement: { brick: 1, wood: 1, sheep: 1, wheat: 1 },
    city: { ore: 3, wheat: 2 },
    boat: { sheep: 1, wood: 1 },
  },
  production: { settlement: 1, city: 2 },

  handLimit: 9,          // over this, discard floor(hand / 2) on a 7
  bankRatio: 4,
  genericPortRatio: 3,
  specificPortRatio: 2,

  // (assumed) RULES.md open item 1: players tied for the highest turn-order roll re-roll.
  // false: the tied player earliest in seat order goes first.
  orderRollTiesReroll: true,

  // Boats (RULES.md "Boats"): only on maps that turn them on (the map sets this).
  boats: false,
  // (assumed) RULES.md open item 2: boats move only after rolling. false: also before.
  boatMoveAfterRoll: true,
  // Family rule (2026-11-30): a moved boat stays attached at its fixed end (the corner with
  // your settlement, city, or other boat) and swings to another edge there.
  // false: it may move to any legal boat spot (Seafarers).
  boatMoveStaysAttached: true,

  maxOpenOffers: 10,
  logLimit: 100,

  // Rule modules (plug-ins) to enable, by name. See shared/modules/.
  modules: [],

  // What a new lobby starts with (the admin can change it before each game; the
  // choice is saved and kept for the next game). Family rules on, random board.
  lobbyDefaults: { modules: ['pot', 'walls'], board: 'random' },
};
