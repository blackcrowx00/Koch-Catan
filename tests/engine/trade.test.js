import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tradeRatio } from '../../shared/engine.js';
import { rolledGame, mainGame, act, actEvents, rejects, hand, put, setHand, V } from './helpers.js';

const H = (cards) => ({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0, ...cards });

function game() {
  const s = rolledGame(3);
  setHand(s, 'p1', { wood: 8, brick: 3 });
  setHand(s, 'p2', { ore: 3, sheep: 2 });
  setHand(s, 'p3', { wheat: 2 });
  return s;
}

test('bank: 4:1', () => {
  const s = act(game(), { type: 'bankTrade', playerId: 'p1', give: 'wood', get: 'ore' });
  assert.deepEqual(hand(s, 'p1'), H({ wood: 4, brick: 3, ore: 1 }));
  const twice = act(game(), { type: 'bankTrade', playerId: 'p1', give: 'wood', get: 'ore', count: 2 });
  assert.deepEqual(hand(twice, 'p1'), H({ brick: 3, ore: 2 }));
  rejects(game(), { type: 'bankTrade', playerId: 'p1', give: 'brick', get: 'ore' }, 'CANT_AFFORD');
  rejects(game(), { type: 'bankTrade', playerId: 'p1', give: 'wood', get: 'wood' }, 'SAME_RESOURCE');
  rejects(game(), { type: 'bankTrade', playerId: 'p1', give: 'gold', get: 'ore' }, 'BAD_RESOURCE');
  rejects(game(), { type: 'bankTrade', playerId: 'p1', give: 'wood', get: 'ore', count: 0 }, 'BAD_COUNT');
});

test('ports: 3:1 for any resource with a building on a 3:1 port vertex', () => {
  const s = game();
  put(s, V(-2, 0, 'NW'), 'p1'); // 3:1 port at (-2,0) NW side
  assert.equal(tradeRatio(s, 'p1', 'wood'), 3);
  assert.equal(tradeRatio(s, 'p1', 'brick'), 3);
  const after = act(s, { type: 'bankTrade', playerId: 'p1', give: 'brick', get: 'ore' });
  assert.deepEqual(hand(after, 'p1'), H({ wood: 8, ore: 1 }));
});

test('ports: 2:1 only for that resource', () => {
  const s = game();
  put(s, V(-2, 2, 'SE'), 'p1', 'city'); // wood 2:1 at (-2,2) SE side
  assert.equal(tradeRatio(s, 'p1', 'wood'), 2);
  assert.equal(tradeRatio(s, 'p1', 'brick'), 4);
  const after = act(s, { type: 'bankTrade', playerId: 'p1', give: 'wood', get: 'ore', count: 4 });
  assert.deepEqual(hand(after, 'p1'), H({ brick: 3, ore: 4 }));
});

test("ports: someone else's building on the port does not help you", () => {
  const s = game();
  put(s, V(-2, 0, 'NW'), 'p2');
  assert.equal(tradeRatio(s, 'p1', 'wood'), 4);
});

test('bank and ports: active player only, after rolling', () => {
  rejects(game(), { type: 'bankTrade', playerId: 'p2', give: 'ore', get: 'wood' }, 'NOT_YOUR_TURN');
  const s = mainGame(3);
  setHand(s, 'p1', { wood: 4 });
  rejects(s, { type: 'bankTrade', playerId: 'p1', give: 'wood', get: 'ore' }, 'WRONG_STEP');
});

test('player trade: active player offers, another player accepts, cards swap', () => {
  let s = act(game(), { type: 'proposeTrade', playerId: 'p1', give: { wood: 2 }, get: { ore: 1 } });
  const offerId = s.turn.offers[0].id;
  s = act(s, { type: 'respondTrade', playerId: 'p2', offerId, response: 'accept' });
  assert.deepEqual(hand(s, 'p1'), H({ wood: 6, brick: 3, ore: 1 }));
  assert.deepEqual(hand(s, 'p2'), H({ wood: 2, ore: 2, sheep: 2 }));
  assert.equal(s.turn.offers.length, 0);
});

test('player trade: several offers open at once', () => {
  let s = act(game(), { type: 'proposeTrade', playerId: 'p1', give: { wood: 1 }, get: { ore: 1 } });
  s = act(s, { type: 'proposeTrade', playerId: 'p1', give: { wood: 1 }, get: { wheat: 1 } });
  assert.equal(s.turn.offers.length, 2);
  s = act(s, { type: 'respondTrade', playerId: 'p3', offerId: s.turn.offers[1].id, response: 'accept' });
  assert.equal(s.turn.offers.length, 1);
  s = act(s, { type: 'respondTrade', playerId: 'p2', offerId: s.turn.offers[0].id, response: 'accept' });
  assert.deepEqual(hand(s, 'p1'), H({ wood: 6, brick: 3, ore: 1, wheat: 1 }));
});

