import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kickPlayer, skipTurn, resolvePrompt } from '../../shared/admin.js';
import { applyAction, pendingActors, victoryPoints } from '../../shared/engine.js';
import { handSize } from '../../shared/cards.js';
import { newGame, mainGame, rolledGame, act, rejects, forceDice, put, road, setHand, hand, V, E } from './helpers.js';

const ok = (res) => { assert.ok(!res.error, res.error && res.error.code); return res.state; };

test('resolve prompt: discard picks random cards of the right count', () => {
  let s = mainGame(3);
  setHand(s, 'p2', { wood: 6, ore: 6 });
  forceDice(s, [3, 4]);
  s = act(s, { type: 'rollDice', playerId: 'p1' });
  s = ok(resolvePrompt(s, 'p2'));
  assert.equal(handSize(hand(s, 'p2')), 6);
  assert.equal(s.turn.step, 'robber');
});

test('resolve prompt: robber moves to a legal hex and steals if it can', () => {
  let s = mainGame(3);
  put(s, V(-1, 0, 'N'), 'p2');
  setHand(s, 'p2', { ore: 1 });
  forceDice(s, [3, 4]);
  s = act(s, { type: 'rollDice', playerId: 'p1' });
  s = ok(resolvePrompt(s, 'p1'));
  assert.equal(s.turn.step, 'main');
  assert.notEqual(s.board.robberHex, '0,0');
});

test('resolve prompt: setup placement and order roll', () => {
  let s = newGame(3);
  s = ok(resolvePrompt(s, 'p2'));
  assert.ok(!s.orderRoll.pending.includes('p2'));
  s = ok(resolvePrompt(s, 'p1'));
  s = ok(resolvePrompt(s, 'p3'));
  if (s.phase === 'setup') {
    const who = pendingActors(s)[0];
    s = ok(resolvePrompt(s, who));
    s = ok(resolvePrompt(s, who));
    assert.equal(Object.values(s.board.roads).filter((o) => o === who).length, 1);
  }
});

test('resolve prompt: nothing pending is an error', () => {
  const res = resolvePrompt(rolledGame(3), 'p2');
  assert.equal(res.error.code, 'NO_PROMPT');
});

test('resolve prompt: same seed gives the same choice', () => {
  const s = mainGame(3);
  setHand(s, 'p2', { wood: 3, ore: 3, wheat: 3, sheep: 3 });
  forceDice(s, [3, 4]);
  const rolled = act(s, { type: 'rollDice', playerId: 'p1' });
  assert.deepEqual(resolvePrompt(rolled, 'p2').state, resolvePrompt(rolled, 'p2').state);
});

test('skip turn: before rolling, the turn just passes', () => {
  const s = ok(skipTurn(mainGame(3)));
  assert.equal(s.turn.activePlayerId, 'p2');
  assert.equal(s.turn.step, 'roll');
});

test('skip turn: resolves discards and the robber first, then ends the turn', () => {
  let s = mainGame(3);
  setHand(s, 'p1', { wood: 10 });
  setHand(s, 'p3', { ore: 12 });
  forceDice(s, [3, 4]);
  s = act(s, { type: 'rollDice', playerId: 'p1' });
  const before = s.board.robberHex;
  s = ok(skipTurn(s));
  assert.equal(handSize(hand(s, 'p1')), 5);
  assert.equal(handSize(hand(s, 'p3')), 6);
  assert.notEqual(s.board.robberHex, before);
  assert.equal(s.turn.activePlayerId, 'p2');
});

test('skip turn: after rolling, ends the turn and clears offers', () => {
  let s = setHand(rolledGame(3), 'p1', { wood: 2 });
  s = act(s, { type: 'proposeTrade', playerId: 'p1', give: { wood: 1 }, get: { ore: 1 } });
  s = ok(skipTurn(s));
  assert.equal(s.turn.activePlayerId, 'p2');
  assert.equal(s.turn.offers.length, 0);
});

