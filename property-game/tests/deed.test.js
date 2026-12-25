import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, applyAction, gameView } from '../engine/index.js';
import { placeRent, rentNow } from '../engine/deeds.js';
import { die } from '../engine/rng.js';
import { BOARD, COLORS, LEVELS } from '../config.js';
import { deed, owns, payCard, ownerStyle, inkOn } from '../ui/deed.js';

const game = (over = {}) => Object.assign(createGame({ players: [{ id: 'a', name: 'Ann' }, { id: 'b', name: '<b>Bob</b>' }], seed: 7, rules: { pickPieces: false, rollFirst: false } }), over);
const card = (over, name) => deed(gameView(game(over), 'a'), BOARD.findIndex(b => b.name === name));
const rows = html => [...html.matchAll(/<tr( class="now")?><td>(.*?)<.td><td>(.*?)<.td>/g)].map(m => [m[2], m[3], !!m[1]]);
const SET = { 36: 'b', 37: 'b', 38: 'b', 39: 'b' };

test('a property card shows every rent and cost', () => {
  const html = card({}, 'The Cabin');
  assert.deepEqual(rows(html), [['Rent', '$40', false], ['With the full set', '$80', false], ['With Tent', '$200', false], ['With Camper', '$480', false], ['With Cabin', '$1000', false], ['With Lodge', '$1400', false]]);
  for (const text of ['TITLE DEED', 'The Cabin', 'Price $400', 'Each building costs $200', 'Sells back for $100', 'Mortgage value $200', 'Buy back $220', 'Not owned yet']) assert.ok(html.includes(text), text);
});
test('the card marks the rent that counts now, and who owns the set', () => {
  const now = html => rows(html).filter(r => r[2]).map(r => r[0]);
  assert.deepEqual(now(card({ owners: { 39: 'b' } }, 'The Cabin')), ['Rent']);
  assert.deepEqual(now(card({ owners: SET }, 'The Cabin')), ['With the full set']);
  assert.deepEqual(now(card({ owners: SET, levels: { 39: 2 } }, 'The Cabin')), ['With Camper']);
  const pawned = card({ owners: SET, mortgaged: { 39: true } }, 'The Cabin');
  assert.deepEqual(now(pawned), []); assert.ok(pawned.includes('Mortgaged: no rent'));
  assert.ok(card({}, 'Ski Cooper').includes('With Double Black'));
  assert.deepEqual(rows(card({ owners: { 5: 'b', 25: 'b' } }, 'Twin Lakes')), [['Rent with 1 water', '$40', false], ['Rent with 2 waters', '$80', true], ['Rent with 3 waters', '$160', false]]);
});
test('the rent on the card is the rent the game charges, for every place and level', () => {
  let c = 0; while (die(7, c) !== 1 || die(7, c + 1) !== 2) c++;
  BOARD.forEach((b, i) => {
    if (!b.price) return;
    const set = BOARD.map((x, j) => j).filter(j => BOARD[j].set === b.set);
    for (const owned of [[i], set]) for (const level of b.type === 'place' && owned === set ? [0, 1, 2, 3, 4] : [0]) {
      const s = game({ owners: Object.fromEntries(owned.map(j => [j, 'b'])), levels: level ? { [i]: level } : {} });
      s.players[0].pos = (i + 37) % 40; s.rng.count = c;
      const shown = rentNow(gameView(s, 'a'), i), due = applyAction(s, { type: 'roll', playerId: 'a' }).state;
      const r = applyAction(due, { type: 'payRent', playerId: 'a' }).state;
      assert.equal(r.paid.amount, shown, b.name);
      if (level) assert.equal(shown, placeRent(s.rules, i, level));
    }
  });
});
test('who owns what: places by set, full sets, buildings, mortgages, and what is left', () => {
  const s = game({ owners: { 36: 'a', 37: 'a', 5: 'b' }, levels: { 36: 1 }, mortgaged: { 5: true } }); s.players[1].free = [['x', 1]];
  const html = owns(gameView(s, 'a'), () => ''), text = html.replace(/<[^>]*>/g, '|').replace(/\|+/g, '|');
  for (const t of ['Ann (you): 2 places', 'Pink: 2 of 2 ★ full set', 'Ski Cooper|Green · rent $170', 'Melanzana|rent $72', '1 place · 1 jail card', 'Waters: 1 of 3', 'Twin Lakes|Mortgaged', 'Not owned yet: 25', 'The Cabin|$400']) assert.ok(text.includes(t), t);
  assert.equal(html.match(/data-p=/g).length, 28);
});
test('names are shown as plain text', () => {
  const v = gameView(game({ owners: SET }), 'a');
  for (const html of [deed(v, 39), owns(v, () => '')]) { assert.ok(!html.includes('<b>Bob')); assert.ok(html.includes('&#60;b&#62;Bob')); }
});
test('the card title is readable on every set color', () => {
  const light = hex => [1, 3, 5].map(k => parseInt(hex.slice(k, k + 2), 16) / 255).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((n, c, k) => n + c * [0.2126, 0.7152, 0.0722][k], 0);
  for (const c of COLORS) { const [x, y] = [light(c), light(inkOn(c))].sort((p, q) => q - p); assert.ok((x + 0.05) / (y + 0.05) >= 4.5, c); }
  assert.equal(LEVELS.length, 4);
});
test('the rent pop-up says what you pay, to whom, and what you will have left', () => {
  const s = game({ phase: 'pay', due: { to: 'b', pos: 39, amount: 40 } }), text = () => payCard(gameView(s, 'a'), 'OK').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  for (const t of ['The Cabin', '&#60;b&#62;Bob', 'You owe $40', '$1500 → $1460']) assert.ok(text().includes(t), t);
  assert.ok(!text().includes('don’t have enough'));
  s.players[0].cash = 30;
  assert.ok(text().includes('$30 → $0')); assert.ok(text().includes('don’t have enough'));
});
test('an owner\u2019s initial has their color, with readable text', () => {
  assert.equal(ownerStyle('#0072b2'), 'background:#0072b2;color:#ffffff');
  assert.equal(ownerStyle('#f4f1ea'), 'background:#f4f1ea;color:#000000');
  assert.equal(ownerStyle('red;x:url(y)'), '');
});
