// What everyone is shown about trades and buildings.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, applyAction } from '../engine/index.js';
import { describe, BIG } from '../ui/describe.js';
import { sides, doneCard, offerCard, tradeForm } from '../ui/trade.js';
import { buildingArt } from '../ui/buildings.js';
import { BOARD } from '../config.js';

const nameOf = id => ({ a: 'Ann', b: 'Bob', c: 'Cy' })[id];
const game = (over = {}) => Object.assign(createGame({ players: ['a', 'b', 'c'].map(id => ({ id, name: nameOf(id) })), seed: 7, rules: { pickPieces: false, rollFirst: false } }), { phase: 'end' }, over);
const act = (s, action) => { const r = applyAction(s, action); assert.ok(!r.error, r.error?.message); return r; };
const at = name => BOARD.findIndex(b => b.name === name);
const words = html => html.replace(/<[^>]+>/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).replace(/\s+/g, ' ').trim();

test('a finished trade says exactly what each person got, and which places are mortgaged', () => {
  const quincy = at("Quincy's"), koda = at('Koda Lake');
  const s = game({ owners: { [quincy]: 'a', [koda]: 'b' }, mortgaged: { [koda]: true } });
  const offer = act(s, { type: 'propose', playerId: 'a', to: 'b', give: { places: [quincy], cash: 50, cards: 0 }, get: { places: [koda], cash: 0, cards: 0 } }).state;
  const { state, events } = act(offer, { type: 'accept', playerId: 'b' }), e = events.find(x => x.type === 'traded');
  assert.equal(describe(e, nameOf), "Ann and Bob traded. Bob got Quincy's and $50. Ann got Koda Lake (mortgaged).");
  assert.ok(state.log.some(x => x.type === 'traded' && x.give.cash === 50), 'and it stays in the list');
  // Everyone gets the card, from their own side.
  assert.match(words(doneCard({ ...state, you: 'a' }, e, '')), /Trade complete: you and Bob You gave Quincy's Price \$140 💵 \$50 You got Koda Lake Mortgaged/);
  assert.match(words(doneCard({ ...state, you: 'b' }, e, '')), /Trade complete: you and Ann You gave Koda Lake Mortgaged You got Quincy's/);
  assert.match(words(doneCard({ ...state, you: 'c' }, e, '')), /Trade complete: Ann and Bob Ann gave Quincy's Price \$140 💵 \$50 Bob gave Koda Lake Mortgaged/);
});
test('an offer shows what you give and what you get', () => {
  const s = game({ owners: { 1: 'a' }, trade: { from: 'a', to: 'b', give: { places: [1], cash: 0, cards: 1 }, get: { places: [], cash: 90, cards: 0 } } });
  assert.match(words(offerCard({ ...s, you: 'b' }, '')), /Ann wants to trade with you You give 💵 \$90 You get Dollar Store Price \$60 🎟️ 1 jail card/);
  assert.match(words(sides({ ...s, you: 'c' }, s.trade)), /Ann gives Dollar Store .* Bob gives 💵 \$90/);
});
test('names on the trade screens are shown as text, never as page code', () => {
  const s = game({ you: 'a', owners: {} }); s.players[1].name = '<img src=x>';
  const trade = { a: { places: [], cards: 0 }, b: { places: [], cards: 0 } }, side = { places: [], cash: 1, cards: 0 };
  s.trade = { from: 'b', to: 'a', give: side, get: side };
  for (const html of [tradeForm(s, 'b', trade, ''), offerCard(s, ''), doneCard(s, { ...s.trade, mortgaged: [] }, ''), sides({ ...s, you: 'c' }, s.trade)]) assert.ok(!html.includes('<img'));
});
test('building and selling are announced to everyone, with the new rent', () => {
  const s = game({ owners: { 1: 'a', 3: 'a' } });
  const built = act(s, { type: 'build', playerId: 'a', pos: 1 }), e = built.events[0];
  assert.deepEqual(e, { type: 'built', playerId: 'a', pos: 1, amount: 30, level: 1, rent: 30 });
  assert.equal(describe(e, nameOf), 'Ann built a Tent on Dollar Store for $30. Rent is now $30.');
  assert.match(describe({ ...e, pos: at('Ski Cooper'), level: 4 }, nameOf), /built a Double Black run on Ski Cooper/);
  const sold = act(built.state, { type: 'sellBuilding', playerId: 'a', pos: 1 }).events[0];
  assert.equal(describe(sold, nameOf), 'Ann sold the Tent on Dollar Store for $15. Rent is now $12.');
  assert.ok(BIG.has('built') && BIG.has('soldBuilding'), 'on every phone');
  const pawn = act(s, { type: 'mortgage', playerId: 'a', pos: 1 }), back = act(pawn.state, { type: 'unmortgage', playerId: 'a', pos: 1 });
  assert.equal(describe(pawn.events[0], nameOf), 'Ann mortgaged Dollar Store for $30. No rent there for now.');
  assert.equal(describe(back.events[0], nameOf), 'Ann bought back Dollar Store for $33.');
});
test('every building level has its own picture, and Ski Cooper has its runs', () => {
  const all = ['Dollar Store', 'Ski Cooper'].flatMap(name => [1, 2, 3, 4].map(level => buildingArt(name, level)));
  assert.equal(new Set(all).size, 8);
  for (const svg of all) assert.ok(!svg.includes('undefined'));
});
