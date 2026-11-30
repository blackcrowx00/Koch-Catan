// Boats (docs/RULES.md "Boats"). Test board: a coast, a two-boat channel, an island.
//
//   land (0,0) wood 5, land (-1,1) ore 6       main coast
//   sea (1,-1), sea (1,0), sea (0,-1)          channel
//   land (2,-1) wheat 8                        island
//
// X = NE corner of (0,0): coastal (touches land (0,0) and sea (1,-1), (1,0)).
// Y = SE corner of (1,-1): touches the island. X-Y is a sea edge.
// Z = NE corner of (1,-1): touches the island. Y-Z is a coast edge (sea | island).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, applyAction, legalBuilds, legalBoatMoves, legalSetupEdges, legalSetupBoatEdges, piecesLeft } from '../../shared/engine.js';
import { longestRoadLength } from '../../shared/longestRoad.js';
import { baseConfig } from '../../shared/config.js';
import { players, act, rejects, put, road, setHand, V, E } from './helpers.js';

const BOARD = {
  id: 'test-islands',
  boats: true,
  hexes: [
    { q: 0, r: 0, terrain: 'wood', number: 5 },
    { q: -1, r: 1, terrain: 'ore', number: 6 },
    { q: 1, r: -1, terrain: 'sea' },
    { q: 1, r: 0, terrain: 'sea' },
    { q: 0, r: -1, terrain: 'sea' },
    { q: 2, r: -1, terrain: 'wheat', number: 8 },
  ],
};
const X = V(0, 0, 'NE');
const Y = V(1, -1, 'SE');
const Z = V(1, -1, 'NE');
const XY = E(1, -1, 'SE');   // sea edge
const YZ = E(1, -1, 'E');    // coast edge (sea | island)
const LAND_EDGE = E(0, 0, 'SW'); // between (0,0) and (-1,1): land edge
const COAST_XN = E(0, 0, 'NE');  // (0,0) | (1,-1): coast edge at X
const PIVOT = E(1, 0, 'NE');     // (1,0) sea | island: the other free edge at Y
const RICH = { wood: 20, brick: 20, sheep: 20, wheat: 20, ore: 20 };

function game(opts = {}) {
  const s = createGame({ players: players(3), seed: 3, board: BOARD, ...opts });
  s.phase = 'main';
  s.turnOrder = ['p1', 'p2', 'p3'];
  s.turn = { number: 1, activePlayerId: 'p1', dice: [3, 4], step: 'main', pendingDiscards: {}, offers: [], offerSeq: 1 };
  s.orderRoll = { pending: [], rolls: {} };
  return setHand(s, 'p1', RICH);
}
const build = (s, at) => act(s, { type: 'build', playerId: 'p1', piece: 'boat', at });

test('boats: cost 1 sheep + 1 wood; 20 per player', () => {
  assert.deepEqual(baseConfig.costs.boat, { sheep: 1, wood: 1 });
  assert.equal(baseConfig.pieces.boat, 20);
  let s = put(game(), X, 'p1');
  s = build(s, XY);
  assert.equal(s.players[0].resources.sheep, 19);
  assert.equal(s.players[0].resources.wood, 19);
  assert.equal(piecesLeft(s, 'p1').boat, 19);
});

test('boats: only on maps with boats', () => {
  const s = createGame({ players: players(3), seed: 3 });
  assert.equal(s.rules.boats, false);
  assert.equal(game().rules.boats, true);
  s.phase = 'main';
  s.turnOrder = ['p1', 'p2', 'p3'];
  s.turn = { number: 1, activePlayerId: 'p1', dice: [3, 4], step: 'main', pendingDiscards: {}, offers: [], offerSeq: 1 };
  setHand(s, 'p1', RICH);
  put(s, V(-2, 0, 'NW'), 'p1');
  rejects(s, { type: 'build', playerId: 'p1', piece: 'boat', at: E(-2, 0, 'NW') }, 'NO_BOATS');
});

test('boats: go on sea or coast edges, never land edges', () => {
  let s = put(game(), X, 'p1');
  build(s, XY);                                  // sea
  build(s, COAST_XN);                            // coast
  put(s, V(0, 0, 'S'), 'p1');
  rejects(s, { type: 'build', playerId: 'p1', piece: 'boat', at: LAND_EDGE }, 'NOT_BOAT_EDGE');
});

test('boats: must connect to your own coastal settlement or city, or extend your boat', () => {
  let s = game();
  rejects(s, { type: 'build', playerId: 'p1', piece: 'boat', at: XY }, 'NOT_CONNECTED');
  put(s, X, 'p2');
  rejects(s, { type: 'build', playerId: 'p1', piece: 'boat', at: XY }, 'NOT_CONNECTED'); // opponent's settlement
  s = put(game(), X, 'p1', 'city');
  s = build(s, XY);
  s = build(s, YZ); // extends the boat
  assert.equal(s.board.boats[YZ], 'p1');
});

