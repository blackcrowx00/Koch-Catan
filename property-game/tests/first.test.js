import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, applyAction, gameView, resolvePrompt, skipTurn, kickPlayer, decide } from '../engine/index.js';
import { describe } from '../ui/describe.js';

const names = { a: 'Ann', b: 'Bob', c: 'Cy', d: 'Di' };
const nameOf = id => names[id];
const game = (seed, n = 3, computers = []) => createGame({ players: Object.keys(names).slice(0, n).map(id => ({ id, computer: computers.includes(id) })), seed, rules: { pickPieces: false } });
const roll = s => { const r = applyAction(s, { type: 'rollFirst', playerId: s.players[s.turn].id }); assert.ok(!r.error, r.error?.message); return r; };
function rollAll(s) {
  const events = [];
  while (s.phase === 'first') { const r = roll(s); events.push(...r.events); s = r.state; }
  return { s, events };
}

test('rule 34: after picking pieces everyone rolls, and the highest roll goes first', () => {
  let s = createGame({ players: [{ id: 'a' }, { id: 'b' }], seed: 7 });
  for (const [playerId, piece] of [['a', 'Ski'], ['b', 'Book']]) s = applyAction(s, { type: 'pickPiece', playerId, piece }).state;
  assert.equal(s.phase, 'first');
  assert.deepEqual(gameView(s, 'a').prompt.choices.map(c => c.type), ['rollFirst']);
  assert.deepEqual(gameView(s, 'b').prompt.choices, []);
  assert.ok(applyAction(s, { type: 'rollFirst', playerId: 'b' }).error, 'one at a time');
  assert.ok(applyAction(s, { type: 'roll', playerId: 'a' }).error, 'no real turn yet');
  for (let seed = 1; seed <= 200; seed++) {
    const { s: t, events } = rollAll(game(seed)), last = events.at(-1), high = Math.max(...last.rolls.map(r => r.n));
    assert.equal(last.type, 'first');
    assert.deepEqual(last.rolls.filter(r => r.n === high).map(r => r.playerId), [t.players[t.turn].id]);
    assert.deepEqual([t.phase, t.round, t.players.every(p => p.pos === 0 && p.cash === 1500)], ['roll', 1, true]);
  }
});
test('rule 34: only the players who tied for highest roll again', () => {
  let seen = 0;
  for (let seed = 1; seed <= 200; seed++) {
    let s = game(seed);
    while (s.phase === 'first') {
      const r = roll(s), tie = r.events.find(e => e.type === 'firstTie');
      s = r.state;
      if (!tie) continue;
      seen++;
      const high = Math.max(...tie.rolls.map(x => x.n));
      assert.deepEqual(s.first.in, tie.rolls.filter(x => x.n === high).map(x => x.playerId));
      assert.deepEqual(s.first.rolls, []);
      assert.equal(s.players[s.turn].id, s.first.in[0]);
      assert.match(describe(tie, nameOf), /tie! \w+ and \w+.* roll again/);
    }
  }
  assert.ok(seen > 10);
});
test('rule 34: play goes around in seat order from the first player, and a round ends when it is their turn again', () => {
  const seed = [...Array(50).keys()].find(k => rollAll(game(k)).s.turn === 1);
  let s = rollAll(game(seed)).s;
  const order = [];
  for (let k = 0; k < 4; k++) { order.push([s.players[s.turn].id, s.round]); s = skipTurn(s).state; }
  assert.deepEqual(order, [['b', 1], ['c', 1], ['a', 1], ['b', 2]]);
  // Rounds still count when the player who went first has left the game.
  s = kickPlayer(s, 'b').state;
  assert.deepEqual([s.players[s.turn].id, s.round], ['c', 2]);
  s = skipTurn(skipTurn(s).state).state;
  assert.deepEqual([s.players[s.turn].id, s.round], ['c', 3]);
});
test('rolling for first: the host can answer, skip or remove someone, and computer players roll', () => {
  const s = game(3);
  assert.equal(resolvePrompt(s, 'a').state.first.rolls.length, 1);
  assert.equal(skipTurn(s).state.first.rolls.length, 1);
  const two = kickPlayer(roll(s).state, 'a').state;
  assert.deepEqual([two.first.in, two.first.rolls, two.players[two.turn].id], [['b', 'c'], [], 'b']);
  // Removing the last person still to roll settles it.
  const after = k => roll(roll(game(k)).state).state, high = [...Array(50).keys()].map(after).find(t => t.first.rolls[1].n > t.first.rolls[0].n);
  const settled = kickPlayer(high, 'c').state;
  assert.deepEqual([settled.phase, settled.players[settled.turn].id], ['roll', 'b']);
  const bots = game(3, 3, ['a']);
  assert.equal(decide(gameView(bots, 'a'), 'a').type, 'rollFirst');
});
test('no trading until someone has gone first', () => {
  const s = game(3);
  assert.equal(gameView(s, 'a').prompt.trade, null);
  assert.ok(applyAction(s, { type: 'propose', playerId: 'a', to: 'b', give: { places: [], cash: 5, cards: 0 }, get: { places: [], cash: 0, cards: 0 } }).error);
});
test('the list says what everyone rolled', () => {
  assert.equal(describe({ type: 'first', playerId: 'b', rolls: [{ playerId: 'a', n: 7 }, { playerId: 'b', n: 9 }] }, nameOf), 'Ann rolled 7, Bob rolled 9. Bob goes first!');
});
