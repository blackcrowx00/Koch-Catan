import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyAction } from '../../shared/engine.js';
import { mainGame, rolledGame, act, actEvents, rejects, forceDice, hand, put, setHand, V } from './helpers.js';

test('roll stores both dice, not only the sum', () => {
  const s = forceDice(mainGame(3), [2, 4]);
  const { state, events } = actEvents(s, { type: 'rollDice', playerId: 'p1' });
  assert.deepEqual(state.turn.dice, [2, 4]);
  assert.deepEqual(events[0], { type: 'rolled', playerId: 'p1', dice: [2, 4], sum: 6 });
});

test('only the active player rolls, and only once', () => {
  const s = forceDice(mainGame(3), [2, 4]);
  rejects(s, { type: 'rollDice', playerId: 'p2' }, 'NOT_YOUR_TURN');
  const after = act(s, { type: 'rollDice', playerId: 'p1' });
  rejects(after, { type: 'rollDice', playerId: 'p1' }, 'WRONG_STEP');
});

test('production: settlement gets 1, city gets 2, for each hex with the number', () => {
  const s = mainGame(3);
  put(s, V(-1, 0, 'N'), 'p1', 'settlement'); // ore 6 (-1,0)
  put(s, V(-2, 2, 'N'), 'p2', 'city');       // brick 6 (-2,2)
  put(s, V(0, 1, 'S'), 'p3', 'settlement');  // sheep 8, not 6
  forceDice(s, [3, 3]);
  const after = act(s, { type: 'rollDice', playerId: 'p1' });
  assert.equal(hand(after, 'p1').ore, 1);
  assert.equal(hand(after, 'p2').brick, 2);
  assert.deepEqual(hand(after, 'p3'), { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 });
  assert.equal(after.turn.step, 'main');
});

test('production: a building only gets the resource of the hex with the rolled number', () => {
  const s = mainGame(3);
  // V(-1,0,'SW') touches ore6 (-1,0), wheat11 (-2,0) and sheep10 (-2,1)
  put(s, V(-1, 0, 'SW'), 'p1', 'city');
  forceDice(s, [5, 6]);
  assert.equal(hand(act(s, { type: 'rollDice', playerId: 'p1' }), 'p1').wheat, 2);
});

test('production: the robber hex produces nothing', () => {
  const s = mainGame(3);
  put(s, V(-1, 0, 'N'), 'p1', 'settlement'); // ore 6
  put(s, V(-2, 2, 'N'), 'p2', 'settlement'); // brick 6
  s.board.robberHex = '-1,0';
  forceDice(s, [1, 5]);
  const after = act(s, { type: 'rollDice', playerId: 'p1' });
  assert.equal(hand(after, 'p1').ore, 0);
  assert.equal(hand(after, 'p2').brick, 1);
});

test('production: bank is unlimited', () => {
  const s = mainGame(3);
  setHand(s, 'p1', { ore: 500 });
  put(s, V(-1, 0, 'N'), 'p1', 'city');
  forceDice(s, [3, 3]);
  assert.equal(hand(act(s, { type: 'rollDice', playerId: 'p1' }), 'p1').ore, 502);
});

test('trade and build happen only after rolling', () => {
  const s = mainGame(3);
  setHand(s, 'p1', { wood: 4, brick: 4 });
  rejects(s, { type: 'build', playerId: 'p1', piece: 'road', at: 'x' }, 'WRONG_STEP');
  rejects(s, { type: 'bankTrade', playerId: 'p1', give: 'wood', get: 'ore' }, 'WRONG_STEP');
  rejects(s, { type: 'proposeTrade', playerId: 'p1', give: { wood: 1 }, get: { ore: 1 } }, 'WRONG_STEP');
  rejects(s, { type: 'endTurn', playerId: 'p1' }, 'WRONG_STEP');
});

test('end turn passes to the next player clockwise in turn order', () => {
  let s = rolledGame(3);
  s.turnOrder = ['p2', 'p3', 'p1'];
  s.turn.activePlayerId = 'p3';
  s = act(s, { type: 'endTurn', playerId: 'p3' });
  assert.equal(s.turn.activePlayerId, 'p1');
  assert.equal(s.turn.step, 'roll');
  assert.equal(s.turn.dice, null);
  s.turn.step = 'main';
  s = act(s, { type: 'endTurn', playerId: 'p1' });
  assert.equal(s.turn.activePlayerId, 'p2');
});

test('production: the shared 2/12 hex produces on a 2 and on a 12 (family rule)', () => {
  for (const dice of [[1, 1], [6, 6]]) {
    const s = mainGame(3);
    put(s, V(0, -2, 'S'), 'p1', 'city'); // sheep 2/12 at (0,-2)
    forceDice(s, dice);
    assert.equal(hand(act(s, { type: 'rollDice', playerId: 'p1' }), 'p1').sheep, 2, `roll ${dice}`);
  }
});

test('production: the 2/12 hex does not produce on other numbers', () => {
  const s = mainGame(3);
  put(s, V(0, -2, 'N'), 'p1');
  forceDice(s, [1, 2]);
  assert.equal(hand(act(s, { type: 'rollDice', playerId: 'p1' }), 'p1').sheep, 0);
});
