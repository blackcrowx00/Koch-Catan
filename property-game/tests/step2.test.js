import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, applyAction, gameView } from '../engine/index.js';
import { die } from '../engine/rng.js';
import { BOARD, CARDS } from '../config.js';
import { art } from '../ui/art.js';
const game = () => createGame({ players: [{ id: 'a' }, { id: 'b' }], seed: 7, rules: { pickPieces: false, rollFirst: false } });
// Rolls these dice, and says OK to any rent.
const ok = s => (s.phase === 'pay' ? applyAction(s, { type: 'payRent', playerId: s.players[s.turn].id }).state : s);
const roll = (s, x, y) => ok(land(s, x, y));
function land(s, x = 1, y = 2) { let c = 0; while (die(7, c) !== x || die(7, c + 1) !== y) c++; s.rng.count = c; return applyAction(s, { type: 'roll', playerId: s.players[s.turn].id }).state; }
const S = 'Strike it Rich', T = '10th Mountain Cache';

test('every space has its own picture', () => assert.equal(new Set(BOARD.map(b => art(b.name))).size, 40));
test('rule 13: rent, doubled for a full set', () => {
  const s = game(); s.owners = { 3: 'b' };
  assert.equal(roll(s).players[0].cash, 1493);
  const t = game(); t.owners = { 1: 'b', 3: 'b', 6: 'b', 8: 'b' };
  assert.equal(roll(t).players[1].cash, 1514);
});
test('rule 8: water rent rises', () => { const s = game(); s.players[0].pos = 2; s.owners = { 5: 'b', 25: 'b' }; assert.equal(roll(s).players[0].cash, 1420); });
test('rule 9: every card resolves', () => {
  for (const [name, pos] of [[S, 4], [T, 39]]) CARDS[name].forEach((_, i) => {
    const s = game(); s.players[0].pos = pos; s.decks[name] = [i, ...s.decks[name].filter(x => x !== i)];
    const r = roll(s); assert.equal(r.card.text, CARDS[name][i][0]);
  });
});
test('rules 25-26: advance pays at Start; lose a turn', () => {
  const s = game(); s.players[0].pos = 4; s.decks[S] = [7];
  assert.equal(roll(s).players[0].cash, 1700);
  const t = game(); t.players[1].skip = true; t.phase = 'end';
  const r = applyAction(t, { type: 'endTurn', playerId: 'a' }).state;
  assert.equal(r.turn, 0); assert.equal(r.round, 2); assert.equal(r.players[1].skip, false);
});
test('jail card frees you; decks stay hidden', () => {
  const s = game(); s.players[0].jail = 0; s.players[0].free = [[S, 12]];
  assert.equal(applyAction(s, { type: 'useCard', playerId: 'a' }).state.players[0].jail, null);
  assert.equal(gameView(s, 'a').decks, undefined);
});