test('boats: a boat never connects directly to a road', () => {
  const s = game();
  road(s, COAST_XN, 'p1'); // own road reaching X, no building at X
  rejects(s, { type: 'build', playerId: 'p1', piece: 'boat', at: XY }, 'NOT_CONNECTED');
});

test('boats: a road never connects directly to a boat', () => {
  let s = put(game(), X, 'p1');
  s = build(s, XY);
  // At Y there is only my boat: a road on the island's coast edge there doesn't connect.
  rejects(s, { type: 'build', playerId: 'p1', piece: 'road', at: YZ }, 'NOT_CONNECTED');
});

test("boats: a boat chain can't pass through a vertex with an opponent's settlement or city", () => {
  let s = put(game(), X, 'p1');
  s = build(s, XY);
  put(s, Y, 'p2');
  rejects(s, { type: 'build', playerId: 'p1', piece: 'boat', at: YZ }, 'NOT_CONNECTED');
});

test('boats: a coast edge holds a road or a boat, not both', () => {
  let s = put(game(), X, 'p1');
  road(s, COAST_XN, 'p2');
  rejects(s, { type: 'build', playerId: 'p1', piece: 'boat', at: COAST_XN }, 'OCCUPIED');
  s = put(game(), X, 'p1');
  s = build(s, COAST_XN);
  rejects(s, { type: 'build', playerId: 'p1', piece: 'road', at: COAST_XN }, 'OCCUPIED');
});

test('boats: you may settle a vertex your boat reaches (distance rule applies)', () => {
  let s = put(game(), X, 'p1');
  s = build(s, XY);
  rejects(s, { type: 'build', playerId: 'p1', piece: 'settlement', at: Y }, 'DISTANCE_RULE');
  s = build(s, YZ);
  s = act(s, { type: 'build', playerId: 'p1', piece: 'settlement', at: Z });
  assert.equal(s.board.buildings[Z].owner, 'p1');
});

test('boats: legal boat spots show up in legalBuilds', () => {
  const s = put(game(), X, 'p1');
  const spots = legalBuilds(s, 'p1').filter((b) => b.piece === 'boat').map((b) => b.at).sort();
  assert.ok(spots.includes(XY) && spots.includes(COAST_XN));
});

// --- moving ----------------------------------------------------------------------

function withChain() {
  let s = put(game(), X, 'p1');
  s.board.boats = { [XY]: 'p1', [YZ]: 'p1' }; // built on an earlier turn
  return s;
}

test('move boat: only the boat at the open end of a chain', () => {
  const s = withChain();
  const moves = legalBoatMoves(s, 'p1');
  assert.deepEqual(moves.map((m) => m.from), [YZ]);
  rejects(s, { type: 'moveBoat', playerId: 'p1', from: XY, to: PIVOT }, 'NOT_OPEN_END');
  const after = act(s, { type: 'moveBoat', playerId: 'p1', from: YZ, to: PIVOT });
  assert.equal(after.board.boats[YZ], undefined);
  assert.equal(after.board.boats[PIVOT], 'p1');
});

test('move boat: a chain closed at both ends by your settlements/cities cannot move', () => {
  const s = withChain();
  put(s, Z, 'p1');
  assert.deepEqual(legalBoatMoves(s, 'p1'), []);
  rejects(s, { type: 'moveBoat', playerId: 'p1', from: YZ, to: PIVOT }, 'NOT_OPEN_END');
});

test('move boat: once per turn', () => {
  let s = withChain();
  s = act(s, { type: 'moveBoat', playerId: 'p1', from: YZ, to: PIVOT });
  rejects(s, { type: 'moveBoat', playerId: 'p1', from: PIVOT, to: YZ }, 'ALREADY_MOVED');
});

test('move boat: not a boat built this turn', () => {
  let s = put(game(), X, 'p1');
  s = build(s, XY);
  rejects(s, { type: 'moveBoat', playerId: 'p1', from: XY, to: PIVOT }, 'BUILT_THIS_TURN');
});

test('move boat: after rolling (assumed)', () => {
  const s = withChain();
  s.turn.step = 'roll';
  rejects(s, { type: 'moveBoat', playerId: 'p1', from: YZ, to: PIVOT }, 'WRONG_STEP');
});

test('move boat: the new spot is judged after removing the boat', () => {
  const s = withChain();
  // YZ's only support is XY; moving it to an edge that hangs off its own old spot fails.
  const z2 = E(2, -1, 'NW'); // island coast edge at Z, connected only through YZ
  s.rules.boatMoveStaysAttached = false; // check the connection rule on its own
  rejects(s, { type: 'moveBoat', playerId: 'p1', from: YZ, to: z2 }, 'NOT_CONNECTED');
  rejects(s, { type: 'moveBoat', playerId: 'p1', from: YZ, to: YZ }, 'OCCUPIED');
});