test('player trade: no gifts; each side gives at least 1 card', () => {
  rejects(game(), { type: 'proposeTrade', playerId: 'p1', give: { wood: 1 }, get: {} }, 'NO_GIFTS');
  rejects(game(), { type: 'proposeTrade', playerId: 'p1', give: {}, get: { ore: 1 } }, 'NO_GIFTS');
});

test('player trade: no trading a resource for the same resource', () => {
  rejects(game(), { type: 'proposeTrade', playerId: 'p1', give: { wood: 2 }, get: { wood: 1 } }, 'SAME_RESOURCE');
  rejects(game(), { type: 'proposeTrade', playerId: 'p1', give: { wood: 2, brick: 1 }, get: { ore: 1, brick: 1 } }, 'SAME_RESOURCE');
});

test('player trade: you must hold what you offer; acceptor must hold what is asked', () => {
  rejects(game(), { type: 'proposeTrade', playerId: 'p1', give: { ore: 1 }, get: { wood: 1 } }, 'MISSING_CARDS');
  const s = act(game(), { type: 'proposeTrade', playerId: 'p1', give: { wood: 1 }, get: { ore: 1 } });
  rejects(s, { type: 'respondTrade', playerId: 'p3', offerId: s.turn.offers[0].id, response: 'accept' }, 'MISSING_CARDS');
});

test('player trade: only the active player proposes, only after rolling', () => {
  rejects(game(), { type: 'proposeTrade', playerId: 'p2', give: { ore: 1 }, get: { wood: 1 } }, 'NOT_YOUR_TURN');
  const s = mainGame(3);
  setHand(s, 'p1', { wood: 1 });
  rejects(s, { type: 'proposeTrade', playerId: 'p1', give: { wood: 1 }, get: { ore: 1 } }, 'WRONG_STEP');
});

test('player trade: decline leaves an open offer for others', () => {
  let s = act(game(), { type: 'proposeTrade', playerId: 'p1', give: { wood: 1 }, get: { ore: 1 } });
  const id = s.turn.offers[0].id;
  s = act(s, { type: 'respondTrade', playerId: 'p3', offerId: id, response: 'decline' });
  assert.deepEqual(s.turn.offers[0].declinedBy, ['p3']);
  act(s, { type: 'respondTrade', playerId: 'p2', offerId: id, response: 'accept' });
});

test('player trade: an offer to one player can only be taken by that player', () => {
  const s = act(game(), { type: 'proposeTrade', playerId: 'p1', give: { wood: 1 }, get: { wheat: 1 }, to: 'p3' });
  const id = s.turn.offers[0].id;
  rejects(s, { type: 'respondTrade', playerId: 'p2', offerId: id, response: 'accept' }, 'NOT_FOR_YOU');
  act(s, { type: 'respondTrade', playerId: 'p3', offerId: id, response: 'accept' });
});

test('player trade: a counter goes only to the active player', () => {
  let s = act(game(), { type: 'proposeTrade', playerId: 'p1', give: { wood: 1 }, get: { ore: 1 } });
  const id = s.turn.offers[0].id;
  s = act(s, { type: 'respondTrade', playerId: 'p2', offerId: id, response: 'counter', give: { ore: 1 }, get: { wood: 3 } });
  const counter = s.turn.offers.find((o) => o.counterOf === id);
  assert.equal(counter.from, 'p2');
  assert.equal(counter.to, 'p1');
  // p3 can't take p2's counter: non-active players can't trade with each other
  rejects(s, { type: 'respondTrade', playerId: 'p3', offerId: counter.id, response: 'accept' }, 'NOT_FOR_YOU');
  // p2 can't accept their own counter
  rejects(s, { type: 'respondTrade', playerId: 'p2', offerId: counter.id, response: 'accept' }, 'NOT_FOR_YOU');
  s = act(s, { type: 'respondTrade', playerId: 'p1', offerId: counter.id, response: 'accept' });
  assert.deepEqual(hand(s, 'p1'), H({ wood: 5, brick: 3, ore: 1 }));
  assert.deepEqual(hand(s, 'p2'), H({ wood: 3, ore: 2, sheep: 2 }));
});

test('player trade: counters follow the same rules (no gifts, no same resource, must hold cards)', () => {
  const s = act(game(), { type: 'proposeTrade', playerId: 'p1', give: { wood: 1 }, get: { ore: 1 } });
  const id = s.turn.offers[0].id;
  rejects(s, { type: 'respondTrade', playerId: 'p2', offerId: id, response: 'counter', give: {}, get: { wood: 1 } }, 'NO_GIFTS');
  rejects(s, { type: 'respondTrade', playerId: 'p2', offerId: id, response: 'counter', give: { ore: 1 }, get: { ore: 1 } }, 'SAME_RESOURCE');
  rejects(s, { type: 'respondTrade', playerId: 'p2', offerId: id, response: 'counter', give: { wheat: 1 }, get: { wood: 1 } }, 'MISSING_CARDS');
});

