import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyAction, legalSetupVertices, legalSetupEdges, pendingActors } from '../../shared/engine.js';
import { handSize } from '../../shared/cards.js';
import { newGame, act, actEvents, rejects, forceDice, hand, V, E } from './helpers.js';

function rollOrder(s, totals) {
  // totals: { pid: [a, b] } in the order given
  for (const [pid, dice] of Object.entries(totals)) {
    forceDice(s, dice);
    s = act(s, { type: 'rollForOrder', playerId: pid });
  }
  return s;
}

test('new game starts with everyone needing a turn-order roll', () => {
  const s = newGame(3);
  assert.equal(s.phase, 'orderRoll');
  assert.deepEqual(pendingActors(s).sort(), ['p1', 'p2', 'p3']);
});

test('turn order: highest roll goes first, then clockwise by seat', () => {
  let s = newGame(4);
  s = rollOrder(s, { p1: [1, 2], p2: [2, 2], p3: [6, 5], p4: [3, 3] });
  assert.equal(s.phase, 'setup');
  assert.deepEqual(s.turnOrder, ['p3', 'p4', 'p1', 'p2']);
});

test('turn order: a player cannot roll twice', () => {
  let s = newGame(3);
  s = rollOrder(s, { p1: [1, 2] });
  rejects(s, { type: 'rollForOrder', playerId: 'p1' }, 'NOT_PENDING');
});

test('turn order: tied highest players re-roll (assumed)', () => {
  let s = newGame(4);
  s = rollOrder(s, { p1: [6, 6], p2: [1, 1], p3: [6, 6], p4: [2, 2] });
  assert.equal(s.phase, 'orderRoll');
  assert.deepEqual(s.orderRoll.pending, ['p1', 'p3']);
  rejects(s, { type: 'rollForOrder', playerId: 'p2' }, 'NOT_PENDING');
  s = rollOrder(s, { p3: [5, 5], p1: [2, 1] });
  assert.deepEqual(s.turnOrder, ['p3', 'p4', 'p1', 'p2']);
});

test('turn order: ties below the highest do not matter (assumed)', () => {
  let s = newGame(3);
  s = rollOrder(s, { p1: [2, 2], p2: [2, 2], p3: [6, 6] });
  assert.equal(s.phase, 'setup');
  assert.deepEqual(s.turnOrder, ['p3', 'p1', 'p2']);
});

test('turn order: with re-roll turned off, the earliest seat among the tied goes first (assumed)', () => {
  let s = newGame(3, { rules: { orderRollTiesReroll: false } });
  s = rollOrder(s, { p1: [1, 1], p2: [6, 6], p3: [6, 6] });
  assert.deepEqual(s.turnOrder, ['p2', 'p3', 'p1']);
});

// Settlements far apart on the base board, with a road for each.
const SPOTS = [
  [V(0, -2, 'N'), E(0, -2, 'NE')],
  [V(2, -1, 'NE'), E(2, -1, 'E')],
  [V(0, 2, 'S'), E(0, 2, 'SE')],
  [V(-2, 1, 'SW'), E(-2, 1, 'W')],
  [V(-1, 0, 'N'), E(-1, 0, 'NE')],
  [V(1, 0, 'S'), E(1, 0, 'SE')],
];

function inSetup(n = 3) {
  let s = newGame(n);
  const totals = {};
  s.players.forEach((p, i) => { totals[p.id] = i === 0 ? [6, 6] : [1, 1 + i]; });
  return rollOrder(s, totals); // order p1, p2, p3...
}

test('setup: snake order, 2 settlements and 2 roads each, first player then takes the first turn', () => {
  let s = inSetup(3);
  const seen = [];
  for (let i = 0; i < 6; i++) {
    const pid = pendingActors(s)[0];
    seen.push(pid);
    const [v, e] = SPOTS[i];
    s = act(s, { type: 'placeSetup', playerId: pid, vertex: v });
    s = act(s, { type: 'placeSetup', playerId: pid, edge: e });
  }
  assert.deepEqual(seen, ['p1', 'p2', 'p3', 'p3', 'p2', 'p1']);
  assert.equal(s.phase, 'main');
  assert.equal(s.turn.activePlayerId, 'p1');
  assert.equal(s.turn.step, 'roll');
  for (const p of ['p1', 'p2', 'p3']) {
    assert.equal(Object.values(s.board.buildings).filter((b) => b.owner === p).length, 2);
    assert.equal(Object.values(s.board.roads).filter((o) => o === p).length, 2);
  }
});