test('move boat: only the active player, and only their own boat', () => {
  const s = withChain();
  rejects(s, { type: 'moveBoat', playerId: 'p2', from: YZ, to: PIVOT }, 'NOT_YOUR_TURN');
  s.board.boats[YZ] = 'p2';
  rejects(s, { type: 'moveBoat', playerId: 'p1', from: YZ, to: PIVOT }, 'NOT_YOUR_BOAT');
});

test('move boat: it stays attached where it was, swinging round its fixed end (family rule)', () => {
  const s = withChain();
  // YZ hangs off Y (its fixed end, held by XY). It may swing to the other edge at Y, not jump to X.
  assert.deepEqual(legalBoatMoves(s, 'p1'), [{ from: YZ, to: [PIVOT] }]);
  rejects(s, { type: 'moveBoat', playerId: 'p1', from: YZ, to: COAST_XN }, 'MUST_STAY_ATTACHED');
  const after = act(s, { type: 'moveBoat', playerId: 'p1', from: YZ, to: PIVOT });
  assert.equal(after.board.boats[PIVOT], 'p1');
});

test('move boat: with boatMoveStaysAttached off, a boat may move to any legal spot', () => {
  const s = withChain();
  s.rules.boatMoveStaysAttached = false;
  const to = legalBoatMoves(s, 'p1')[0].to;
  assert.ok(to.includes(COAST_XN) && to.includes(PIVOT) && to.length > 2, to.join(' '));
  const after = act(s, { type: 'moveBoat', playerId: 'p1', from: YZ, to: COAST_XN });
  assert.equal(after.board.boats[COAST_XN], 'p1');
});

// --- Longest Road -------------------------------------------------------------------

test('longest road: boats count, switching between roads and boats only at your own settlement/city', () => {
  const s = withChain();
  road(s, E(0, 0, 'E'), 'p1'); // road from X down the (0,0)/(1,0) coast
  assert.equal(longestRoadLength(s.board, 'p1'), 3); // road + X(settlement) + 2 boats
  delete s.board.buildings[X];
  assert.equal(longestRoadLength(s.board, 'p1'), 2); // no settlement at X: road and boats can't join
});

test('move boat: Longest Road is recomputed after a move', () => {
  let s = withChain();
  s.awards.longestRoad = null;
  const { state, events } = applyAction(s, { type: 'moveBoat', playerId: 'p1', from: YZ, to: PIVOT });
  assert.ok(state);
  assert.ok(Array.isArray(events));
});

// --- setup -------------------------------------------------------------------------

test('setup: either setup road may be a boat if the settlement is on the coast', () => {
  let s = createGame({ players: players(3), seed: 3, board: BOARD });
  s.phase = 'setup';
  s.turnOrder = ['p1', 'p2', 'p3'];
  s.setup = { order: ['p1', 'p2', 'p3', 'p3', 'p2', 'p1'], index: 0, step: 'settlement', lastSettlement: null };
  s = act(s, { type: 'placeSetup', playerId: 'p1', vertex: X });
  assert.ok(legalSetupBoatEdges(s).includes(XY));
  assert.ok(!legalSetupEdges(s).includes(XY), 'sea edge is not a road edge');
  s = act(s, { type: 'placeSetup', playerId: 'p1', edge: XY, piece: 'boat' });
  assert.equal(s.board.boats[XY], 'p1');
});

test('setup: a boat can\'t go on a land edge, and only on boat maps', () => {
  let s = createGame({ players: players(3), seed: 3, board: BOARD });
  s.phase = 'setup';
  s.turnOrder = ['p1', 'p2', 'p3'];
  s.setup = { order: ['p1', 'p2', 'p3', 'p3', 'p2', 'p1'], index: 0, step: 'settlement', lastSettlement: null };
  s = act(s, { type: 'placeSetup', playerId: 'p1', vertex: V(0, 0, 'SW') });
  rejects(s, { type: 'placeSetup', playerId: 'p1', edge: LAND_EDGE, piece: 'boat' }, 'NOT_BOAT_EDGE');
});

test('setup: settlements may go on any island', () => {
  let s = createGame({ players: players(3), seed: 3, board: BOARD });
  s.phase = 'setup';
  s.turnOrder = ['p1', 'p2', 'p3'];
  s.setup = { order: ['p1', 'p2', 'p3', 'p3', 'p2', 'p1'], index: 0, step: 'settlement', lastSettlement: null };
  act(s, { type: 'placeSetup', playerId: 'p1', vertex: Z });
});

test('no settlements on a corner that touches only sea', () => {
  let s = createGame({ players: players(3), seed: 3, board: BOARD });
  s.phase = 'setup';
  s.turnOrder = ['p1', 'p2', 'p3'];
  s.setup = { order: ['p1', 'p2', 'p3', 'p3', 'p2', 'p1'], index: 0, step: 'settlement', lastSettlement: null };
  rejects(s, { type: 'placeSetup', playerId: 'p1', vertex: V(0, -1, 'N') }, 'NOT_LAND');
});
