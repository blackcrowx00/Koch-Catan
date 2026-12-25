import test from 'node:test';
import assert from 'node:assert/strict';
import { acceptKey, sendKey } from '../ui/keys.js';
import { tapGuard } from '../ui/keys.js';

const trade = (give = {}, get = {}) => ({ from: 'b', to: 'a', give: { places: [39], cash: 0, cards: 0, ...give }, get: { places: [], cash: 400, cards: 0, ...get } });
const view = (over = {}) => ({ trade: trade(), mortgaged: {}, version: 1, ...over });

test('a held tap on Accept counts only for the offer that was on screen', () => {
  const seen = acceptKey(view());
  assert.equal(acceptKey(view({ version: 9, votes: ['b'], mortgaged: { 1: true } })), seen, 'other changes do not matter');
  assert.notEqual(acceptKey(view({ mortgaged: { 39: true } })), seen, 'the place was mortgaged');
  assert.notEqual(acceptKey(view({ trade: trade({}, { cash: 401 }) })), seen, 'the price changed');
  assert.notEqual(acceptKey(view({ trade: { ...trade(), from: 'c' } })), seen, 'someone else is offering');
  assert.notEqual(acceptKey(view({ trade: null })), seen, 'the offer is gone');
});
test('a held tap on Send offer counts only for the form that was on screen', () => {
  const form = { 'get:39': true, 'give:1': false, givec: '300', getc: '0', givej: '0', getj: '0' };
  const seen = sendKey(view(), 'b', form);
  assert.equal(sendKey(view({ version: 9, mortgaged: { 5: true } }), 'b', { ...form }), seen, 'other changes do not matter');
  const { 'get:39': gone, ...without } = form;
  assert.notEqual(sendKey(view(), 'b', without), seen, 'the place is no longer theirs');
  assert.notEqual(sendKey(view({ mortgaged: { 39: true } }), 'b', form), seen, 'the place was mortgaged');
  assert.notEqual(sendKey(view(), 'c', form), seen, 'another player');
  assert.notEqual(sendKey(view(), 'b', { ...form, givec: '30' }), seen, 'another amount');
});

test('a tap does not count on a pop-up that only just opened or changed', () => {
  const g = tapGuard();
  assert.equal(g.blocks(5000), false, 'no pop-up');
  g.show('offer 1', 5000);
  assert.deepEqual([g.blocks(5000), g.blocks(5699), g.blocks(5700)], [true, true, false]);
  g.show('offer 1', 6000); // drawn again, nothing new on it
  assert.equal(g.blocks(6000), false);
  g.show('offer 2', 6100);
  assert.equal(g.blocks(6200), true);
  g.show(null, 6300);
  assert.equal(g.blocks(6300), false);
});
