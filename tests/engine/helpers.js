// Test helpers for building engine states directly.
import assert from 'node:assert/strict';
import { createGame, applyAction } from '../../shared/engine.js';
import { cornerIds, sideEdgeId } from '../../shared/hex.js';
import { rollDie } from '../../shared/rng.js';
import { emptyHand } from '../../shared/cards.js';

export const V = (q, r, corner) => cornerIds(q, r)[corner];
export const E = (q, r, side) => sideEdgeId(q, r, side);

export function players(n) {
  return Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, name: `P${i + 1}` }));
}

export function newGame(n = 3, opts = {}) {
  return createGame({ players: players(n), seed: 12345, ...opts });
}

/** A game already in the main phase, p1 to roll, empty board and hands. */
export function mainGame(n = 3, opts = {}) {
  const s = newGame(n, opts);
  s.phase = 'main';
  s.orderRoll = { pending: [], rolls: {} };
  s.turnOrder = s.players.map((p) => p.id);
  s.turn = { number: 1, activePlayerId: 'p1', dice: null, step: 'roll', pendingDiscards: {}, offers: [], offerSeq: 1 };
  return s;
}

/** Same as mainGame but already rolled (step main). */
export function rolledGame(n = 3, opts = {}) {
  const s = mainGame(n, opts);
  s.turn.step = 'main';
  s.turn.dice = [3, 4];
  return s;
}

export function act(state, action) {
  const res = applyAction(state, action);
  assert.ok(!res.error, `unexpected error ${res.error && res.error.code}: ${res.error && res.error.message}`);
  return res.state;
}

export function actEvents(state, action) {
  const res = applyAction(state, action);
  assert.ok(!res.error, `unexpected error ${res.error && res.error.code}`);
  return res;
}

export function rejects(state, action, code) {
  const res = applyAction(state, action);
  assert.ok(res.error, `expected ${code}, but the action was allowed`);
  assert.equal(res.error.code, code, res.error.message);
  assert.equal(typeof res.error.message, 'string');
}

/** Move the rng so the next two dice are exactly [a, b]. */
export function forceDice(state, [a, b]) {
  for (let c = state.rng.counter; c < state.rng.counter + 200000; c++) {
    const probe = { seed: state.rng.seed, counter: c };
    if (rollDie(probe) === a && rollDie(probe) === b) { state.rng.counter = c; return state; }
  }
  throw new Error('no such dice');
}

export function setHand(state, playerId, cards) {
  state.players.find((p) => p.id === playerId).resources = { ...emptyHand(), ...cards };
  return state;
}

export const hand = (state, playerId) => state.players.find((p) => p.id === playerId).resources;

export function put(state, vertex, owner, type = 'settlement') {
  state.board.buildings[vertex] = { owner, type };
  return state;
}

export function road(state, edge, owner) {
  state.board.roads[edge] = owner;
  return state;
}
