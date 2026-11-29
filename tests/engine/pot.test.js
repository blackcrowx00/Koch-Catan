// Family rule: pot (docs/RULES.md "Family rule: pot", "Rolling a 7").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pendingActors, handLimit } from '../../shared/engine.js';
import { skipTurn, resolvePrompt } from '../../shared/admin.js';
import { handSize } from '../../shared/cards.js';
import { gameView } from '../../server/views.js';
import { mainGame, act, actEvents, rejects, forceDice, hand, put, setHand, V } from './helpers.js';

const POT = { rules: { modules: ['pot'] } };

/** p1 rolls a 7 and robs p2 on the ore 6 hex. p2 holds exactly one ore, so the stolen card is ore. */
function afterSteal(extra = {}) {
  let s = mainGame(3, POT);
  put(s, V(-1, 0, 'N'), 'p2');
  setHand(s, 'p2', { ore: 1 });
  Object.assign(s, extra);
  forceDice(s, [3, 4]);
  s = act(s, { type: 'rollDice', playerId: 'p1' });
  return act(s, { type: 'moveRobber', playerId: 'p1', hex: '-1,0', victimId: 'p2' });
}

test('pot: after a steal the thief must make the pot roll; nothing else happens first', () => {
  const s = afterSteal();
  assert.equal(s.turn.step, 'potRoll');
  assert.deepEqual(pendingActors(s), ['p1']);
  assert.equal(hand(s, 'p1').ore, 1);
  assert.equal(hand(s, 'p2').ore, 0);
  rejects(s, { type: 'potRoll', playerId: 'p2' }, 'NOT_YOUR_TURN');
  rejects(s, { type: 'endTurn', playerId: 'p1' }, 'WRONG_STEP');
  rejects(s, { type: 'build', playerId: 'p1', piece: 'road', at: 'x' }, 'WRONG_STEP');
  rejects(s, { type: 'bankTrade', playerId: 'p1', give: 'ore', get: 'wood' }, 'WRONG_STEP');
  rejects(s, { type: 'proposeTrade', playerId: 'p1', give: { ore: 1 }, get: { wood: 1 } }, 'WRONG_STEP');
});

test('pot: even pot roll, the thief keeps the stolen card', () => {
  let s = forceDice(afterSteal(), [2, 4]);
  const { state, events } = actEvents(s, { type: 'potRoll', playerId: 'p1' });
  assert.equal(hand(state, 'p1').ore, 1);
  assert.equal(handSize(state.pot), 0);
  const e = events.find((x) => x.type === 'potRolled');
  assert.deepEqual([e.sum, e.kept], [6, true]);
});

test('pot: odd pot roll, the card goes into the pot; the victim loses it either way', () => {
  const s = act(forceDice(afterSteal(), [2, 3]), { type: 'potRoll', playerId: 'p1' });
  assert.equal(hand(s, 'p1').ore, 0);
  assert.equal(hand(s, 'p2').ore, 0);
  assert.equal(s.pot.ore, 1);
});

test('pot: after the pot roll the turn ends immediately and the dice pass on', () => {
  const s = act(forceDice(afterSteal(), [2, 3]), { type: 'potRoll', playerId: 'p1' });
  assert.equal(s.turn.activePlayerId, 'p2');
  assert.equal(s.turn.step, 'roll');
});

test('pot: the pot roll does nothing else (no production, no 7, no payout)', () => {
  // A 7 on the pot roll: odd, so the card goes to the pot; no robber, no discards.
  let s = afterSteal();
  setHand(s, 'p3', { wood: 12 });
  put(s, V(2, 0, 'S'), 'p3', 'city'); // wood 8: would produce on an 8
  s = act(forceDice(s, [3, 4]), { type: 'potRoll', playerId: 'p1' });
  assert.equal(s.turn.step, 'roll');
  assert.equal(hand(s, 'p3').wood, 12);
  // Snake eyes on the pot roll: even, keeps the card; the pot is not paid out.
  s = afterSteal();
  s.pot = { wood: 0, brick: 0, sheep: 3, wheat: 0, ore: 0 };
  s = act(forceDice(s, [1, 1]), { type: 'potRoll', playerId: 'p1' });
  assert.equal(s.pot.sheep, 3);
  // An 8 on the pot roll: no production.
  s = afterSteal();
  put(s, V(2, 0, 'S'), 'p3', 'city');
  s = act(forceDice(s, [4, 4]), { type: 'potRoll', playerId: 'p1' });
  assert.equal(hand(s, 'p3').wood, 0);
});

test('pot: a 7 with no one to steal from still ends the turn right after the robber moves', () => {
  let s = mainGame(3, POT);
  forceDice(s, [3, 4]);
  s = act(s, { type: 'rollDice', playerId: 'p1' });
  const { state, events } = actEvents(s, { type: 'moveRobber', playerId: 'p1', hex: '1,0' });
  assert.equal(state.turn.activePlayerId, 'p2');
  assert.ok(!events.some((e) => e.type === 'potRolled'));
});

