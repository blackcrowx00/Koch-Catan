import { test } from 'node:test';
import assert from 'node:assert/strict';
import { longestRoadLength, nextLongestRoadHolder } from '../../shared/longestRoad.js';
import { victoryPoints } from '../../shared/engine.js';
import { rolledGame, act, actEvents, put, road, setHand, V, E } from './helpers.js';

const RING = ['NE', 'E', 'SE', 'SW', 'W', 'NW']; // around hex (0,0), each shares a vertex with the next
const ring = (s, owner, sides) => { for (const side of sides) road(s, E(0, 0, side), owner); return s; };
const RICH = { wood: 20, brick: 20, sheep: 20, wheat: 20, ore: 20 };

test('length: a simple path counts its edges', () => {
  const s = ring(rolledGame(3), 'p1', RING.slice(0, 4));
  assert.equal(longestRoadLength(s.board, 'p1'), 4);
  assert.equal(longestRoadLength(s.board, 'p2'), 0);
});

test('length: loops count; no edge twice, vertices may repeat', () => {
  const s = ring(rolledGame(3), 'p1', RING);
  assert.equal(longestRoadLength(s.board, 'p1'), 6);
  // add a spur off the loop: path goes around the loop and out the spur
  road(s, E(0, -1, 'E'), 'p1'); // touches N of (0,0)
  assert.equal(longestRoadLength(s.board, 'p1'), 7);
});

test('length: a fork counts the longest branch only', () => {
  const s = ring(rolledGame(3), 'p1', ['NE', 'E', 'SE']);
  road(s, E(0, -1, 'E'), 'p1'); // spur at N
  road(s, E(0, 0, 'NW'), 'p1'); // other spur at N
  // longest: NW-side? N is a fork of 3 edges: path spur(1) + NE,E,SE (3) = 4
  assert.equal(longestRoadLength(s.board, 'p1'), 4);
});

test("length: an opponent's settlement or city breaks the route at that vertex", () => {
  const s = ring(rolledGame(3), 'p1', RING.slice(0, 5)); // N..NW, 5 edges
  assert.equal(longestRoadLength(s.board, 'p1'), 5);
  put(s, V(0, 0, 'SE'), 'p2'); // between E and SE
  assert.equal(longestRoadLength(s.board, 'p1'), 3);
  s.board.buildings[V(0, 0, 'SE')].type = 'city';
  assert.equal(longestRoadLength(s.board, 'p1'), 3);
});

test('length: your own settlement does not break the route', () => {
  const s = ring(rolledGame(3), 'p1', RING.slice(0, 5));
  put(s, V(0, 0, 'SE'), 'p1');
  assert.equal(longestRoadLength(s.board, 'p1'), 5);
});

test('award: first to 5 takes it (2 VP)', () => {
  let s = setHand(rolledGame(3), 'p1', RICH);
  put(s, V(0, 0, 'N'), 'p1');
  ring(s, 'p1', RING.slice(0, 4));
  assert.equal(s.awards.longestRoad, null);
  const vpBefore = victoryPoints(s, 'p1');
  const { state, events } = actEvents(s, { type: 'build', playerId: 'p1', piece: 'road', at: E(0, 0, 'W') });
  assert.equal(state.awards.longestRoad, 'p1');
  assert.equal(victoryPoints(state, 'p1'), vpBefore + 2);
  assert.deepEqual(events.find((e) => e.type === 'longestRoad'), { type: 'longestRoad', from: null, to: 'p1', length: 5 });
});

test('award: 4 roads is not enough', () => {
  let s = setHand(rolledGame(3), 'p1', RICH);
  put(s, V(0, 0, 'N'), 'p1');
  ring(s, 'p1', RING.slice(0, 3));
  s = act(s, { type: 'build', playerId: 'p1', piece: 'road', at: E(0, 0, 'SW') });
  assert.equal(s.awards.longestRoad, null);
});

// Second road network for p2, along the bottom-left of the board, away from hex (0,0).
const P2_PATH = [E(-2, 2, 'NE'), E(-2, 2, 'E'), E(-2, 2, 'SE'), E(-2, 2, 'SW'), E(-2, 2, 'W'), E(-2, 2, 'NW')];

test('award: a tie keeps the current holder', () => {
  let s = setHand(rolledGame(3), 'p1', RICH);
  ring(s, 'p1', RING.slice(0, 5));
  s.awards.longestRoad = 'p1';
  for (const e of P2_PATH.slice(0, 4)) road(s, e, 'p2');
  put(s, V(-2, 2, 'N'), 'p2');
  s.turn.activePlayerId = 'p2';
  setHand(s, 'p2', RICH);
  s = act(s, { type: 'build', playerId: 'p2', piece: 'road', at: P2_PATH[4] }); // p2 reaches 5
  assert.equal(s.awards.longestRoad, 'p1');
});

test('award: another player takes it only with a strictly longer route', () => {
  let s = setHand(rolledGame(3), 'p2', RICH);
  ring(s, 'p1', RING.slice(0, 5));
  s.awards.longestRoad = 'p1';
  for (const e of P2_PATH.slice(0, 5)) road(s, e, 'p2');
  s.turn.activePlayerId = 'p2';
  s = act(s, { type: 'build', playerId: 'p2', piece: 'road', at: P2_PATH[5] }); // 6 > 5
  assert.equal(s.awards.longestRoad, 'p2');
});

test("award: recomputed after an opponent's settlement breaks the holder's road", () => {
  let s = setHand(rolledGame(3), 'p2', RICH);
  ring(s, 'p1', RING.slice(0, 5));
  s.awards.longestRoad = 'p1';
  road(s, E(0, 1, 'NE'), 'p2'); // p2 road reaching vertex SE of (0,0)
  s.turn.activePlayerId = 'p2';
  s = act(s, { type: 'build', playerId: 'p2', piece: 'settlement', at: V(0, 0, 'SE') });
  assert.equal(s.awards.longestRoad, null); // p1 down to 3, no one else has 5
});

test('award after a break: holder still tied for longest keeps it', () => {
  assert.equal(nextLongestRoadHolder({ p1: 5, p2: 5, p3: 2 }, 'p1', 5), 'p1');
});

test('award after a break: exactly one other player longest with 5+ takes it', () => {
  assert.equal(nextLongestRoadHolder({ p1: 4, p2: 6, p3: 5 }, 'p1', 5), 'p2');
});

test('award after a break: a tie for longest without the holder means no one holds it', () => {
  assert.equal(nextLongestRoadHolder({ p1: 4, p2: 6, p3: 6 }, 'p1', 5), null);
});

test('award after a break: no one with 5 means no one holds it', () => {
  assert.equal(nextLongestRoadHolder({ p1: 4, p2: 4, p3: 3 }, 'p1', 5), null);
});

test('award with no holder: a tie at 5+ gives it to no one; a single leader takes it', () => {
  assert.equal(nextLongestRoadHolder({ p1: 5, p2: 5 }, null, 5), null);
  assert.equal(nextLongestRoadHolder({ p1: 5, p2: 3 }, null, 5), 'p1');
});
