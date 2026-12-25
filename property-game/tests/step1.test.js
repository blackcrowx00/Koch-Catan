import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, applyAction, gameView } from '../engine/index.js';
import { die } from '../engine/rng.js';
import { BOARD } from '../config.js';
const game = () => createGame({ players: [{ id: 'a' }, { id: 'b' }], seed: 7, rules: { pickPieces: false, rollFirst: false } });
function rig(s, x, y) { let c = 0; while (die(7, c) !== x || die(7, c + 1) !== y) c++; s.rng.count = c; return s; }
const act = (s, type, extra) => applyAction(s, { type, playerId: gameView(s, null).actor, ...extra }).state;

test('rules 1-3: players and cash', () => { assert.throws(() => createGame({ players: [{ id: 'a' }], seed: 1 })); assert.equal(game().players[0].cash, 1500); assert.equal(BOARD.length, 40); });
test('rule 4: passing Start pays 200', () => { const s = game(); s.players[0].pos = 38; assert.equal(act(rig(s, 1, 2), 'roll').players[0].cash, 1700); });
test('rule 5: doubles again, third goes to jail', () => { let s = act(rig(game(), 2, 2), 'roll'); assert.equal(act(s, 'buy') ?.phase ?? s.phase, 'roll'); const t = game(); t.doubles = 2; assert.equal(act(rig(t, 1, 1), 'roll').players[0].pos, 10); });
test('rules 6-9: board counts', () => { const n = t => BOARD.filter(b => b.type === t).length; assert.deepEqual([n('place'), n('water'), n('card'), n('fee')], [25, 3, 5, 3]); });
test('rule 10: buying, old state unchanged', () => { const a = act(rig(game(), 1, 2), 'roll'), b = act(a, 'buy'); assert.equal(b.owners[3], 'a'); assert.equal(b.players[0].cash, 1430); assert.equal(a.owners[3], undefined); assert.equal(b.version, 2); });
test('rules 11-12: leave or auction', () => { const a = act(rig(game(), 1, 2), 'roll'); assert.equal(act(a, 'skipBuy').phase, 'end'); let s = act(act(a, 'auction'), 'bid', { amount: 10 }); s = act(s, 'passBid'); assert.equal(s.owners[3], 'a'); assert.equal(s.players[0].cash, 1490); });
test('rules 20-21: dump pays the pile', () => { const s = game(); s.pot = 80; s.players[0].pos = 17; assert.equal(act(rig(s, 1, 2), 'roll').players[0].cash, 1580); });
test('rule 22: speeding goes to jail', () => { const s = game(); s.players[0].pos = 27; assert.equal(act(rig(s, 1, 2), 'roll').players[0].jail, 0); });
test('rules 23-24: leaving jail', () => { const s = game(); s.players[0].jail = 2; s.players[0].pos = 10; const r = act(rig(s, 1, 2), 'roll'); assert.equal(r.players[0].jail, null); assert.equal(r.pot, 50); });
test('rule 31: with a round limit set, the highest total wins at the end', () => { const s = game(); s.rules.rounds = 25; Object.assign(s, { turn: 1, round: 25, phase: 'end' }); s.players[1].cash = 2000; const r = act(s, 'endTurn'); assert.equal(r.phase, 'ended'); assert.equal(r.winner, 'b'); });
test('view hides the seed; illegal moves return errors', () => { assert.equal(gameView(game(), 'a').rng, undefined); assert.ok(applyAction(game(), { type: 'buy', playerId: 'a' }).error); });
