import { test } from 'node:test';
import assert from 'node:assert/strict';
import { victoryPoints } from '../../shared/engine.js';
import { rolledGame, mainGame, act, actEvents, rejects, forceDice, put, road, setHand, V, E } from './helpers.js';

const RICH = { wood: 20, brick: 20, sheep: 20, wheat: 20, ore: 20 };

test('VP: settlement 1, city 2, Longest Road 2; computed, not stored', () => {
  const s = rolledGame(3);
  put(s, V(0, 0, 'N'), 'p1');
  put(s, V(0, 0, 'S'), 'p1', 'city');
  assert.equal(victoryPoints(s, 'p1'), 3);
  s.awards.longestRoad = 'p1';
  assert.equal(victoryPoints(s, 'p1'), 5);
  assert.ok(!('vp' in s.players[0]));
});

test('VP target defaults to 8', () => {
  assert.equal(mainGame(3).rules.vpTarget, 8);
});

test('reaching the target on your own turn ends the game at once', () => {
  let s = setHand(rolledGame(3), 'p1', RICH);
  // 3 cities + 1 settlement = 7 VP
  put(s, V(-1, 0, 'N'), 'p1', 'city');
  put(s, V(1, 0, 'S'), 'p1', 'city');
  put(s, V(-2, 2, 'S'), 'p1', 'city');
  put(s, V(2, -2, 'N'), 'p1');
  const { state, events } = actEvents(s, { type: 'build', playerId: 'p1', piece: 'city', at: V(2, -2, 'N') });
  assert.equal(state.phase, 'ended');
  assert.equal(state.winner, 'p1');
  assert.deepEqual(events.at(-1), { type: 'gameOver', winner: 'p1', vp: 8 });
  rejects(state, { type: 'endTurn', playerId: 'p1' }, 'GAME_OVER');
});

test("you can't win on someone else's turn; you win once you act on your own turn", () => {
  let s = mainGame(3);
  for (const v of [V(-1, 0, 'N'), V(1, 0, 'S'), V(-2, 2, 'S'), V(2, -2, 'N')]) put(s, v, 'p2', 'city'); // 8 VP
  forceDice(s, [1, 1]);
  s = act(s, { type: 'rollDice', playerId: 'p1' });
  assert.equal(s.phase, 'main');
  s = act(s, { type: 'endTurn', playerId: 'p1' });
  assert.equal(s.phase, 'main');
  forceDice(s, [1, 1]);
  s = act(s, { type: 'rollDice', playerId: 'p2' });
  assert.equal(s.phase, 'ended');
  assert.equal(s.winner, 'p2');
});

test('VP target is adjustable', () => {
  let s = setHand(rolledGame(3, { rules: { vpTarget: 3 } }), 'p1', RICH);
  put(s, V(0, 0, 'N'), 'p1');
  put(s, V(0, 0, 'S'), 'p1');
  road(s, E(0, 0, 'NE'), 'p1');
  road(s, E(0, 0, 'E'), 'p1');
  s = act(s, { type: 'build', playerId: 'p1', piece: 'city', at: V(0, 0, 'N') });
  assert.equal(s.winner, 'p1');
});
