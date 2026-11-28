import { test } from 'node:test';
import assert from 'node:assert/strict';
import { piecesLeft, legalBuilds } from '../../shared/engine.js';
import { rolledGame, act, rejects, hand, put, road, setHand, V, E } from './helpers.js';

const RICH = { wood: 20, brick: 20, sheep: 20, wheat: 20, ore: 20 };
const rich = (n = 3, opts) => setHand(setHand(rolledGame(n, opts), 'p1', RICH), 'p2', RICH);

test('costs: road 1 brick + 1 wood, settlement brick+wood+sheep+wheat, city 3 ore + 2 wheat', () => {
  let s = rich();
  put(s, V(0, 0, 'N'), 'p1');
  s = act(s, { type: 'build', playerId: 'p1', piece: 'road', at: E(0, 0, 'NE') });
  assert.deepEqual(hand(s, 'p1'), { wood: 19, brick: 19, sheep: 20, wheat: 20, ore: 20 });
  s = act(s, { type: 'build', playerId: 'p1', piece: 'road', at: E(0, 0, 'E') });
  s = act(s, { type: 'build', playerId: 'p1', piece: 'settlement', at: V(0, 0, 'SE') });
  assert.deepEqual(hand(s, 'p1'), { wood: 17, brick: 17, sheep: 19, wheat: 19, ore: 20 });
  s = act(s, { type: 'build', playerId: 'p1', piece: 'city', at: V(0, 0, 'SE') });
  assert.deepEqual(hand(s, 'p1'), { wood: 17, brick: 17, sheep: 19, wheat: 17, ore: 17 });
});

test('cannot build without the cards', () => {
  const s = rolledGame(3);
  put(s, V(0, 0, 'N'), 'p1');
  setHand(s, 'p1', { wood: 1 });
  rejects(s, { type: 'build', playerId: 'p1', piece: 'road', at: E(0, 0, 'NE') }, 'CANT_AFFORD');
});

test('only the active player builds', () => {
  const s = rich();
  put(s, V(0, 0, 'N'), 'p2');
  rejects(s, { type: 'build', playerId: 'p2', piece: 'road', at: E(0, 0, 'NE') }, 'NOT_YOUR_TURN');
});

test('road: must connect to your own road, settlement, or city', () => {
  let s = rich();
  put(s, V(0, 0, 'N'), 'p1');
  rejects(s, { type: 'build', playerId: 'p1', piece: 'road', at: E(0, 0, 'SE') }, 'NOT_CONNECTED');
  s = act(s, { type: 'build', playerId: 'p1', piece: 'road', at: E(0, 0, 'NE') }); // from settlement
  s = act(s, { type: 'build', playerId: 'p1', piece: 'road', at: E(0, 0, 'E') });  // from road
  s.board.buildings = {};
  put(s, V(-1, 0, 'N'), 'p1', 'city');
  act(s, { type: 'build', playerId: 'p1', piece: 'road', at: E(-1, 0, 'NE') });    // from city
});

test('road: opponent road does not count as a connection', () => {
  const s = rich();
  road(s, E(0, 0, 'NE'), 'p2');
  rejects(s, { type: 'build', playerId: 'p1', piece: 'road', at: E(0, 0, 'E') }, 'NOT_CONNECTED');
});

test("road: can't connect through a vertex with an opponent's settlement or city", () => {
  let s = rich();
  road(s, E(0, 0, 'NE'), 'p1');          // N - NE
  put(s, V(0, 0, 'NE'), 'p2');           // opponent at NE
  rejects(s, { type: 'build', playerId: 'p1', piece: 'road', at: E(0, 0, 'E') }, 'NOT_CONNECTED');
  s = act(s, { type: 'build', playerId: 'p1', piece: 'road', at: E(0, 0, 'NW') }); // other end is fine
});

test('road: one piece per edge', () => {
  const s = rich();
  put(s, V(0, 0, 'N'), 'p1');
  road(s, E(0, 0, 'NE'), 'p2');
  rejects(s, { type: 'build', playerId: 'p1', piece: 'road', at: E(0, 0, 'NE') }, 'OCCUPIED');
});

test('road: only on land or coast edges', () => {
  const def = { id: 't', hexes: [
    { q: 0, r: 0, terrain: 'wood', number: 5 }, { q: 1, r: 0, terrain: 'sea' }, { q: 1, r: -1, terrain: 'sea' },
  ] };
  const s = rich(3, { board: def });
  put(s, V(0, 0, 'NE'), 'p1'); // corner touching wood + two sea hexes
  act(s, { type: 'build', playerId: 'p1', piece: 'road', at: E(0, 0, 'E') });       // coast
  rejects(s, { type: 'build', playerId: 'p1', piece: 'road', at: E(1, 0, 'NW') }, 'NOT_ROAD_EDGE'); // sea
});

