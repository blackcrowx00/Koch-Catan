// Family rule: city walls (docs/RULES.md "Family rule: city walls").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { legalBuilds, handLimit, victoryPoints } from '../../shared/engine.js';
import { baseConfig } from '../../shared/config.js';
import { rolledGame, mainGame, act, actEvents, rejects, forceDice, hand, put, setHand, V } from './helpers.js';

// A high VP target so test setups with several cities don't end the game.
const WALLS = { rules: { modules: ['walls'], vpTarget: 20 } };
const CITIES = [V(-1, 0, 'N'), V(1, 0, 'S'), V(-2, 2, 'S'), V(2, -2, 'N')];

function withCities(n = 4, cards = { brick: 20 }) {
  const s = setHand(rolledGame(3, WALLS), 'p1', cards);
  for (const v of CITIES.slice(0, n)) put(s, v, 'p1', 'city');
  return s;
}

test('walls: config adds cost 2 brick and a limit of 3 per player', () => {
  const s = rolledGame(3, WALLS);
  assert.deepEqual(s.rules.costs.wall, { brick: 2 });
  assert.equal(s.rules.pieces.wall, 3);
  assert.equal(baseConfig.costs.wall, undefined, 'base game has no walls');
});

test('walls: building one costs 2 brick', () => {
  const s = act(withCities(1, { brick: 3 }), { type: 'buildWall', playerId: 'p1', vertex: CITIES[0] });
  assert.equal(hand(s, 'p1').brick, 1);
  assert.equal(s.board.walls[CITIES[0]], 'p1');
  rejects(withCities(1, { brick: 1 }), { type: 'buildWall', playerId: 'p1', vertex: CITIES[0] }, 'CANT_AFFORD');
});

test('walls: only under one of your own cities', () => {
  const s = withCities(1);
  put(s, V(0, 0, 'N'), 'p1', 'settlement');
  put(s, V(0, 2, 'S'), 'p2', 'city');
  rejects(s, { type: 'buildWall', playerId: 'p1', vertex: V(0, 0, 'N') }, 'NOT_YOUR_CITY');
  rejects(s, { type: 'buildWall', playerId: 'p1', vertex: V(0, 2, 'S') }, 'NOT_YOUR_CITY');
  rejects(s, { type: 'buildWall', playerId: 'p1', vertex: V(1, 1, 'S') }, 'NOT_YOUR_CITY');
});

test('walls: one wall per city', () => {
  const s = act(withCities(1), { type: 'buildWall', playerId: 'p1', vertex: CITIES[0] });
  rejects(s, { type: 'buildWall', playerId: 'p1', vertex: CITIES[0] }, 'HAS_WALL');
});

test('walls: at most 3 per player', () => {
  let s = withCities(4);
  for (const v of CITIES.slice(0, 3)) s = act(s, { type: 'buildWall', playerId: 'p1', vertex: v });
  rejects(s, { type: 'buildWall', playerId: 'p1', vertex: CITIES[3] }, 'NO_PIECES');
});

test('walls: each wall raises the hand limit by 2', () => {
  let s = withCities(2);
  assert.equal(handLimit(s, 'p1'), 9);
  s = act(s, { type: 'buildWall', playerId: 'p1', vertex: CITIES[0] });
  assert.equal(handLimit(s, 'p1'), 11);
  s = act(s, { type: 'buildWall', playerId: 'p1', vertex: CITIES[1] });
  assert.equal(handLimit(s, 'p1'), 13);
  assert.equal(handLimit(s, 'p2'), 9);
});

test('walls: the higher limit decides who discards on a 7', () => {
  let s = mainGame(3, WALLS);
  put(s, CITIES[0], 'p2', 'city');
  s.board.walls = { [CITIES[0]]: 'p2' };
  setHand(s, 'p2', { wood: 11 }); // limit 11: keeps all
  setHand(s, 'p3', { wood: 11 }); // limit 9: discards 5
  forceDice(s, [3, 4]);
  s = act(s, { type: 'rollDice', playerId: 'p1' });
  assert.deepEqual(s.turn.pendingDiscards, { p3: 5 });
});

test('walls: worth 0 VP', () => {
  let s = withCities(1);
  const before = victoryPoints(s, 'p1');
  s = act(s, { type: 'buildWall', playerId: 'p1', vertex: CITIES[0] });
  assert.equal(victoryPoints(s, 'p1'), before);
});

test('walls: permanent (no way to remove one)', () => {
  let s = act(withCities(1), { type: 'buildWall', playerId: 'p1', vertex: CITIES[0] });
  s = act(s, { type: 'endTurn', playerId: 'p1' });
  assert.equal(s.board.walls[CITIES[0]], 'p1');
});

test('walls: active player only, after rolling', () => {
  const s = withCities(1);
  rejects(s, { type: 'buildWall', playerId: 'p2', vertex: CITIES[0] }, 'NOT_YOUR_TURN');
  const before = setHand(mainGame(3, WALLS), 'p1', { brick: 5 });
  put(before, CITIES[0], 'p1', 'city');
  rejects(before, { type: 'buildWall', playerId: 'p1', vertex: CITIES[0] }, 'WRONG_STEP');
});

test('walls: legal wall spots show up in legalBuilds', () => {
  let s = withCities(2);
  s = act(s, { type: 'buildWall', playerId: 'p1', vertex: CITIES[0] });
  assert.deepEqual(legalBuilds(s, 'p1').filter((b) => b.piece === 'wall').map((b) => b.at), [CITIES[1]]);
  setHand(s, 'p1', { brick: 1 });
  assert.equal(legalBuilds(s, 'p1').filter((b) => b.piece === 'wall').length, 0);
});

test('walls: building one is announced to everyone', () => {
  const { events } = actEvents(withCities(1), { type: 'buildWall', playerId: 'p1', vertex: CITIES[0] });
  assert.deepEqual(events[0], { type: 'built', playerId: 'p1', piece: 'wall', at: CITIES[0] });
});

test('walls: off by default', () => {
  const s = setHand(rolledGame(3), 'p1', { brick: 4 });
  put(s, CITIES[0], 'p1', 'city');
  rejects(s, { type: 'buildWall', playerId: 'p1', vertex: CITIES[0] }, 'UNKNOWN_ACTION');
  assert.equal(handLimit(s, 'p1'), 9);
});
