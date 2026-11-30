// Rules engine: applyAction(state, action) -> { state, events } | { error: { code, message } }
//
// Pure and deterministic. State is plain JSON. Randomness only from state.rng.
// Never throws for an illegal action; the input state is never modified.

import { baseConfig } from './config.js';
import { RESOURCES, emptyHand, handSize, hasCards, addCards, removeCards, parseCards, cardList } from './cards.js';
import { createBoardState, getGeometry, isLand, resourceOf, hexNumbers } from './board.js';
import { BOARDS } from './boards/index.js';
import { generateRandomBoard } from './boards/random.js';
import { createRng, randInt, rollDie } from './rng.js';
import { longestRoadLength, nextLongestRoadHolder } from './longestRoad.js';
import { applyConfigHooks, foldHook, runStateHook, moduleAction, hasHook } from './modules/index.js';

export const SCHEMA_VERSION = 1;
const BASE_PIECES = ['road', 'settlement', 'city', 'boat'];

// ---------------------------------------------------------------------------
// Setup

function isPlainObject(x) {
  return x !== null && typeof x === 'object' && !Array.isArray(x);
}

function mergeConfig(base, over) {
  const out = { ...base };
  for (const [k, v] of Object.entries(over || {})) {
    out[k] = isPlainObject(v) && isPlainObject(base[k]) ? mergeConfig(base[k], v) : v;
  }
  return out;
}

export function makeConfig(overrides = {}) {
  return applyConfigHooks(mergeConfig(baseConfig, overrides));
}

/**
 * New game in the turn-order roll phase.
 * players: [{ id, name }] in seat order (clockwise). board: a BOARDS key or a board definition.
 */
export function createGame({ players, seed = 1, rules = {}, board = 'base' }) {
  let config = makeConfig(rules);
  const rng = createRng(seed);
  let def = typeof board === 'string' ? BOARDS[board] : board;
  if (!def) throw new Error(`Unknown board: ${board}`);
  if (def.boats) config = { ...config, boats: true }; // island maps turn boats on
  // A random board is drawn from the game's own seed, so the game replays exactly.
  if (def.random) def = (def.generate || generateRandomBoard)(rng);
  return {
    schemaVersion: SCHEMA_VERSION,
    version: 0,
    rng,
    phase: 'orderRoll',
    players: players.map((p, i) => ({
      id: p.id,
      name: p.name,
      color: p.color || config.colors[i % config.colors.length],
      seat: i,
      resources: emptyHand(),
      connected: true,
    })),
    board: createBoardState(def),
    orderRoll: { pending: players.map((p) => p.id), rolls: {} },
    turnOrder: null,
    setup: null,
    turn: null,
    awards: { longestRoad: null },
    pot: emptyHand(), // used by the pot rule; views show a count only
    stats: newStats(),
    winner: null,
    log: [],
    rules: config,
  };
}

// ---------------------------------------------------------------------------
// Stats for the end-of-game recap. Public information only: roll totals, cards from
// production (public anyway), and counts of steals, discards, and trades (never types).

export function newStats() {
  const rolls = {};
  for (let n = 2; n <= 12; n++) rolls[n] = 0;
  return { rolls, produced: {}, discarded: {}, robberMoves: {}, stole: {}, robbed: {}, trades: {}, bankTrades: {}, potWon: {}, toPot: {} };
}

/** The game's stats object (created on first use, so older saves still work). */
export function stats(state) {
  if (!state.stats) state.stats = newStats();
  return state.stats;
}

export function bump(state, key, playerId, n = 1) {
  const table = (stats(state)[key] ||= {});
  table[playerId] = (table[playerId] || 0) + n;
}

// ---------------------------------------------------------------------------
// Queries (also used by the client for highlights and by bots)

export const getPlayer = (state, id) => state.players.find((p) => p.id === id);

export function piecesOnBoard(state, playerId) {
  const out = { road: 0, settlement: 0, city: 0, boat: 0 };
  for (const b of Object.values(state.board.buildings)) if (b.owner === playerId) out[b.type] += 1;
  for (const owner of Object.values(state.board.roads)) if (owner === playerId) out.road += 1;
  for (const owner of Object.values(state.board.boats || {})) if (owner === playerId) out.boat += 1;
  return out;
}

export function piecesLeft(state, playerId) {
  const used = piecesOnBoard(state, playerId);
  const out = {};
  for (const k of BASE_PIECES) {
    if (k === 'boat' && !state.rules.boats) continue; // boats only on boat maps
    out[k] = (state.rules.pieces[k] || 0) - used[k];
  }
  return out;
}

export function victoryPoints(state, playerId) {
  const used = piecesOnBoard(state, playerId);
  const vp = state.rules.vp;
  return used.settlement * vp.settlement + used.city * vp.city
    + (state.awards.longestRoad === playerId ? vp.longestRoad : 0);
}