test('road: unknown edge is rejected', () => {
  rejects(rich(), { type: 'build', playerId: 'p1', piece: 'road', at: 'nope' }, 'BAD_EDGE');
});

test('settlement: must touch one of your own roads after setup', () => {
  let s = rich();
  put(s, V(0, 0, 'N'), 'p1');
  rejects(s, { type: 'build', playerId: 'p1', piece: 'settlement', at: V(0, 0, 'SE') }, 'NOT_CONNECTED');
  road(s, E(0, 0, 'NE'), 'p1');
  road(s, E(0, 0, 'E'), 'p1');
  s = act(s, { type: 'build', playerId: 'p1', piece: 'settlement', at: V(0, 0, 'SE') });
  assert.deepEqual(s.board.buildings[V(0, 0, 'SE')], { owner: 'p1', type: 'settlement' });
});

test("settlement: an opponent's road does not count", () => {
  const s = rich();
  road(s, E(0, 0, 'E'), 'p2');
  rejects(s, { type: 'build', playerId: 'p1', piece: 'settlement', at: V(0, 0, 'SE') }, 'NOT_CONNECTED');
});

test('settlement: distance rule against anyone', () => {
  const s = rich();
  road(s, E(0, 0, 'NE'), 'p1');
  put(s, V(0, 0, 'N'), 'p2');
  rejects(s, { type: 'build', playerId: 'p1', piece: 'settlement', at: V(0, 0, 'NE') }, 'DISTANCE_RULE');
  s.board.buildings = {};
  put(s, V(0, 0, 'N'), 'p1');
  rejects(s, { type: 'build', playerId: 'p1', piece: 'settlement', at: V(0, 0, 'NE') }, 'DISTANCE_RULE');
});

test('settlement: occupied spot is rejected', () => {
  const s = rich();
  road(s, E(0, 0, 'NE'), 'p1');
  put(s, V(0, 0, 'NE'), 'p2');
  rejects(s, { type: 'build', playerId: 'p1', piece: 'settlement', at: V(0, 0, 'NE') }, 'OCCUPIED');
});

test('city: replaces one of your own settlements only', () => {
  const s = rich();
  put(s, V(0, 0, 'N'), 'p2');
  put(s, V(0, 0, 'S'), 'p1', 'city');
  rejects(s, { type: 'build', playerId: 'p1', piece: 'city', at: V(0, 0, 'N') }, 'NOT_YOUR_SETTLEMENT');
  rejects(s, { type: 'build', playerId: 'p1', piece: 'city', at: V(0, 0, 'S') }, 'NOT_YOUR_SETTLEMENT');
  rejects(s, { type: 'build', playerId: 'p1', piece: 'city', at: V(2, 0, 'S') }, 'NOT_YOUR_SETTLEMENT');
});

test('city: upgrading returns the settlement to the supply', () => {
  let s = rich();
  put(s, V(0, 0, 'N'), 'p1');
  assert.deepEqual(piecesLeft(s, 'p1'), { road: 30, settlement: 9, city: 8 });
  s = act(s, { type: 'build', playerId: 'p1', piece: 'city', at: V(0, 0, 'N') });
  assert.deepEqual(piecesLeft(s, 'p1'), { road: 30, settlement: 10, city: 7 });
});

test('piece limits: default 30 roads, 10 settlements, 8 cities per player', () => {
  assert.deepEqual(piecesLeft(rich(), 'p1'), { road: 30, settlement: 10, city: 8 });
});

test('piece limits: no building once a piece runs out', () => {
  const s = rich(3, { rules: { pieces: { road: 1, settlement: 1, city: 1 } } });
  put(s, V(0, 0, 'N'), 'p1', 'city');
  put(s, V(0, 0, 'S'), 'p1');
  road(s, E(0, 0, 'NE'), 'p1');
  rejects(s, { type: 'build', playerId: 'p1', piece: 'road', at: E(0, 0, 'NW') }, 'NO_PIECES');
  rejects(s, { type: 'build', playerId: 'p1', piece: 'city', at: V(0, 0, 'S') }, 'NO_PIECES');
});

test('unknown piece is rejected', () => {
  rejects(rich(), { type: 'build', playerId: 'p1', piece: 'castle', at: V(0, 0, 'N') }, 'BAD_PIECE');
});

test('legalBuilds lists exactly the allowed builds', () => {
  const s = rich();
  put(s, V(0, 0, 'N'), 'p1');
  const builds = legalBuilds(s, 'p1');
  assert.deepEqual(builds.filter((b) => b.piece === 'road').map((b) => b.at).sort(),
    [E(0, 0, 'NE'), E(0, 0, 'NW'), E(0, -1, 'E')].sort());
  assert.deepEqual(builds.filter((b) => b.piece === 'city').map((b) => b.at), [V(0, 0, 'N')]);
  assert.equal(builds.filter((b) => b.piece === 'settlement').length, 0);
});
