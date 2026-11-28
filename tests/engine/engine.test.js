import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyAction, createGame } from '../../shared/engine.js';
import { newGame, mainGame, rolledGame, act, players } from './helpers.js';

const GARBAGE = [
  null, undefined, 42, 'roll', [], {}, { type: 7 }, { type: 'nope', playerId: 'p1' },
  { type: 'rollDice' }, { type: 'rollDice', playerId: 'zz' },
  { type: 'build', playerId: 'p1' }, { type: 'build', playerId: 'p1', piece: 'road', at: 5 },
  { type: 'build', playerId: 'p1', piece: 'city', at: { x: 1 } },
  { type: 'discard', playerId: 'p1', cards: null }, { type: 'moveRobber', playerId: 'p1', hex: null },
  { type: 'placeSetup', playerId: 'p1', vertex: 3 }, { type: 'bankTrade', playerId: 'p1', give: null },
  { type: 'proposeTrade', playerId: 'p1', give: [1], get: null }, { type: 'respondTrade', playerId: 'p2' },
  { type: 'cancelTrade', playerId: 'p1' }, { type: 'constructor', playerId: 'p1' }, { type: 'toString', playerId: 'p1' },
  { type: '__proto__', playerId: 'p1' },
];

test('illegal or garbage actions return { error: { code, message } } and never throw', () => {
  for (const s of [newGame(3), mainGame(3), rolledGame(3)]) {
    for (const a of GARBAGE) {
      const res = applyAction(s, a);
      assert.ok(res.error, `allowed: ${JSON.stringify(a)}`);
      assert.equal(typeof res.error.code, 'string');
      assert.equal(typeof res.error.message, 'string');
    }
  }
});

test('the input state is never modified', () => {
  const s = rolledGame(3);
  const before = JSON.stringify(s);
  applyAction(s, { type: 'endTurn', playerId: 'p1' });
  applyAction(s, { type: 'build', playerId: 'p1', piece: 'road', at: 'x' });
  assert.equal(JSON.stringify(s), before);
});

test('version goes up by 1 per applied action; errors leave it alone', () => {
  const s = mainGame(3);
  const after = act(s, { type: 'rollDice', playerId: 'p1' });
  assert.equal(after.version, s.version + 1);
  assert.equal(applyAction(after, { type: 'rollDice', playerId: 'p1' }).error.code, 'WRONG_STEP');
});

test('state is plain JSON and survives a round trip', () => {
  let s = newGame(3);
  s = act(s, { type: 'rollForOrder', playerId: 'p1' });
  assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
  assert.equal(s.schemaVersion, 1);
  assert.ok(s.rules && s.rng);
});

test('same seed and same actions give the same game', () => {
  const play = () => {
    let s = createGame({ players: players(3), seed: 777 });
    for (const p of ['p1', 'p2', 'p3']) s = applyAction(s, { type: 'rollForOrder', playerId: p }).state ?? s;
    return s;
  };
  assert.deepEqual(play(), play());
});

test('the log keeps events with their version, capped at logLimit', () => {
  let s = rolledGame(3, { rules: { logLimit: 3 } });
  for (let i = 0; i < 4; i++) {
    s = act(s, { type: 'endTurn', playerId: s.turn.activePlayerId });
    s.turn.step = 'main';
  }
  assert.equal(s.log.length, 3);
  assert.equal(s.log.at(-1).v, s.version);
});

test('players get seat and color in order', () => {
  const s = newGame(4);
  assert.deepEqual(s.players.map((p) => p.seat), [0, 1, 2, 3]);
  assert.equal(new Set(s.players.map((p) => p.color)).size, 4);
});

test('no development cards: there is no action to buy or play one', () => {
  const s = rolledGame(3);
  for (const type of ['buyDevCard', 'playDevCard', 'playKnight']) {
    assert.equal(applyAction(s, { type, playerId: 'p1' }).error.code, 'UNKNOWN_ACTION');
  }
  assert.equal(s.rules.costs.devCard, undefined);
});