export function handLimit(state, playerId) {
  return foldHook(state, 'handLimit', state.rules.handLimit, playerId);
}

/** Best bank/port ratio for giving this resource. */
export function tradeRatio(state, playerId, resource) {
  const geo = getGeometry(state.board);
  let ratio = state.rules.bankRatio;
  for (const [vid, b] of Object.entries(state.board.buildings)) {
    if (b.owner !== playerId) continue;
    const port = geo.vertices[vid].port;
    if (port === '3:1') ratio = Math.min(ratio, state.rules.genericPortRatio);
    else if (port === resource) ratio = Math.min(ratio, state.rules.specificPortRatio);
  }
  return ratio;
}

function err(code, message) {
  return { code, message };
}

/** Distance rule + vertex is empty and on land. */
function settlementSpotError(state, vid) {
  const geo = getGeometry(state.board);
  const v = geo.vertices[vid];
  if (!v) return err('BAD_VERTEX', 'That spot is not on the board.');
  if (!v.land) return err('NOT_LAND', 'Settlements go on land.');
  if (state.board.buildings[vid]) return err('OCCUPIED', 'That spot is taken.');
  if (v.adj.some((a) => state.board.buildings[a])) {
    return err('DISTANCE_RULE', 'Too close to another settlement or city.');
  }
  return null;
}

function roadEdgeError(state, eid) {
  const e = getGeometry(state.board).edges[eid];
  if (!e) return err('BAD_EDGE', 'That edge is not on the board.');
  if (e.type !== 'land' && e.type !== 'coast') return err('NOT_ROAD_EDGE', 'Roads go on land or coast edges.');
  if (state.board.roads[eid] || (state.board.boats || {})[eid]) return err('OCCUPIED', 'There is already a road or boat there.');
  return null;
}

// --- Boats (RULES.md "Boats") ---------------------------------------------------

/** Sea or coast edge, boats on for this map, and empty (judged against `boats`). */
function boatEdgeError(state, eid, boats = state.board.boats || {}) {
  if (!state.rules.boats) return err('NO_BOATS', 'This map has no boats.');
  const e = getGeometry(state.board).edges[eid];
  if (!e) return err('BAD_EDGE', 'That edge is not on the board.');
  if (e.type !== 'sea' && e.type !== 'coast') return err('NOT_BOAT_EDGE', 'Boats go on sea or coast edges.');
  if (state.board.roads[eid] || boats[eid]) return err('OCCUPIED', 'There is already a road or boat there.');
  return null;
}

/**
 * A boat connects to your own settlement/city, or to another of your boats through a
 * vertex without an opponent's building. Never directly to a road.
 */
function boatConnects(state, playerId, eid, boats = state.board.boats || {}) {
  const geo = getGeometry(state.board);
  for (const vid of geo.edges[eid].v) {
    const b = state.board.buildings[vid];
    if (b && b.owner === playerId) return true;
    if (b) continue;
    if (geo.vertices[vid].edges.some((x) => x !== eid && boats[x] === playerId)) return true;
  }
  return false;
}

/** A boat at the open end of a chain: one of its ends touches neither your building nor another of your boats. */
function boatIsOpenEnd(state, playerId, eid) {
  const geo = getGeometry(state.board);
  const boats = state.board.boats || {};
  return geo.edges[eid].v.some((vid) => {
    const b = state.board.buildings[vid];
    if (b && b.owner === playerId) return false;
    return !geo.vertices[vid].edges.some((x) => x !== eid && boats[x] === playerId);
  });
}

/**
 * The fixed end(s) of a boat: corners where it touches your own settlement/city or another
 * of your boats. With boatMoveStaysAttached a moved boat must keep touching one of them.
 */
function boatAnchors(state, playerId, eid) {
  const geo = getGeometry(state.board);
  const boats = state.board.boats || {};
  return geo.edges[eid].v.filter((vid) => {
    const b = state.board.buildings[vid];
    if (b && b.owner === playerId) return true;
    return geo.vertices[vid].edges.some((x) => x !== eid && boats[x] === playerId);
  });
}

function staysAttached(state, playerId, from, to) {
  if (!state.rules.boatMoveStaysAttached) return true;
  const anchors = boatAnchors(state, playerId, from);
  return !anchors.length || getGeometry(state.board).edges[to].v.some((v) => anchors.includes(v));
}

