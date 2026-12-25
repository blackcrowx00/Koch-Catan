import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, applyAction, gameView, skipTurn } from '../engine/index.js';
const game = () => createGame({ players: [{ id: 'a' }, { id: 'b' }], seed: 7, rules: { pickPieces: false, rollFirst: false } });
const go = (s, type, x, playerId = 'a') => applyAction(s, { type, playerId, ...x });
const set = () => Object.assign(game(), { owners: { 36: 'a', 37: 'a', 38: 'a', 39: 'a' } });

test('rules 14-16: build needs the full set, evenly', () => {
  const one = game(); one.owners = { 36: 'a' };
  assert.ok(go(one, 'build', { pos: 36 }).error);
  const s = go(set(), 'build', { pos: 36 }).state;
  assert.equal(s.players[0].cash, 1330);
  assert.ok(go(s, 'build', { pos: 36 }).error);
});
test('rule 17: sell for half', () => { const s = set(); s.levels = { 36: 1 }; assert.equal(go(s, 'sellBuilding', { pos: 36 }).state.players[0].cash, 1585); });
test('rules 18-19: trade on the other player’s turn', () => {
  const s = game(); s.owners = { 1: 'b' };
  const t = go(s, 'propose', { to: 'a', give: { places: [1], cash: 0, cards: 0 }, get: { places: [], cash: 100, cards: 0 } }, 'b').state;
  const r = go(t, 'accept').state;
  assert.equal(r.owners[1], 'a'); assert.equal(r.players[1].cash, 1600);
});
test('rule 27: mortgage and buy back', () => {
  const s = go(set(), 'mortgage', { pos: 39 }).state;
  assert.equal(s.players[0].cash, 1700);
  assert.equal(go(s, 'unmortgage', { pos: 39 }).state.players[0].cash, 1480);
});
test('rule 28: debt blocks the turn; bankruptcy pays the creditor what exists', () => {
  const s = game(); Object.assign(s, { phase: 'end', debts: [{ to: 'b', amount: 100 }], owners: { 1: 'a' } });
  s.players[0].cash = -100; s.players[1].cash = 2000;
  assert.ok(go(s, 'endTurn').error);
  const r = go(s, 'bankrupt').state;
  assert.equal(r.winner, 'b'); assert.equal(r.owners[1], 'b'); assert.equal(r.players[1].cash, 2030); // $30 from mortgaging the place first
  assert.equal(r.mortgaged[1], true);
  const rich = game(); rich.phase = 'end'; rich.owners = { 39: 'a' }; rich.players[0].cash = -50;
  assert.equal(skipTurn(rich).state.players[0].cash, 150);
});
test('rule 30: everyone votes to end', () => {
  const s = go(game(), 'voteEnd').state;
  assert.equal(s.phase, 'roll'); assert.equal(go(s, 'voteEnd', {}, 'b').state.phase, 'ended');
  assert.equal(gameView(s, null).prompt, null);
});
