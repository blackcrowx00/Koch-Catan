import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { MODULES, HOOKS } from '../../shared/modules/index.js';
import { createGame, legalBuilds, handLimit } from '../../shared/engine.js';
import { mainGame, rolledGame, act, rejects, forceDice, put, setHand, players, V, E } from './helpers.js';

afterEach(() => { delete MODULES.test; });

test('hook list matches docs/SPEC.md', () => {
  assert.deepEqual(HOOKS, ['config', 'handLimit', 'afterSteal', 'afterRoll', 'legalBuilds', 'actions']);
});

test('the family-rule modules (pot, walls) can be enabled together', () => {
  const s = createGame({ players: players(3), seed: 1, rules: { modules: ['pot', 'walls'] } });
  assert.deepEqual(s.rules.modules, ['pot', 'walls']);
  assert.equal(s.rules.handLimit, 9);
  assert.deepEqual(Object.keys(MODULES).sort(), ['pot', 'walls']);
});

test('unknown module names are rejected at game creation', () => {
  assert.throws(() => createGame({ players: players(3), rules: { modules: ['nope'] } }), /Unknown rule module/);
});

test('hook: config adds or changes config values', () => {
  MODULES.test = { config: (c) => ({ ...c, costs: { ...c.costs, wall: { brick: 2 } }, handLimit: 11 }) };
  const s = createGame({ players: players(3), rules: { modules: ['test'] } });
  assert.deepEqual(s.rules.costs.wall, { brick: 2 });
  assert.equal(s.rules.handLimit, 11);
});

test('hook: handLimit changes who discards on a 7', () => {
  MODULES.test = { handLimit: (state, playerId, base) => (playerId === 'p2' ? base + 2 : base) };
  const s = mainGame(3, { rules: { modules: ['test'] } });
  setHand(s, 'p2', { wood: 11 });
  setHand(s, 'p3', { wood: 11 });
  assert.equal(handLimit(s, 'p2'), 11);
  forceDice(s, [3, 4]);
  const after = act(s, { type: 'rollDice', playerId: 'p1' });
  assert.deepEqual(after.turn.pendingDiscards, { p3: 5 });
});

test('hook: afterRoll gets the dice', () => {
  const seen = [];
  MODULES.test = { afterRoll: (state, dice) => { seen.push(dice); state.turn.flag = 'rolled'; return state; } };
  const s = forceDice(mainGame(3, { rules: { modules: ['test'] } }), [1, 1]);
  const after = act(s, { type: 'rollDice', playerId: 'p1' });
  assert.deepEqual(seen, [[1, 1]]);
  assert.equal(after.turn.flag, 'rolled');
});

test('hook: afterSteal runs after every robber move, with stolenCard null when nothing was stolen', () => {
  const seen = [];
  MODULES.test = { afterSteal: (state, ctx) => { seen.push(ctx); return state; } };
  let s = forceDice(mainGame(3, { rules: { modules: ['test'] } }), [3, 4]);
  s = act(s, { type: 'rollDice', playerId: 'p1' });
  act(s, { type: 'moveRobber', playerId: 'p1', hex: '1,0' });
  assert.deepEqual(seen, [{ thief: 'p1', victim: null, stolenCard: null }]);

  seen.length = 0;
  s = mainGame(3, { rules: { modules: ['test'] } });
  put(s, V(-1, 0, 'N'), 'p2');
  setHand(s, 'p2', { ore: 1 });
  forceDice(s, [3, 4]);
  s = act(s, { type: 'rollDice', playerId: 'p1' });
  act(s, { type: 'moveRobber', playerId: 'p1', hex: '-1,0', victimId: 'p2' });
  assert.deepEqual(seen, [{ thief: 'p1', victim: 'p2', stolenCard: 'ore' }]);
});

test('hook: a state hook may return a new object (e.g. end the turn)', () => {
  MODULES.test = { afterSteal: (state) => ({ ...state, turn: { ...state.turn, step: 'roll', activePlayerId: 'p2' } }) };
  let s = forceDice(mainGame(3, { rules: { modules: ['test'] } }), [3, 4]);
  s = act(s, { type: 'rollDice', playerId: 'p1' });
  s = act(s, { type: 'moveRobber', playerId: 'p1', hex: '1,0' });
  assert.equal(s.turn.activePlayerId, 'p2');
});

test('hook: legalBuilds can filter builds, and build respects it', () => {
  MODULES.test = { legalBuilds: (state, playerId, base) => base.filter((b) => b.piece !== 'road') };
  const s = setHand(rolledGame(3, { rules: { modules: ['test'] } }), 'p1', { wood: 5, brick: 5 });
  put(s, V(0, 0, 'N'), 'p1');
  assert.equal(legalBuilds(s, 'p1').filter((b) => b.piece === 'road').length, 0);
  rejects(s, { type: 'build', playerId: 'p1', piece: 'road', at: E(0, 0, 'NE') }, 'NOT_ALLOWED');
});

test('hook: actions add new action types', () => {
  MODULES.test = { actions: { wave(state, action, ctx) {
    if (action.playerId !== 'p1') return { code: 'NO', message: 'no' };
    ctx.events.push({ type: 'waved', playerId: action.playerId });
  } } };
  const s = mainGame(3, { rules: { modules: ['test'] } });
  act(s, { type: 'wave', playerId: 'p1' });
  rejects(s, { type: 'wave', playerId: 'p2' }, 'NO');
  rejects(mainGame(3), { type: 'wave', playerId: 'p1' }, 'UNKNOWN_ACTION'); // not enabled
});