/** Boats the player may move now, each with the spots it may move to: [{ from, to: [eid] }]. */
export function legalBoatMoves(state, playerId) {
  if (!state.rules.boats || state.phase !== 'main' || state.turn.activePlayerId !== playerId) return [];
  if (state.turn.boatMoved) return [];
  if (state.rules.boatMoveAfterRoll ? state.turn.step !== 'main' : !['roll', 'main'].includes(state.turn.step)) return [];
  const geo = getGeometry(state.board);
  const boats = state.board.boats || {};
  const out = [];
  for (const [from, owner] of Object.entries(boats)) {
    if (owner !== playerId || (state.turn.boatsBuilt || []).includes(from) || !boatIsOpenEnd(state, playerId, from)) continue;
    const without = { ...boats };
    delete without[from];
    const to = Object.keys(geo.edges).filter((e) => e !== from && staysAttached(state, playerId, from, e)
      && !boatEdgeError(state, e, without) && boatConnects(state, playerId, e, without));
    if (to.length) out.push({ from, to });
  }
  return out;
}

/** Road connects to own building, or to own road through a vertex without an opponent building. */
function roadConnects(state, playerId, eid) {
  const geo = getGeometry(state.board);
  for (const vid of geo.edges[eid].v) {
    const b = state.board.buildings[vid];
    if (b && b.owner === playerId) return true;
    if (b && b.owner !== playerId) continue;
    if (geo.vertices[vid].edges.some((x) => x !== eid && state.board.roads[x] === playerId)) return true;
  }
  return false;
}

/** Why playerId can't build piece at spot right now (cost and pieces included), or null. */
export function buildError(state, playerId, piece, at) {
  const player = getPlayer(state, playerId);
  if (!BASE_PIECES.includes(piece)) return err('BAD_PIECE', `Unknown piece: ${piece}`);
  if (typeof at !== 'string') return err('BAD_SPOT', 'Pick a spot.');
  if (piece === 'boat' && !state.rules.boats) return err('NO_BOATS', 'This map has no boats.');
  if (piecesLeft(state, playerId)[piece] <= 0) return err('NO_PIECES', `You have no ${piece}s left.`);
  const geo = getGeometry(state.board);

  if (piece === 'boat') {
    const e = boatEdgeError(state, at);
    if (e) return e;
    if (!boatConnects(state, playerId, at)) return err('NOT_CONNECTED', 'A boat must connect to your coastal settlement or city, or to your boat.');
  } else if (piece === 'road') {
    const e = roadEdgeError(state, at);
    if (e) return e;
    if (!roadConnects(state, playerId, at)) return err('NOT_CONNECTED', 'A road must connect to your road, settlement, or city.');
  } else if (piece === 'settlement') {
    const e = settlementSpotError(state, at);
    if (e) return e;
    const boats = state.board.boats || {};
    if (!geo.vertices[at].edges.some((x) => state.board.roads[x] === playerId || boats[x] === playerId)) {
      return err('NOT_CONNECTED', 'A settlement must touch one of your roads or boats.');
    }
  } else if (piece === 'city') {
    const b = state.board.buildings[at];
    if (!b || b.owner !== playerId || b.type !== 'settlement') {
      return err('NOT_YOUR_SETTLEMENT', 'A city replaces one of your own settlements.');
    }
  }
  if (!hasCards(player.resources, state.rules.costs[piece])) return err('CANT_AFFORD', `Not enough cards for a ${piece}.`);
  return null;
}

/** Every build the player can make right now: [{ piece, at }]. Modules may extend or filter. */
export function legalBuilds(state, playerId) {
  const geo = getGeometry(state.board);
  const out = [];
  for (const eid of Object.keys(geo.edges)) {
    if (!buildError(state, playerId, 'road', eid)) out.push({ piece: 'road', at: eid });
    if (state.rules.boats && !buildError(state, playerId, 'boat', eid)) out.push({ piece: 'boat', at: eid });
  }
  for (const vid of Object.keys(geo.vertices)) {
    if (!buildError(state, playerId, 'settlement', vid)) out.push({ piece: 'settlement', at: vid });
    if (!buildError(state, playerId, 'city', vid)) out.push({ piece: 'city', at: vid });
  }
  return foldHook(state, 'legalBuilds', out, playerId);
}

export function legalSetupVertices(state) {
  return Object.keys(getGeometry(state.board).vertices).filter((v) => !settlementSpotError(state, v));
}

export function legalSetupEdges(state) {
  if (!state.setup || state.setup.step !== 'road') return [];
  const geo = getGeometry(state.board);
  return geo.vertices[state.setup.lastSettlement].edges.filter((e) => !roadEdgeError(state, e));
}

/** On boat maps, a setup road may be a boat instead (from a coastal settlement). */
export function legalSetupBoatEdges(state) {
  if (!state.rules.boats || !state.setup || state.setup.step !== 'road') return [];
  const geo = getGeometry(state.board);
  return geo.vertices[state.setup.lastSettlement].edges.filter((e) => !boatEdgeError(state, e));
}

