// Game stats for the end-of-game recap. Public information only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameView } from '../../shared/views.js';
import { mainGame, rolledGame, act, forceDice, put, setHand, V } from './helpers.js';

test('stats: every new game starts with empty stats', () => {
  const s = mainGame(3);
  assert.deepEqual(s.stats.rolls, { 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0 });
  assert.deepEqual(s.stats.produced, {});
});

test('stats: regular turn rolls are counted by total', () => {
  let s = forceDice(mainGame(3), [3, 3]);
  s = act(s, { type: 'rollDice', playerId: 'p1' });
  assert.equal(s.stats.rolls[6], 1);
  s = act(s, { type: 'endTurn', playerId: 'p1' });
  s = act(forceDice(s, [1, 5]), { type: 'rollDice', playerId: 'p2' });
  assert.equal(s.stats.rolls[6], 2);
});

test('stats: cards from production are counted per player and resource', () => {
  let s = mainGame(3);
  put(s, V(-1, 0, 'N'), 'p1', 'city'); // ore 6
  s = act(forceDice(s, [3, 3]), { type: 'rollDice', playerId: 'p1' });
  assert.deepEqual(s.stats.produced.p1, { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 2 });
});

test('stats: robber moves, steals, and discards are counted (no card types)', () => {
  let s = mainGame(3);
  setHand(s, 'p1', { wood: 10 });
  put(s, V(-1, 0, 'N'), 'p2');
  setHand(s, 'p2', { ore: 1 });
  s = act(forceDice(s, [3, 4]), { type: 'rollDice', playerId: 'p1' });
  s = act(s, { type: 'discard', playerId: 'p1', cards: { wood: 5 } });
  s = act(s, { type: 'moveRobber', playerId: 'p1', hex: '-1,0', victimId: 'p2' });
  assert.equal(s.stats.rolls[7], 1);
  assert.equal(s.stats.discarded.p1, 5);
  assert.equal(s.stats.robberMoves.p1, 1);
  assert.equal(s.stats.stole.p1, 1);
  assert.equal(s.stats.robbed.p2, 1);
});

test('stats: player trades count for both sides; bank trades per player', () => {
  let s = setHand(setHand(rolledGame(3), 'p1', { wood: 8 }), 'p2', { ore: 2 });
  s = act(s, { type: 'proposeTrade', playerId: 'p1', give: { wood: 1 }, get: { ore: 1 } });
  s = act(s, { type: 'respondTrade', playerId: 'p2', offerId: s.turn.offers[0].id, response: 'accept' });
  s = act(s, { type: 'bankTrade', playerId: 'p1', give: 'wood', get: 'brick' });
  assert.equal(s.stats.trades.p1, 1);
  assert.equal(s.stats.trades.p2, 1);
  assert.equal(s.stats.bankTrades.p1, 1);
});

test('stats: pot rolls and turn-order rolls are not counted as turn rolls', () => {
  let s = mainGame(3, { rules: { modules: ['pot'] } });
  put(s, V(-1, 0, 'N'), 'p2');
  setHand(s, 'p2', { ore: 1 });
  s = act(forceDice(s, [3, 4]), { type: 'rollDice', playerId: 'p1' });
  s = act(s, { type: 'moveRobber', playerId: 'p1', hex: '-1,0', victimId: 'p2' });
  s = act(forceDice(s, [2, 3]), { type: 'potRoll', playerId: 'p1' });
  assert.equal(Object.values(s.stats.rolls).reduce((a, b) => a + b, 0), 1);
  assert.equal(s.stats.toPot.p1, 1);
});

test('stats: snake eyes pot payouts are counted', () => {
  let s = mainGame(3, { rules: { modules: ['pot'] } });
  s.pot = { wood: 2, brick: 0, sheep: 1, wheat: 0, ore: 0 };
  s = act(forceDice(s, [1, 1]), { type: 'rollDice', playerId: 'p1' });
  assert.equal(s.stats.potWon.p1, 3);
});

test('stats: sent to every player (all public), with no private card types', () => {
  let s = mainGame(3);
  put(s, V(-1, 0, 'N'), 'p2');
  setHand(s, 'p2', { ore: 1 });
  s = act(forceDice(s, [3, 4]), { type: 'rollDice', playerId: 'p1' });
  s = act(s, { type: 'moveRobber', playerId: 'p1', hex: '-1,0', victimId: 'p2' });
  for (const viewer of ['p1', 'p2', 'p3', null]) {
    const v = gameView(s, viewer);
    assert.deepEqual(v.stats, s.stats);
    assert.ok(!JSON.stringify(v.stats).includes('ore'), 'stolen card type leaked into stats');
  }
});

test('stats: games saved before stats existed still work', () => {
  let s = mainGame(3);
  delete s.stats;
  s = act(forceDice(s, [3, 3]), { type: 'rollDice', playerId: 'p1' });
  assert.equal(s.stats.rolls[6], 1);
});