test('pot: discards still come before the robber, and the 7 still ends the turn', () => {
  let s = mainGame(3, POT);
  setHand(s, 'p1', { wood: 10 });
  forceDice(s, [3, 4]);
  s = act(s, { type: 'rollDice', playerId: 'p1' });
  assert.equal(s.turn.step, 'discard');
  s = act(s, { type: 'discard', playerId: 'p1', cards: { wood: 5 } });
  s = act(s, { type: 'moveRobber', playerId: 'p1', hex: '1,0' });
  assert.equal(s.turn.activePlayerId, 'p2');
});

test('pot: snake eyes on a regular turn roll takes the whole pot; 2s still produce', () => {
  let s = mainGame(3, POT);
  s.pot = { wood: 1, brick: 0, sheep: 2, wheat: 0, ore: 1 };
  put(s, V(0, -2, 'S'), 'p1'); // sheep 2/12 hex
  forceDice(s, [1, 1]);
  const { state, events } = actEvents(s, { type: 'rollDice', playerId: 'p1' });
  assert.deepEqual(hand(state, 'p1'), { wood: 1, brick: 0, sheep: 3, wheat: 0, ore: 1 });
  assert.equal(handSize(state.pot), 0);
  const paid = events.find((e) => e.type === 'potPaid');
  assert.equal(paid.count, 4);
  assert.deepEqual(paid.private.to, ['p1']);
  assert.equal(state.turn.step, 'main');
});

test('pot: snake eyes with an empty pot does nothing extra', () => {
  const s = forceDice(mainGame(3, POT), [1, 1]);
  const { events } = actEvents(s, { type: 'rollDice', playerId: 'p1' });
  assert.ok(!events.some((e) => e.type === 'potPaid'));
});

test('pot: other rolls never pay out the pot', () => {
  let s = mainGame(3, POT);
  s.pot = { wood: 2, brick: 0, sheep: 0, wheat: 0, ore: 0 };
  s = act(forceDice(s, [6, 6]), { type: 'rollDice', playerId: 'p1' });
  assert.equal(s.pot.wood, 2);
});

test('pot: pot cards count toward the hand limit like any other cards', () => {
  let s = mainGame(3, POT);
  setHand(s, 'p1', { wood: 8 });
  s.pot = { wood: 0, brick: 0, sheep: 2, wheat: 0, ore: 0 };
  s = act(forceDice(s, [1, 1]), { type: 'rollDice', playerId: 'p1' });
  assert.equal(handSize(hand(s, 'p1')), 10);
  assert.ok(handSize(hand(s, 'p1')) > handLimit(s, 'p1'));
});

test('pot: everyone sees the pot as a count only, never card types', () => {
  const s = afterSteal();
  const pot = act(forceDice(s, [2, 3]), { type: 'potRoll', playerId: 'p1' });
  for (const viewer of ['p1', 'p2', 'p3', null]) {
    const v = gameView(pot, viewer);
    assert.equal(v.pot, 1);
    assert.ok(!JSON.stringify(v).includes('"pot":{'), 'pot contents leaked');
  }
  // The stolen card waiting for the pot roll is hidden too.
  assert.ok(!JSON.stringify(gameView(s, 'p3').turn).includes('ore'));
});

test('pot: the pot-roll card type goes only to the thief and the victim', () => {
  const { events } = actEvents(forceDice(afterSteal(), [2, 3]), { type: 'potRoll', playerId: 'p1' });
  const e = events.find((x) => x.type === 'potRolled');
  assert.deepEqual(e.private.to, ['p1', 'p2']);
  assert.equal(e.card, undefined);
});

test('pot: the host can resolve a pending pot roll or skip the turn', () => {
  const s = afterSteal();
  const resolved = resolvePrompt(s, 'p1');
  assert.ok(!resolved.error);
  assert.equal(resolved.state.turn.activePlayerId, 'p2');
  const skipped = skipTurn(s);
  assert.ok(!skipped.error);
  assert.equal(skipped.state.turn.activePlayerId, 'p2');
  assert.equal(skipped.state.turn.step, 'roll');
});

test('pot: off by default; without it a 7 lets the turn go on', () => {
  let s = mainGame(3);
  forceDice(s, [3, 4]);
  s = act(s, { type: 'rollDice', playerId: 'p1' });
  s = act(s, { type: 'moveRobber', playerId: 'p1', hex: '1,0' });
  assert.equal(s.turn.step, 'main');
  rejects(s, { type: 'potRoll', playerId: 'p1' }, 'UNKNOWN_ACTION');
});