function opponentsOnHex(state, hexId, playerId) {
  const geo = getGeometry(state.board);
  const out = [];
  for (const vid of geo.hexVertices[hexId]) {
    const b = state.board.buildings[vid];
    if (b && b.owner !== playerId && !out.includes(b.owner) && !getPlayer(state, b.owner)?.kicked) out.push(b.owner);
  }
  return out;
}

/** Legal robber hexes for the roller (RULES.md "Rolling a 7", step 2). */
export function legalRobberHexes(state, playerId) {
  const land = state.board.hexes.filter((h) => isLand(h.terrain) && h.id !== state.board.robberHex);
  const withOpponent = land.filter((h) => opponentsOnHex(state, h.id, playerId).length > 0);
  return (withOpponent.length ? withOpponent : land).map((h) => h.id);
}

/** Opponents with a building on the hex and at least one card, in seat order. */
export function robberVictims(state, hexId, playerId) {
  const on = opponentsOnHex(state, hexId, playerId);
  return state.players
    .filter((p) => on.includes(p.id) && handSize(p.resources) > 0)
    .map((p) => p.id);
}

/** Players who must act now, and why. Used by the server and bots. */
export function pendingActors(state) {
  if (state.phase === 'orderRoll') return state.orderRoll.pending.slice();
  if (state.phase === 'setup') return [state.setup.order[state.setup.index]];
  if (state.phase === 'main') {
    if (state.turn.step === 'discard') return Object.keys(state.turn.pendingDiscards);
    return [state.turn.activePlayerId]; // roll, robber, potRoll, main
  }
  return [];
}

// ---------------------------------------------------------------------------
// Helpers that change the working state

export function emit(ctx, event) {
  ctx.events.push(event);
}

export function updateLongestRoad(state, ctx) {
  const lengths = {};
  for (const p of state.players) if (!p.kicked) lengths[p.id] = longestRoadLength(state.board, p.id);
  const before = state.awards.longestRoad;
  const after = nextLongestRoadHolder(lengths, before, state.rules.longestRoadMin);
  if (after !== before) {
    state.awards.longestRoad = after;
    emit(ctx, { type: 'longestRoad', from: before, to: after, length: after ? lengths[after] : null });
  }
}

export function newTurn(state, playerId) {
  const n = state.turn ? state.turn.number + 1 : 1;
  state.turn = {
    number: n,
    activePlayerId: playerId,
    dice: null,
    step: 'roll',
    pendingDiscards: {},
    offers: [],
    offerSeq: 1,
  };
}

/** Once everyone has rolled: re-roll ties for highest (assumed flag) or fix the order and start setup. */
export function finishOrderRoll(state, ctx) {
  const o = state.orderRoll;
  if (o.pending.length || !Object.keys(o.rolls).length) return;
  const max = Math.max(...Object.values(o.rolls));
  const seatOf = (id) => getPlayer(state, id).seat;
  const tied = Object.keys(o.rolls).filter((id) => o.rolls[id] === max).sort((x, y) => seatOf(x) - seatOf(y));
  if (tied.length > 1 && state.rules.orderRollTiesReroll) {
    o.pending = tied;
    o.rolls = {};
    emit(ctx, { type: 'orderTie', players: tied, total: max });
    return;
  }
  const bySeat = state.players.filter((p) => !p.kicked).sort((x, y) => x.seat - y.seat);
  const first = bySeat.findIndex((p) => p.id === tied[0]);
  state.turnOrder = bySeat.map((_, i) => bySeat[(first + i) % bySeat.length].id);
  emit(ctx, { type: 'turnOrder', order: state.turnOrder.slice() });
  startSetup(state, ctx);
}

function startSetup(state, ctx) {
  const order = state.turnOrder;
  state.phase = 'setup';
  state.setup = { order: [...order, ...order.slice().reverse()], index: 0, step: 'settlement', lastSettlement: null };
  emit(ctx, { type: 'setupStarted', turnOrder: order.slice() });
}

/** End the active player's turn now and start the next one (used by endTurn and the pot rule). */
export function passTurn(state, push) {
  const order = state.turnOrder;
  const current = state.turn.activePlayerId;
  const next = order[(order.indexOf(current) + 1) % order.length];
  push({ type: 'turnEnded', playerId: current, offersCleared: state.turn.offers.length });
  newTurn(state, next);
  push({ type: 'turnStarted', playerId: next, number: state.turn.number });
}

export function startMainPhase(state, ctx) {
  state.phase = 'main';
  state.setup = null;
  newTurn(state, state.turnOrder[0]);
  emit(ctx, { type: 'turnStarted', playerId: state.turn.activePlayerId, number: state.turn.number });
}

function rollTwo(state) {
  return [rollDie(state.rng), rollDie(state.rng)];
}

// ---------------------------------------------------------------------------
// Action handlers: (state, action, ctx) -> error | undefined. They change `state`
// (the engine's private working copy) in place.

