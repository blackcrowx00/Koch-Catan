import test from 'node:test';
import assert from 'node:assert/strict';
import { describe, flashes } from '../ui/describe.js';
import { createGame, applyAction } from '../engine/index.js';
import { BOARD, CARDS } from '../config.js';
import { die } from '../engine/rng.js';
import { moveTime } from '../engine/pace.js';

const nameOf = id => ({ a: 'Ann', b: 'Bob' })[id];
const seen = (events, me = 'a') => flashes(events, me, nameOf).map(f => f.text);

test('money in and out flashes for the player it belongs to', () => {
  const start = { type: 'start', playerId: 'a', amount: 200 };
  assert.deepEqual(seen([start]), ['You received $200 for passing Start']); assert.deepEqual(seen([start], 'b'), []);
  const rent = { type: 'rent', from: 'a', to: 'b', amount: 40, now: 40, pos: 39 };
  assert.deepEqual(seen([rent]), ['You paid $40 rent to Bob']); assert.deepEqual(seen([rent], 'b'), ['You received $40 rent from Ann']);
  const part = [{ ...rent, now: 0 }, { type: 'debtPaid', from: 'a', to: 'b', amount: 25 }];
  assert.deepEqual(seen(part), ['You paid $25 to Bob']); assert.deepEqual(seen(part, 'b'), ['You received $25 from Ann']);
  const gift = { type: 'cardCash', playerId: 'a', amount: -50, now: 50, to: 'b' };
  assert.deepEqual(seen([gift]), ['You paid $50 to Bob']); assert.deepEqual(seen([gift], 'b'), ['You received $50 from Ann']);
  assert.deepEqual(seen([{ type: 'pot', playerId: 'a', amount: 75 }, { type: 'fee', playerId: 'a', pos: 4, amount: 75, now: 75 }, { type: 'bought', playerId: 'a', pos: 1, amount: 60 }, { type: 'jailFee', playerId: 'a', amount: 50, now: 50 }]),
    ['You received $75 from the Dump', 'You paid $75 at Parking Lot', 'You paid $60 for Dollar Store', 'You paid $50 to leave jail']);
});
test('everyone sees where a piece landed', () => {
  const moved = { type: 'moved', playerId: 'a', from: 36, steps: 3, pos: 39 };
  assert.deepEqual(seen([moved]), ['You landed on The Cabin']); assert.deepEqual(seen([moved], 'b'), ['Ann landed on The Cabin']);
});
test('the list says who passed Start, who paid rent, and when it was only part of it', () => {
  assert.equal(describe({ type: 'start', playerId: 'a', amount: 200 }, nameOf), 'Ann passed Start and received $200.');
  assert.equal(describe({ type: 'rent', from: 'a', to: 'b', amount: 40, now: 40 }, nameOf), 'Ann paid Bob $40 rent.');
  assert.equal(describe({ type: 'rent', from: 'a', to: 'b', amount: 40, now: 10 }, nameOf), 'Ann owed Bob $40 rent and paid $10 so far.');
});
test('computer players wait for the piece to arrive, and a long walk goes faster', () => {
  assert.equal(moveTime([{ type: 'bought' }]), 0);
  assert.equal(moveTime([{ type: 'rolled' }, { type: 'moved', steps: 5 }]), 900 + 1000);
  assert.equal(moveTime([{ type: 'moved', steps: 39 }]), 2800);
});

// Everything the messages tell a player adds up to what their cash really did.
const told = (events, me) => flashes(events, me, nameOf).reduce((n, f) => n + (f.kind === 'land' ? 0 : (f.kind === 'in' ? 1 : -1) * Number(/\$(\d+)/.exec(f.text)[1])), 0);
function short(cash, target, over = {}) {
  const s = createGame({ players: [{ id: 'a' }, { id: 'b' }], seed: 7, rules: { pickPieces: false, rollFirst: false } });
  Object.assign(s, { owners: { 39: 'a' }, ...over });
  while (die(s.rng.seed, s.rng.count) + die(s.rng.seed, s.rng.count + 1) !== 3) s.rng.count++;
  s.players[0].cash = cash; s.players[0].pos = target - 3;
  return s;
}
const act = (s, type, more) => { const r = applyAction(s, { type, playerId: 'a', ...more }); assert.ok(!r.error, r.error?.message); return r; };
const fee = BOARD.findIndex(b => b.type === 'fee');
function check(s) {
  const one = act(s, 'roll'), two = act(one.state, 'mortgage', { pos: 39 }), all = [...one.events, ...two.events];
  assert.ok(one.state.players[0].cash < 0, 'could not pay in full');
  for (const [i, id] of ['a', 'b'].entries()) {
    assert.equal(told(all, id), two.state.players[i].cash - s.players[i].cash, id);
  }
}
test('a player who cannot pay in full is never told more than was really paid', () => {
  for (const kind of ['right', 'pay']) {
    const s = short(10, 3);
    const from = Object.keys(CARDS).find(n => CARDS[n].some(c => c[1] === kind)), i = CARDS[from].findIndex(c => c[1] === kind);
    const at = BOARD.findIndex((b, j) => b.deck === from && j > 2);
    s.players[0].pos = at - 3; s.decks[from] = [i, ...s.decks[from].filter(x => x !== i)];
    check(s);
  }
  check(short(10, fee));
});
test('a trade says how much money you got or gave', () => {
  const deal = { type: 'traded', from: 'a', to: 'b', cash: 300 };
  assert.deepEqual(seen([deal]), ['You paid $300 in the trade']); assert.deepEqual(seen([deal], 'b'), ['You received $300 in the trade']);
  assert.deepEqual(seen([{ ...deal, cash: 0 }]), []);
});
test('raising money with many sales at once is one line, not a screen full', () => {
  const sale = pos => ({ type: 'mortgaged', playerId: 'a', pos, amount: 30 });
  assert.equal(seen([sale(1), sale(3)]).length, 2);
  assert.deepEqual(seen([sale(1), sale(3), { type: 'soldBuilding', playerId: 'a', pos: 39, level: 1, amount: 100 }]), ['You received $160 by selling and mortgaging']);
  assert.deepEqual(seen([sale(1), sale(3), sale(6)], 'b'), []);
});
