// Admin fixes for stuck games (docs/SPEC.md "Admin page"). Pure, like the engine:
// each returns { state, events } | { error }, never changes its input, and draws
// any random choice from state.rng so it replays exactly.

import {
  applyAction, getPlayer, legalSetupVertices, legalSetupEdges, legalSetupBoatEdges, legalRobberHexes, robberVictims,
  updateLongestRoad, finishOrderRoll, startMainPhase, newTurn, emit, commit,
} from './engine.js';
import { cardList } from './cards.js';
import { randInt } from './rng.js';

const err = (code, message) => ({ error: { code, message } });
const clone = (x) => JSON.parse(JSON.stringify(x));
const pickFrom = (state, items) => items[randInt(state.rng, items.length)];

/**
 * A random legal action that answers playerId's pending prompt, or null if they have none.
 * Advances state.rng (pass a working copy).
 */
export function randomPromptAction(state, playerId) {
  const p = getPlayer(state, playerId);
  if (!p || p.kicked) return null;
  if (state.phase === 'orderRoll') {
    return state.orderRoll.pending.includes(playerId) ? { type: 'rollForOrder', playerId } : null;
  }
  if (state.phase === 'setup') {
    if (state.setup.order[state.setup.index] !== playerId) return null;
    if (state.setup.step === 'settlement') {
      const spots = legalSetupVertices(state);
      return spots.length ? { type: 'placeSetup', playerId, vertex: pickFrom(state, spots) } : null;
    }
    const edges = legalSetupEdges(state);
    if (edges.length) return { type: 'placeSetup', playerId, edge: pickFrom(state, edges) };
    const boats = legalSetupBoatEdges(state);
    return boats.length ? { type: 'placeSetup', playerId, edge: pickFrom(state, boats), piece: 'boat' } : null;
  }
  if (state.phase !== 'main') return null;
  const t = state.turn;
  if (t.step === 'discard' && t.pendingDiscards[playerId]) {
    const pool = cardList(p.resources);
    const cards = {};
    for (let i = 0; i < t.pendingDiscards[playerId]; i++) {
      const c = pool.splice(randInt(state.rng, pool.length), 1)[0];
      cards[c] = (cards[c] || 0) + 1;
    }
    return { type: 'discard', playerId, cards };
  }
  if (t.step === 'potRoll' && t.activePlayerId === playerId) return { type: 'potRoll', playerId };
  if (t.step === 'robber' && t.activePlayerId === playerId) {
    const hex = pickFrom(state, legalRobberHexes(state, playerId));
    const victims = robberVictims(state, hex, playerId);
    return { type: 'moveRobber', playerId, hex, victimId: victims.length ? pickFrom(state, victims) : null };
  }
  return null;
}

/** Resolve one player's pending prompt with a random legal choice. */
export function resolvePrompt(state, playerId) {
  if (state.phase === 'ended') return err('GAME_OVER', 'The game is over.');
  const work = clone(state);
  const action = randomPromptAction(work, playerId);
  if (!action) return err('NO_PROMPT', 'That player has nothing to answer right now.');
  const res = applyAction(work, action);
  if (res.error) return res;
  res.events.unshift({ type: 'adminResolved', playerId, action: action.type });
  res.state.log.push({ type: 'adminResolved', playerId, action: action.type, v: res.state.version });
  return res;
}

/** Resolve everything pending in a chain of actions, collecting events. */
function chain(state, steps) {
  let cur = state;
  const events = [];
  for (let guard = 0; guard < 50; guard++) {
    const work = clone(cur);
    const action = steps(work);
    if (!action) break;
    const res = applyAction(work, action);
    if (res.error) return res;
    cur = res.state;
    events.push(...res.events);
  }
  return { state: cur, events };
}

/**
 * Skip turn: resolve pending prompts randomly, then end the current turn.
 * Order roll: rolls for everyone still pending. Setup: places the current player's piece(s).
 */