function requirePhase(state, phase) {
  if (state.phase !== phase) return err('WRONG_PHASE', `Not allowed during ${state.phase}.`);
  return null;
}

function requireActive(state, playerId, step) {
  const e = requirePhase(state, 'main');
  if (e) return e;
  if (state.turn.activePlayerId !== playerId) return err('NOT_YOUR_TURN', "It's not your turn.");
  if (step && state.turn.step !== step) {
    return err('WRONG_STEP', state.turn.step === 'roll' ? 'Roll the dice first.' : `Finish the current step first (${state.turn.step}).`);
  }
  return null;
}

const handlers = {
  rollForOrder(state, a, ctx) {
    const e = requirePhase(state, 'orderRoll');
    if (e) return e;
    const o = state.orderRoll;
    if (!o.pending.includes(a.playerId)) return err('NOT_PENDING', "You don't need to roll now.");
    const dice = rollTwo(state);
    o.rolls[a.playerId] = dice[0] + dice[1];
    o.pending = o.pending.filter((id) => id !== a.playerId);
    emit(ctx, { type: 'orderRolled', playerId: a.playerId, dice });
    finishOrderRoll(state, ctx);
  },

  placeSetup(state, a, ctx) {
    const e = requirePhase(state, 'setup');
    if (e) return e;
    const s = state.setup;
    if (s.order[s.index] !== a.playerId) return err('NOT_YOUR_TURN', "It's not your turn to place.");
    const geo = getGeometry(state.board);

    if (s.step === 'settlement') {
      if (typeof a.vertex !== 'string') return err('BAD_SPOT', 'Place a settlement on a corner.');
      const spot = settlementSpotError(state, a.vertex);
      if (spot) return spot;
      state.board.buildings[a.vertex] = { owner: a.playerId, type: 'settlement' };
      emit(ctx, { type: 'built', playerId: a.playerId, piece: 'settlement', at: a.vertex, setup: true });
      // Second settlement: take one card per producing hex next to it.
      const already = Object.entries(state.board.buildings).some(([v, b]) => v !== a.vertex && b.owner === a.playerId);
      if (already) {
        const gain = emptyHand();
        for (const hid of geo.vertices[a.vertex].hexes) {
          const res = resourceOf(state.board.hexes.find((h) => h.id === hid).terrain);
          if (res) gain[res] += 1;
        }
        addCards(getPlayer(state, a.playerId).resources, gain);
        emit(ctx, { type: 'startingResources', playerId: a.playerId, cards: gain });
      }
      s.step = 'road';
      s.lastSettlement = a.vertex;
      updateLongestRoad(state, ctx);
      return;
    }

    if (typeof a.edge !== 'string') return err('BAD_SPOT', 'Place a road on an edge.');
    const asBoat = a.piece === 'boat';
    const edgeErr = asBoat ? boatEdgeError(state, a.edge) : roadEdgeError(state, a.edge);
    if (edgeErr) return edgeErr;
    if (!geo.edges[a.edge].v.includes(s.lastSettlement)) {
      return err('NOT_CONNECTED', 'The setup road must touch the settlement you just placed.');
    }
    if (asBoat) state.board.boats = { ...(state.board.boats || {}), [a.edge]: a.playerId };
    else state.board.roads[a.edge] = a.playerId;
    emit(ctx, { type: 'built', playerId: a.playerId, piece: asBoat ? 'boat' : 'road', at: a.edge, setup: true });
    updateLongestRoad(state, ctx);
    s.index += 1;
    s.step = 'settlement';
    s.lastSettlement = null;
    if (s.index === s.order.length) startMainPhase(state, ctx);
  },

  rollDice(state, a, ctx) {
    const e = requireActive(state, a.playerId, 'roll');
    if (e) return e;
    const dice = rollTwo(state);
    state.turn.dice = dice;
    const sum = dice[0] + dice[1];
    stats(state).rolls[sum] += 1;
    emit(ctx, { type: 'rolled', playerId: a.playerId, dice, sum });

    if (sum === 7) {
      const pending = {};
      for (const p of state.players) {
        const size = handSize(p.resources);
        if (size > handLimit(state, p.id)) pending[p.id] = Math.floor(size / 2);
      }
      state.turn.pendingDiscards = pending;
      state.turn.step = Object.keys(pending).length ? 'discard' : 'robber';
      if (state.turn.step === 'discard') emit(ctx, { type: 'mustDiscard', counts: { ...pending } });
    } else {
      const geo = getGeometry(state.board);
      const gains = {};
      for (const h of state.board.hexes) {
        if (!hexNumbers(h).includes(sum) || h.id === state.board.robberHex) continue;
        const res = resourceOf(h.terrain);
        if (!res) continue;
        for (const vid of geo.hexVertices[h.id]) {
          const b = state.board.buildings[vid];
          if (!b) continue;
          const n = state.rules.production[b.type] || 0;
          (gains[b.owner] ??= emptyHand())[res] += n;
        }
      }
      for (const [pid, cards] of Object.entries(gains)) {
        addCards(getPlayer(state, pid).resources, cards);
        addCards((stats(state).produced[pid] ||= emptyHand()), cards);
      }
      emit(ctx, { type: 'produced', sum, gains });
      state.turn.step = 'main';
    }
    runStateHook(state, 'afterRoll', dice, (e) => emit(ctx, e));
  },

  discard(state, a, ctx) {
    const e = requirePhase(state, 'main');
    if (e) return e;
    if (state.turn.step !== 'discard') return err('WRONG_STEP', 'No one needs to discard now.');
    const need = state.turn.pendingDiscards[a.playerId];
    if (!need) return err('NOT_PENDING', "You don't need to discard.");
    const cards = parseCards(a.cards);
    if (!cards) return err('BAD_CARDS', 'Bad card list.');
    if (handSize(cards) !== need) return err('WRONG_COUNT', `Discard exactly ${need} cards.`);
    const player = getPlayer(state, a.playerId);
    if (!hasCards(player.resources, cards)) return err('MISSING_CARDS', "You don't have those cards.");
    removeCards(player.resources, cards);
    bump(state, 'discarded', a.playerId, need);
    delete state.turn.pendingDiscards[a.playerId];
    emit(ctx, { type: 'discarded', playerId: a.playerId, count: need, private: { to: [a.playerId], cards } });
    if (!Object.keys(state.turn.pendingDiscards).length) state.turn.step = 'robber';
  },

  moveRobber(state, a, ctx) {
    const e = requireActive(state, a.playerId, 'robber');
    if (e) return e;
    if (!legalRobberHexes(state, a.playerId).includes(a.hex)) {
      return err('BAD_ROBBER_HEX', 'The robber must move to a land hex with an opponent on it.');
    }
    const victims = robberVictims(state, a.hex, a.playerId);
    const victimId = a.victimId ?? null;
    if (victims.length && !victims.includes(victimId)) return err('BAD_VICTIM', 'Pick a player to steal from.');
    if (!victims.length && victimId !== null) return err('BAD_VICTIM', 'No one there to steal from.');

    const from = state.board.robberHex;
    state.board.robberHex = a.hex;
    bump(state, 'robberMoves', a.playerId);
    emit(ctx, { type: 'robberMoved', playerId: a.playerId, from, to: a.hex });

    let stolenCard = null;
    if (victimId) {
      const victim = getPlayer(state, victimId);
      const cards = cardList(victim.resources);
      stolenCard = cards[randInt(state.rng, cards.length)];
      victim.resources[stolenCard] -= 1;
      getPlayer(state, a.playerId).resources[stolenCard] += 1;
      bump(state, 'stole', a.playerId);
      bump(state, 'robbed', victimId);
      emit(ctx, { type: 'stole', thief: a.playerId, victim: victimId, private: { to: [a.playerId, victimId], card: stolenCard } });
    }
    state.turn.step = 'main';
    runStateHook(state, 'afterSteal', { thief: a.playerId, victim: victimId, stolenCard }, (e) => emit(ctx, e));
  },

  build(state, a, ctx) {
    const e = requireActive(state, a.playerId, 'main');
    if (e) return e;
    const be = buildError(state, a.playerId, a.piece, a.at);
    if (be) return be;
    // Modules may forbid builds through the legalBuilds hook.
    if (hasHook(state, 'legalBuilds') && !legalBuilds(state, a.playerId).some((b) => b.piece === a.piece && b.at === a.at)) {
      return err('NOT_ALLOWED', 'You cannot build that there.');
    }
    removeCards(getPlayer(state, a.playerId).resources, state.rules.costs[a.piece]);
    if (a.piece === 'road') state.board.roads[a.at] = a.playerId;
    else if (a.piece === 'boat') {
      state.board.boats = { ...(state.board.boats || {}), [a.at]: a.playerId };
      state.turn.boatsBuilt = [...(state.turn.boatsBuilt || []), a.at];
    } else state.board.buildings[a.at] = { owner: a.playerId, type: a.piece };
    emit(ctx, { type: 'built', playerId: a.playerId, piece: a.piece, at: a.at });
    if (a.piece !== 'city') updateLongestRoad(state, ctx);
  },

  moveBoat(state, a, ctx) {
    const e = requireActive(state, a.playerId, state.rules.boatMoveAfterRoll ? 'main' : null);
    if (e) return e;
    if (!state.rules.boats) return err('NO_BOATS', 'This map has no boats.');
    if (!['roll', 'main'].includes(state.turn.step)) return err('WRONG_STEP', 'Finish the current step first.');
    if (state.turn.boatMoved) return err('ALREADY_MOVED', 'You already moved a boat this turn.');
    const boats = state.board.boats || {};
    if (typeof a.from !== 'string' || boats[a.from] !== a.playerId) return err('NOT_YOUR_BOAT', 'Pick one of your boats.');
    if ((state.turn.boatsBuilt || []).includes(a.from)) return err('BUILT_THIS_TURN', "You can't move a boat you built this turn.");
    if (!boatIsOpenEnd(state, a.playerId, a.from)) return err('NOT_OPEN_END', 'Only a boat at the open end of a chain can move.');
    if (a.to === a.from) return err('OCCUPIED', 'Pick a different spot.');
    if (typeof a.to === 'string' && getGeometry(state.board).edges[a.to] && !staysAttached(state, a.playerId, a.from, a.to)) {
      return err('MUST_STAY_ATTACHED', 'A moved boat stays attached where it was: pick another edge at its fixed end.');
    }
    const without = { ...boats };
    delete without[a.from];
    const be = typeof a.to === 'string' ? boatEdgeError(state, a.to, without) : err('BAD_SPOT', 'Pick a spot.');
    if (be) return be;
    if (!boatConnects(state, a.playerId, a.to, without)) return err('NOT_CONNECTED', 'A boat must connect to your coastal settlement or city, or to your boat.');
    state.board.boats = { ...without, [a.to]: a.playerId };
    state.turn.boatMoved = true;
    emit(ctx, { type: 'boatMoved', playerId: a.playerId, from: a.from, to: a.to });
    updateLongestRoad(state, ctx);
  },

  bankTrade(state, a, ctx) {
    const e = requireActive(state, a.playerId, 'main');
    if (e) return e;
    const count = a.count ?? 1;
    if (!RESOURCES.includes(a.give) || !RESOURCES.includes(a.get)) return err('BAD_RESOURCE', 'Pick resources to trade.');
    if (a.give === a.get) return err('SAME_RESOURCE', "You can't trade a resource for itself.");
    if (!Number.isInteger(count) || count < 1 || count > 20) return err('BAD_COUNT', 'Bad count.');
    const ratio = tradeRatio(state, a.playerId, a.give);
    const player = getPlayer(state, a.playerId);
    if (player.resources[a.give] < ratio * count) return err('CANT_AFFORD', `You need ${ratio * count} ${a.give}.`);
    player.resources[a.give] -= ratio * count;
    player.resources[a.get] += count;
    bump(state, 'bankTrades', a.playerId);
    emit(ctx, { type: 'bankTraded', playerId: a.playerId, give: a.give, giveCount: ratio * count, get: a.get, getCount: count, ratio });
  },

  proposeTrade(state, a, ctx) {
    const e = requireActive(state, a.playerId, 'main');
    if (e) return e;
    const to = a.to ?? null;
    if (to !== null && (to === a.playerId || !getPlayer(state, to))) return err('BAD_TARGET', 'Bad trade partner.');
    const offer = makeOffer(state, a.playerId, to, a.give, a.get);
    if (offer.code) return offer;
    if (state.turn.offers.length >= state.rules.maxOpenOffers) return err('TOO_MANY_OFFERS', 'Too many open offers.');
    state.turn.offers.push(offer);
    emit(ctx, { type: 'tradeProposed', offer: { ...offer } });
  },

  respondTrade(state, a, ctx) {
    const e = requirePhase(state, 'main');
    if (e) return e;
    if (state.turn.step !== 'main') return err('WRONG_STEP', 'No trading right now.');
    const offer = state.turn.offers.find((o) => o.id === a.offerId);
    if (!offer) return err('NO_OFFER', 'That offer is gone.');
    const active = state.turn.activePlayerId;
    // Every trade involves the active player: their offers go to others; counters go to them.
    const canRespond = offer.from === active
      ? a.playerId !== active && (offer.to === null || offer.to === a.playerId)
      : a.playerId === active && offer.to === active;
    if (!canRespond) return err('NOT_FOR_YOU', 'That offer is not for you.');

    if (a.response === 'accept') {
      const giver = getPlayer(state, offer.from);
      const taker = getPlayer(state, a.playerId);
      if (!hasCards(giver.resources, offer.give)) return err('MISSING_CARDS', `${giver.name} no longer has those cards.`);
      if (!hasCards(taker.resources, offer.get)) return err('MISSING_CARDS', "You don't have those cards.");
      removeCards(giver.resources, offer.give);
      addCards(taker.resources, offer.give);
      removeCards(taker.resources, offer.get);
      addCards(giver.resources, offer.get);
      state.turn.offers = state.turn.offers.filter((o) => o.id !== offer.id);
      bump(state, 'trades', offer.from);
      bump(state, 'trades', a.playerId);
      emit(ctx, { type: 'traded', offerId: offer.id, from: offer.from, with: a.playerId, give: offer.give, get: offer.get });
      return;
    }
    if (a.response === 'decline') {
      if (!offer.declinedBy.includes(a.playerId)) offer.declinedBy.push(a.playerId);
      // An offer closes once everyone it was sent to has declined.
      const askedOf = offer.to !== null ? [offer.to]
        : state.players.filter((p) => !p.kicked && p.id !== offer.from).map((p) => p.id);
      const closed = askedOf.every((id) => offer.declinedBy.includes(id));
      if (closed) state.turn.offers = state.turn.offers.filter((o) => o.id !== offer.id);
      emit(ctx, { type: 'tradeDeclined', offerId: offer.id, playerId: a.playerId, from: offer.from, closed });
      return;
    }
    if (a.response === 'counter') {
      if (a.playerId === active) return err('NOT_ALLOWED', 'Make a new offer instead of a counter.');
      const counter = makeOffer(state, a.playerId, active, a.give, a.get);
      if (counter.code) return counter;
      if (state.turn.offers.length >= state.rules.maxOpenOffers) return err('TOO_MANY_OFFERS', 'Too many open offers.');
      counter.counterOf = offer.id;
      state.turn.offers.push(counter);
      emit(ctx, { type: 'tradeProposed', offer: { ...counter } });
      return;
    }
    return err('BAD_RESPONSE', 'Accept, decline, or counter.');
  },

  cancelTrade(state, a, ctx) {
    const e = requirePhase(state, 'main');
    if (e) return e;
    const offer = state.turn.offers.find((o) => o.id === a.offerId);
    if (!offer) return err('NO_OFFER', 'That offer is gone.');
    if (offer.from !== a.playerId) return err('NOT_YOURS', 'You can only cancel your own offers.');
    state.turn.offers = state.turn.offers.filter((o) => o.id !== offer.id);
    emit(ctx, { type: 'tradeCancelled', offerId: offer.id });
  },

  endTurn(state, a, ctx) {
    const e = requireActive(state, a.playerId, 'main');
    if (e) return e;
    passTurn(state, (e) => emit(ctx, e));
  },
};