test('skip turn: in setup, places the current player\'s settlement and road', () => {
  let s = newGame(3);
  for (const p of ['p1', 'p2', 'p3']) s = ok(resolvePrompt(s, p));
  while (s.phase === 'orderRoll') s = ok(resolvePrompt(s, s.orderRoll.pending[0]));
  const who = pendingActors(s)[0];
  s = ok(skipTurn(s));
  assert.equal(Object.values(s.board.buildings).filter((b) => b.owner === who).length, 1);
  assert.notEqual(pendingActors(s)[0], who);
});

test('kick: removes from turn order, empties hand, keeps pieces, blocks actions', () => {
  let s = rolledGame(3);
  setHand(s, 'p2', { wood: 3 });
  put(s, V(0, 0, 'N'), 'p2');
  road(s, E(0, 0, 'NE'), 'p2');
  s = ok(kickPlayer(s, 'p2'));
  assert.deepEqual(s.turnOrder, ['p1', 'p3']);
  assert.equal(handSize(hand(s, 'p2')), 0);
  assert.equal(s.board.buildings[V(0, 0, 'N')].owner, 'p2');
  assert.equal(s.board.roads[E(0, 0, 'NE')], 'p2');
  rejects(s, { type: 'endTurn', playerId: 'p2' }, 'KICKED');
  s = act(s, { type: 'endTurn', playerId: 'p1' });
  assert.equal(s.turn.activePlayerId, 'p3');
  assert.equal(kickPlayer(s, 'p2').error.code, 'ALREADY_KICKED');
});

test('kick: the active player\'s turn is skipped first', () => {
  const s = ok(kickPlayer(mainGame(3), 'p1'));
  assert.equal(s.turn.activePlayerId, 'p2');
  assert.deepEqual(s.turnOrder, ['p2', 'p3']);
});

test('kick: pending discard is dropped; robber step follows', () => {
  let s = mainGame(3);
  setHand(s, 'p2', { wood: 12 });
  forceDice(s, [3, 4]);
  s = act(s, { type: 'rollDice', playerId: 'p1' });
  s = ok(kickPlayer(s, 'p2'));
  assert.equal(s.turn.step, 'robber');
});

test('kick: their offers go away; robber ignores their buildings; they lose Longest Road', () => {
  let s = setHand(rolledGame(3), 'p1', { wood: 2 });
  s = act(s, { type: 'proposeTrade', playerId: 'p1', give: { wood: 1 }, get: { ore: 1 }, to: 'p2' });
  for (const side of ['NE', 'E', 'SE', 'SW', 'W']) road(s, E(0, 0, side), 'p2');
  s.awards.longestRoad = 'p2';
  put(s, V(-2, 2, 'S'), 'p2');
  s = ok(kickPlayer(s, 'p2'));
  assert.equal(s.turn.offers.length, 0);
  assert.equal(s.awards.longestRoad, null);
  assert.equal(victoryPoints(s, 'p2'), 1);
});

test('kick: during the order roll and during setup', () => {
  let s = newGame(3);
  s = ok(kickPlayer(s, 'p3'));
  s = act(s, { type: 'rollForOrder', playerId: 'p1' });
  while (s.phase === 'orderRoll') s = ok(resolvePrompt(s, s.orderRoll.pending[0]));
  assert.equal(s.turnOrder.length, 2);
  assert.equal(s.setup.order.length, 4);

  const who = pendingActors(s)[0];
  s = ok(kickPlayer(s, who));
  assert.equal(s.setup.order.filter((id) => id === who).length, 0);
  while (s.phase === 'setup') s = ok(resolvePrompt(s, pendingActors(s)[0]));
  assert.equal(s.phase, 'main');
});

test('admin functions never change their input', () => {
  const s = mainGame(3);
  const before = JSON.stringify(s);
  kickPlayer(s, 'p2'); skipTurn(s); resolvePrompt(s, 'p1');
  assert.equal(JSON.stringify(s), before);
});

test('admin changes bump the version', () => {
  const s = mainGame(3);
  assert.ok(ok(skipTurn(s)).version > s.version);
  assert.ok(ok(kickPlayer(s, 'p3')).version > s.version);
});