export function skipTurn(state) {
  if (state.phase === 'ended') return err('GAME_OVER', 'The game is over.');
  if (state.phase === 'lobby') return err('WRONG_PHASE', 'The game has not started.');

  if (state.phase === 'orderRoll') {
    return withNote(chain(state, (w) => w.phase === 'orderRoll' && w.orderRoll.pending.length
      ? randomPromptAction(w, w.orderRoll.pending[0]) : null), { type: 'turnSkipped', phase: 'orderRoll' });
  }

  if (state.phase === 'setup') {
    const who = state.setup.order[state.setup.index];
    const startIndex = state.setup.index;
    return withNote(chain(state, (w) => w.phase === 'setup' && w.setup.index === startIndex
      ? randomPromptAction(w, who) : null), { type: 'turnSkipped', playerId: who, phase: 'setup' });
  }

  const active = state.turn.activePlayerId;
  const res = chain(state, (w) => {
    if (w.phase !== 'main' || w.turn.activePlayerId !== active) return null;
    if (w.turn.step === 'discard') return randomPromptAction(w, Object.keys(w.turn.pendingDiscards)[0]);
    if (w.turn.step === 'robber' || w.turn.step === 'potRoll') return randomPromptAction(w, active);
    return null;
  });
  if (res.error) return res;
  const next = clone(res.state);
  const ctx = { events: [] };
  if (next.phase === 'main' && next.turn.activePlayerId === active) {
    const order = next.turnOrder;
    const following = order[(order.indexOf(active) + 1) % order.length];
    emit(ctx, { type: 'turnSkipped', playerId: active });
    newTurn(next, following);
    emit(ctx, { type: 'turnStarted', playerId: following, number: next.turn.number });
  }
  if (!ctx.events.length) return res; // the game ended while resolving prompts
  const out = commit(next, ctx.events);
  return { state: out.state, events: [...res.events, ...ctx.events] };
}

function withNote(res, note) {
  if (res.error) return res;
  const next = clone(res.state);
  const out = commit(next, [note]);
  return { state: out.state, events: [...res.events, note] };
}

/**
 * Kick: the player leaves the turn order and can't act; their pieces stay on the board
 * and their cards leave the game. If it's their turn, the turn is skipped first.
 */
export function kickPlayer(state, playerId) {
  const target = getPlayer(state, playerId);
  if (!target) return err('NO_PLAYER', 'Unknown player.');
  if (target.kicked) return err('ALREADY_KICKED', 'That player was already removed.');
  if (state.phase === 'ended') return err('GAME_OVER', 'The game is over.');

  let cur = state;
  const events = [];
  if (cur.phase === 'main' && cur.turn.activePlayerId === playerId) {
    const skipped = skipTurn(cur);
    if (skipped.error) return skipped;
    cur = skipped.state;
    events.push(...skipped.events);
  }

  const next = clone(cur);
  const ctx = { events: [] };
  const p = getPlayer(next, playerId);
  p.kicked = true;
  p.connected = false;
  for (const r of Object.keys(p.resources)) p.resources[r] = 0;
  if (next.turnOrder) next.turnOrder = next.turnOrder.filter((id) => id !== playerId);
  emit(ctx, { type: 'kicked', playerId });

  if (next.phase === 'orderRoll') {
    next.orderRoll.pending = next.orderRoll.pending.filter((id) => id !== playerId);
    delete next.orderRoll.rolls[playerId];
    finishOrderRoll(next, ctx);
  } else if (next.phase === 'setup') {
    const s = next.setup;
    const current = s.order[s.index] === playerId;
    s.order = s.order.filter((id, i) => i < s.index || id !== playerId);
    if (current) { s.step = 'settlement'; s.lastSettlement = null; }
    if (s.index >= s.order.length) startMainPhase(next, ctx);
  } else if (next.phase === 'main') {
    const t = next.turn;
    if (t.pendingDiscards[playerId]) {
      delete t.pendingDiscards[playerId];
      if (t.step === 'discard' && !Object.keys(t.pendingDiscards).length) t.step = 'robber';
    }
    t.offers = t.offers.filter((o) => o.from !== playerId && o.to !== playerId);
  }
  updateLongestRoad(next, ctx);
  const out = commit(next, ctx.events);
  return { state: out.state, events: [...events, ...ctx.events] };
}