/** Validated offer object, or an error. */
function makeOffer(state, from, to, giveRaw, getRaw) {
  const give = parseCards(giveRaw);
  const get = parseCards(getRaw);
  if (!give || !get) return err('BAD_CARDS', 'Bad card list.');
  if (handSize(give) < 1 || handSize(get) < 1) return err('NO_GIFTS', 'Each side must give at least one card.');
  if (RESOURCES.some((r) => give[r] > 0 && get[r] > 0)) return err('SAME_RESOURCE', "You can't trade a resource for the same resource.");
  if (!hasCards(getPlayer(state, from).resources, give)) return err('MISSING_CARDS', "You don't have those cards.");
  return { id: `o${state.turn.offerSeq++}`, from, to, give, get, declinedBy: [] };
}

// ---------------------------------------------------------------------------

export function applyAction(state, action) {
  if (!isPlainObject(action) || typeof action.type !== 'string') {
    return { error: err('BAD_ACTION', 'Bad action.') };
  }
  if (state.phase === 'ended') return { error: err('GAME_OVER', 'The game is over.') };
  const handler = Object.hasOwn(handlers, action.type) ? handlers[action.type] : moduleAction(state, action.type);
  if (!handler) return { error: err('UNKNOWN_ACTION', `Unknown action: ${action.type}`) };
  const actor = getPlayer(state, action.playerId);
  if (!actor) return { error: err('NO_PLAYER', 'Unknown player.') };
  if (actor.kicked) return { error: err('KICKED', 'You were removed from this game.') };

  const next = JSON.parse(JSON.stringify(state));
  const ctx = { events: [] };
  const wasActive = next.phase === 'main' && next.turn.activePlayerId === action.playerId;
  const error = handler(next, action, ctx);
  if (error) return { error };

  // Win only on your own turn, checked after every action by the active player.
  if (wasActive && next.phase === 'main' && victoryPoints(next, action.playerId) >= next.rules.vpTarget) {
    next.phase = 'ended';
    next.winner = action.playerId;
    ctx.events.push({ type: 'gameOver', winner: action.playerId, vp: victoryPoints(next, action.playerId) });
  }

  return commit(next, ctx.events);
}

/** Bump the version and append events to the log (used by applyAction and admin.js). */
export function commit(next, events) {
  next.version += 1;
  next.log.push(...events.map((e) => ({ ...e, v: next.version })));
  if (next.log.length > next.rules.logLimit) next.log.splice(0, next.log.length - next.rules.logLimit);
  return { state: next, events };
}