test('setup: settlement then road; out of turn is rejected', () => {
  let s = inSetup(3);
  rejects(s, { type: 'placeSetup', playerId: 'p2', vertex: SPOTS[0][0] }, 'NOT_YOUR_TURN');
  rejects(s, { type: 'placeSetup', playerId: 'p1', edge: SPOTS[0][1] }, 'BAD_SPOT');
  s = act(s, { type: 'placeSetup', playerId: 'p1', vertex: SPOTS[0][0] });
  rejects(s, { type: 'placeSetup', playerId: 'p1', vertex: SPOTS[1][0] }, 'BAD_SPOT');
});

test('setup: distance rule applies', () => {
  let s = inSetup(3);
  s = act(s, { type: 'placeSetup', playerId: 'p1', vertex: V(0, 0, 'N') });
  s = act(s, { type: 'placeSetup', playerId: 'p1', edge: E(0, 0, 'NE') });
  rejects(s, { type: 'placeSetup', playerId: 'p2', vertex: V(0, 0, 'N') }, 'OCCUPIED');
  rejects(s, { type: 'placeSetup', playerId: 'p2', vertex: V(0, 0, 'NE') }, 'DISTANCE_RULE');
  assert.ok(!legalSetupVertices(s).includes(V(0, 0, 'NW')));
  assert.ok(legalSetupVertices(s).includes(V(0, 0, 'SE')));
});

test('setup: road must touch the settlement just placed; settlements need no road', () => {
  let s = inSetup(3);
  s = act(s, { type: 'placeSetup', playerId: 'p1', vertex: V(0, 0, 'N') });
  rejects(s, { type: 'placeSetup', playerId: 'p1', edge: E(0, 0, 'SE') }, 'NOT_CONNECTED');
  assert.equal(legalSetupEdges(s).length, 3);
  s = act(s, { type: 'placeSetup', playerId: 'p1', edge: legalSetupEdges(s)[0] });
  // p2's settlement is nowhere near a road of theirs: allowed in setup.
  act(s, { type: 'placeSetup', playerId: 'p2', vertex: V(0, 2, 'S') });
});

test('setup: only the second settlement pays out, one card per producing hex; desert gives nothing', () => {
  let s = inSetup(3);
  // Round 1
  s = act(s, { type: 'placeSetup', playerId: 'p1', vertex: V(-1, 0, 'N') }); // ore, brick, wood
  assert.equal(handSize(hand(s, 'p1')), 0);
  s = act(s, { type: 'placeSetup', playerId: 'p1', edge: E(-1, 0, 'NE') });
  s = act(s, { type: 'placeSetup', playerId: 'p2', vertex: SPOTS[1][0] });
  s = act(s, { type: 'placeSetup', playerId: 'p2', edge: SPOTS[1][1] });
  s = act(s, { type: 'placeSetup', playerId: 'p3', vertex: SPOTS[2][0] });
  s = act(s, { type: 'placeSetup', playerId: 'p3', edge: SPOTS[2][1] });
  // Round 2: p3 on a corner touching only wood 9 (0,2) bottom-right edge of the board
  const res = actEvents(s, { type: 'placeSetup', playerId: 'p3', vertex: V(1, 1, 'S') }); // wheat (1,1) + wood (0,2)
  assert.deepEqual(res.state.players[2].resources, { wood: 1 + 0, brick: 0, sheep: 0, wheat: 1, ore: 0 });
  s = act(res.state, { type: 'placeSetup', playerId: 'p3', edge: E(1, 1, 'SW') });
  // p2 next to the desert: desert gives nothing
  s = act(s, { type: 'placeSetup', playerId: 'p2', vertex: V(0, 0, 'S') }); // desert, sheep (0,1), wheat (-1,1)
  assert.deepEqual(hand(s, 'p2'), { wood: 0, brick: 0, sheep: 1, wheat: 1, ore: 0 });
});
