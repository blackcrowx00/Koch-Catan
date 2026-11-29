// Per-player views (CLAUDE.md hard rule 2). Pure: used by the server and by
// pass-and-play on a single phone. Each player sees their own hand in full and
// only card counts for everyone else. Event and log entries lose their `private` part
// unless the viewer is listed in private.to. The admin view is built with no viewer,
// so it shows counts only. The rng is never sent (it would let a client predict dice).

import {
  getPlayer, victoryPoints, piecesLeft, legalBuilds, legalSetupVertices, legalSetupEdges, legalSetupBoatEdges, legalBoatMoves,
  legalRobberHexes, robberVictims, tradeRatio,
} from './engine.js';
import { longestRoadLength } from './longestRoad.js';
import { RESOURCES, handSize } from './cards.js';

export function filterEvent(event, viewerId) {
  if (!event.private) return event;
  const { private: secret, ...rest } = event;
  return viewerId && secret.to.includes(viewerId) ? { ...rest, private: secret } : rest;
}

/** What the viewer has to do right now, plus the legal choices for it. */
function promptFor(state, id) {
  const me = getPlayer(state, id);
  if (!me || me.kicked) return { kind: me && me.kicked ? 'kicked' : 'none' };
  if (state.phase === 'ended') return { kind: 'ended' };
  if (state.phase === 'orderRoll') {
    return state.orderRoll.pending.includes(id) ? { kind: 'orderRoll' } : { kind: 'wait' };
  }
  if (state.phase === 'setup') {
    if (state.setup.order[state.setup.index] !== id) return { kind: 'wait' };
    return state.setup.step === 'settlement'
      ? { kind: 'setupSettlement', vertices: legalSetupVertices(state) }
      : { kind: 'setupRoad', edges: legalSetupEdges(state), boatEdges: legalSetupBoatEdges(state) };
  }
  const t = state.turn;
  if (t.step === 'potRoll') return t.activePlayerId === id ? { kind: 'potRoll' } : { kind: 'wait' };
  if (t.step === 'discard') {
    return t.pendingDiscards[id] ? { kind: 'discard', count: t.pendingDiscards[id] } : { kind: 'wait' };
  }
  if (t.activePlayerId !== id) return { kind: 'wait' };
  if (t.step === 'roll') return { kind: 'roll' };
  if (t.step === 'robber') {
    return {
      kind: 'robber',
      hexes: legalRobberHexes(state, id).map((hex) => ({ hex, victims: robberVictims(state, hex, id) })),
    };
  }
  const ratios = {};
  for (const r of RESOURCES) ratios[r] = tradeRatio(state, id, r);
  return { kind: 'main', builds: legalBuilds(state, id), ratios, boatMoves: legalBoatMoves(state, id) };
}

/**
 * The game as one viewer may see it. viewerId null = public/admin view.
 * connected: Set of player ids with a live socket (from the server, not game state).
 */
export function gameView(state, viewerId, connected = new Set()) {
  const players = state.players.map((p) => ({
    id: p.id,
    name: p.name,
    color: p.color,
    seat: p.seat,
    kicked: Boolean(p.kicked),
    connected: connected.has(p.id),
    handCount: handSize(p.resources),
    vp: victoryPoints(state, p.id),
    piecesLeft: piecesLeft(state, p.id),
    roadLength: longestRoadLength(state.board, p.id),
    ...(p.id === viewerId ? { resources: { ...p.resources } } : {}),
  }));
  const { layoutKey, ...board } = state.board;
  return {
    version: state.version,
    phase: state.phase,
    rules: state.rules,
    board,
    players,
    turnOrder: state.turnOrder,
    orderRoll: state.phase === 'orderRoll' ? state.orderRoll : null,
    setup: state.setup,
    turn: state.turn && {
      number: state.turn.number,
      activePlayerId: state.turn.activePlayerId,
      dice: state.turn.dice,
      step: state.turn.step,
      pendingDiscards: { ...state.turn.pendingDiscards },
      offers: state.turn.offers,
    },
    awards: state.awards,
    // Pot rule: everyone sees how many cards are in the pot, never which.
    pot: (state.rules.modules || []).includes('pot') ? handSize(state.pot) : null,
    winner: state.winner,
    // Recap stats: all public (roll totals, production, and counts only).
    stats: state.stats || null,
    log: state.log.slice(-60).map((e) => filterEvent(e, viewerId)),
    prompt: viewerId ? promptFor(state, viewerId) : null,
  };
}