test('player trade: the active player cannot counter; they make a new offer', () => {
  let s = act(game(), { type: 'proposeTrade', playerId: 'p1', give: { wood: 1 }, get: { ore: 1 } });
  s = act(s, { type: 'respondTrade', playerId: 'p2', offerId: s.turn.offers[0].id, response: 'counter', give: { ore: 1 }, get: { wood: 2 } });
  rejects(s, { type: 'respondTrade', playerId: 'p1', offerId: s.turn.offers[1].id, response: 'counter', give: { wood: 1 }, get: { ore: 1 } }, 'NOT_ALLOWED');
});

test('player trade: proposer can cancel their own offer', () => {
  let s = act(game(), { type: 'proposeTrade', playerId: 'p1', give: { wood: 1 }, get: { ore: 1 } });
  const id = s.turn.offers[0].id;
  rejects(s, { type: 'cancelTrade', playerId: 'p2', offerId: id }, 'NOT_YOURS');
  s = act(s, { type: 'cancelTrade', playerId: 'p1', offerId: id });
  assert.equal(s.turn.offers.length, 0);
  rejects(s, { type: 'respondTrade', playerId: 'p2', offerId: id, response: 'accept' }, 'NO_OFFER');
});

test('player trade: all open offers clear at the end of the turn', () => {
  let s = act(game(), { type: 'proposeTrade', playerId: 'p1', give: { wood: 1 }, get: { ore: 1 } });
  s = act(s, { type: 'proposeTrade', playerId: 'p1', give: { brick: 1 }, get: { wheat: 1 } });
  const { state, events } = actEvents(s, { type: 'endTurn', playerId: 'p1' });
  assert.equal(state.turn.offers.length, 0);
  assert.equal(events[0].offersCleared, 2);
});

test('player trade: an offer fails if the proposer no longer has the cards', () => {
  let s = act(game(), { type: 'proposeTrade', playerId: 'p1', give: { wood: 8 }, get: { ore: 1 } });
  s = act(s, { type: 'bankTrade', playerId: 'p1', give: 'wood', get: 'sheep' });
  rejects(s, { type: 'respondTrade', playerId: 'p2', offerId: s.turn.offers[0].id, response: 'accept' }, 'MISSING_CARDS');
});

test('player trade: bad responses and bad targets are rejected', () => {
  const s = act(game(), { type: 'proposeTrade', playerId: 'p1', give: { wood: 1 }, get: { ore: 1 } });
  rejects(s, { type: 'respondTrade', playerId: 'p2', offerId: s.turn.offers[0].id, response: 'maybe' }, 'BAD_RESPONSE');
  rejects(game(), { type: 'proposeTrade', playerId: 'p1', give: { wood: 1 }, get: { ore: 1 }, to: 'p1' }, 'BAD_TARGET');
  rejects(game(), { type: 'proposeTrade', playerId: 'p1', give: { wood: 1 }, get: { ore: 1 }, to: 'zz' }, 'BAD_TARGET');
  rejects(game(), { type: 'proposeTrade', playerId: 'p1', give: { wood: -1 }, get: { ore: 1 } }, 'BAD_CARDS');
  rejects(game(), { type: 'proposeTrade', playerId: 'p1', give: 'wood', get: { ore: 1 } }, 'BAD_CARDS');
});

test('player trade: an offer closes once everyone it went to has declined', () => {
  let s = act(game(), { type: 'proposeTrade', playerId: 'p1', give: { wood: 1 }, get: { ore: 1 } });
  const id = s.turn.offers[0].id;
  s = act(s, { type: 'respondTrade', playerId: 'p2', offerId: id, response: 'decline' });
  assert.equal(s.turn.offers.length, 1);
  const { state, events } = actEvents(s, { type: 'respondTrade', playerId: 'p3', offerId: id, response: 'decline' });
  assert.equal(state.turn.offers.length, 0);
  assert.equal(events[0].closed, true);
});

test('player trade: a declined counter closes it', () => {
  let s = act(game(), { type: 'proposeTrade', playerId: 'p1', give: { wood: 1 }, get: { ore: 1 } });
  s = act(s, { type: 'respondTrade', playerId: 'p2', offerId: s.turn.offers[0].id, response: 'counter', give: { ore: 1 }, get: { wood: 2 } });
  const counter = s.turn.offers.find((o) => o.counterOf);
  s = act(s, { type: 'respondTrade', playerId: 'p1', offerId: counter.id, response: 'decline' });
  assert.ok(!s.turn.offers.some((o) => o.id === counter.id));
});
