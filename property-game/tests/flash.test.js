import test from 'node:test';
import assert from 'node:assert/strict';
import { describe, flashes } from '../ui/describe.js';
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
  const gift = { type: 'cardCash', playerId: 'a', amount: -50, to: 'b' };
  assert.deepEqual(seen([gift]), ['You paid $50 to Bob']); assert.deepEqual(seen([gift], 'b'), ['You received $50 from Ann']);
  assert.deepEqual(seen([{ type: 'pot', playerId: 'a', amount: 75 }, { type: 'fee', playerId: 'a', pos: 4, amount: 75 }, { type: 'bought', playerId: 'a', pos: 1, amount: 60 }, { type: 'jailFee', playerId: 'a', amount: 50 }]),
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
