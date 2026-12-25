import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, applyAction, gameView, skipTurn, decide } from '../engine/index.js';
import { BOARD } from '../config.js';
import { spaceLabel, readForm, fillForm } from '../ui/index.js';
const game = () => createGame({ players: [{ id: 'a' }, { id: 'b' }], seed: 7, rules: { pickPieces: false, rollFirst: false } });
const types = s => gameView(s, 'a').prompt.choices.map(c => c.type);

test('a debtor whose water is mortgaged can declare bankruptcy', () => {
  const s = game(); Object.assign(s, { phase: 'end', owners: { 5: 'a' }, mortgaged: { 5: true } });
  s.players[0].cash = -10;
  assert.ok(types(s).includes('bankrupt'));
  assert.equal(applyAction(s, { type: 'bankrupt', playerId: 'a' }).state.winner, 'b');
});
test('owning a water does not spoil the win on points', () => {
  const s = game(); s.rules.rounds = 25; Object.assign(s, { turn: 1, round: 25, phase: 'end', owners: { 5: 'a' } });
  s.players[0].cash = 5000;
  assert.equal(applyAction(s, { type: 'endTurn', playerId: 'b' }).state.winner, 'a');
});
test('selling a $35 building pays whole dollars', () => {
  const s = game(); Object.assign(s, { owners: { 1: 'a', 3: 'a', 6: 'a', 8: 'a' }, levels: { 3: 1 } });
  assert.ok(gameView(s, 'a').prompt.manage.some(m => m.label === 'Ace Hardware: Sell Tent +$17'));
  assert.equal(applyAction(s, { type: 'sellBuilding', playerId: 'a', pos: 3 }).state.players[0].cash, 1517);
});
test('money a debtor can raise is counted in whole dollars', () => {
  const s = game(); Object.assign(s, { phase: 'end', owners: { 3: 'a' }, levels: { 3: 2 } });
  s.players[0].cash = -70; // two sales of $17 and a $35 mortgage make $69
  assert.ok(types(s).includes('bankrupt'));
  assert.equal(skipTurn(s).state.players[0].out, true);
});
test('the board shows mortgages and buildings before the price', () => {
  const v = { mortgaged: { 3: true }, levels: { 39: 2 } };
  assert.equal(spaceLabel(BOARD[3], 3, v), 'Mortgaged');
  assert.equal(spaceLabel(BOARD[39], 39, v), 'Camper');
  assert.equal(spaceLabel(BOARD[1], 1, v), '$60');
});
test('a half-filled trade offer survives a redraw', () => {
  const form = () => [{ type: 'checkbox', dataset: { give: '' }, value: '3', checked: false, id: '' }, { type: 'number', dataset: {}, value: '0', id: 'getc' }];
  const before = form(), after = form();
  before[0].checked = true; before[1].value = '125';
  const root = list => ({ querySelectorAll: () => list });
  fillForm(root(after), readForm(root(before)));
  assert.equal(after[0].checked, true); assert.equal(after[1].value, '125');
});
test('the view says who has dropped off', () => {
  assert.deepEqual(gameView(game(), 'a', new Set(['a'])).players.map(p => p.connected), [true, false]);
  assert.deepEqual(gameView(game(), 'a').players.map(p => p.connected), [true, true]);
});
test('an offer keeps only places, cash and cards', () => {
  const s = game(); s.owners = { 1: 'a' };
  const t = applyAction(s, { type: 'propose', playerId: 'a', to: 'b', give: { places: [1], cash: 0, cards: 0, junk: 'x' }, get: { places: [], cash: 5, cards: 0, more: {} } }).state;
  for (const side of [t.trade.give, t.trade.get]) assert.deepEqual(Object.keys(side), ['places', 'cash', 'cards']);
});
test('computer players bid, build, and offer for a missing place once a round', () => {
  const auction = game(); Object.assign(auction, { phase: 'auction', auction: { pos: 39, bid: 0, leader: null, turn: 'a', in: ['a', 'b'] } });
  assert.equal(decide(gameView(auction, 'a'), 'a').type, 'bid');
  const full = game(); full.owners = { 36: 'a', 37: 'a', 38: 'a', 39: 'a' };
  assert.equal(decide(gameView(full, 'a'), 'a').type, 'build');
  const near = game(); near.owners = { 6: 'a', 8: 'a', 9: 'b' };
  const ask = decide(gameView(near, 'a'), 'a');
  assert.equal(ask.type, 'propose');
  const asked = applyAction(near, ask).state;
  assert.equal(decide(gameView(asked, 'b'), 'b').type, 'accept');
  const no = applyAction(asked, { type: 'reject', playerId: 'b' }).state;
  assert.equal(decide(gameView(no, 'a'), 'a').type, 'roll');
});
test('a computer player wants double to complete someone else’s set', () => {
  const s = game(); s.owners = { 6: 'a', 8: 'a', 9: 'b' };
  const reply = cash => decide(gameView(applyAction(s, { type: 'propose', playerId: 'a', to: 'b', give: { places: [], cash, cards: 0 }, get: { places: [9], cash: 0, cards: 0 } }).state, 'b'), 'b').type;
  assert.equal(reply(150), 'reject');
  assert.equal(reply(220), 'accept');
});
const ask = (s, give, get, from = 'a', to = 'b') => {
  const side = o => ({ places: [], cash: 0, cards: 0, ...o });
  const r = applyAction(s, { type: 'propose', playerId: from, to, give: side(give), get: side(get) });
  assert.ok(r.state, r.error?.message);
  return decide(gameView(r.state, to), to).type;
};
test('a computer player pays less for a mortgaged place', () => {
  const s = game(); s.owners = { 39: 'a' }; s.mortgaged = { 39: true };
  assert.equal(ask(s, { places: [39] }, { cash: 400 }), 'reject');
  assert.equal(ask(s, { places: [39] }, { cash: 180 }), 'accept'); // $400 less $220 to buy it back
});
test('a computer player charges double when several places complete a set together', () => {
  const s = game(); s.owners = { 9: 'a', 6: 'b', 8: 'b' };
  assert.equal(ask(s, { cash: 250 }, { places: [6, 8] }), 'reject');
  assert.equal(ask(s, { cash: 500 }, { places: [6, 8] }), 'accept');
});
test('a computer player takes its offer back when nobody answers', () => {
  const near = game(); near.owners = { 6: 'a', 8: 'a', 9: 'b' };
  const s = applyAction(near, decide(gameView(near, 'a'), 'a')).state, memo = {}, wait = s.rules.offerWaitMs;
  assert.equal(decide(gameView(s, 'a'), 'a', memo, 1000), null);
  assert.equal(decide(gameView(s, 'a'), 'a', memo, 999 + wait), null);
  const back = decide(gameView(s, 'a'), 'a', memo, 1000 + wait);
  assert.deepEqual(back, { type: 'reject', playerId: 'a' });
  const t = applyAction(s, back).state;
  assert.equal(t.trade, null);
  assert.equal(decide(gameView(t, 'a'), 'a', memo, 2000 + wait).type, 'roll');
  assert.equal(memo.offerSince, null);
});
test('the end of the game shows what everyone still playing is worth', () => {
  const s = game(); s.rules.rounds = 25; Object.assign(s, { turn: 1, round: 25, phase: 'end', owners: { 39: 'a', 5: 'b' }, mortgaged: { 5: true } });
  const r = applyAction(s, { type: 'endTurn', playerId: 'b' }).state;
  assert.deepEqual(r.totals, { a: 1900, b: 1600 });
  assert.equal(r.winner, 'a');
});
