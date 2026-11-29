// Family rule: city walls (docs/RULES.md "Family rule: city walls").
//  - Cost 2 brick; at most 3 per player; only under your own city, one per city.
//  - Each wall raises your hand limit by 2. Permanent, 0 VP.
// Walls live in state.board.walls: { [vertexId]: playerId }.
import { getPlayer } from '../engine.js';
import { hasCards, removeCards } from '../cards.js';

const err = (code, message) => ({ code, message });
const wallsOf = (state, playerId) => Object.values(state.board.walls || {}).filter((o) => o === playerId).length;

/** Why playerId can't build a wall at vertex now (cards and pieces included), or null. */
function wallError(state, playerId, vertex) {
  const b = typeof vertex === 'string' ? state.board.buildings[vertex] : null;
  if (!b || b.owner !== playerId || b.type !== 'city') return err('NOT_YOUR_CITY', 'A wall goes under one of your own cities.');
  if ((state.board.walls || {})[vertex]) return err('HAS_WALL', 'That city already has a wall.');
  if (wallsOf(state, playerId) >= state.rules.pieces.wall) return err('NO_PIECES', `You have built all ${state.rules.pieces.wall} walls.`);
  if (!hasCards(getPlayer(state, playerId).resources, state.rules.costs.wall)) return err('CANT_AFFORD', 'A wall costs 2 brick.');
  return null;
}

export default {
  name: 'walls',

  config(c) {
    return {
      ...c,
      pieces: { wall: 3, ...c.pieces },
      costs: { wall: { brick: 2 }, ...c.costs },
      wallHandBonus: c.wallHandBonus ?? 2,
    };
  },

  handLimit(state, playerId, base) {
    return base + state.rules.wallHandBonus * wallsOf(state, playerId);
  },

  legalBuilds(state, playerId, base) {
    const spots = Object.keys(state.board.buildings).filter((v) => !wallError(state, playerId, v));
    return base.concat(spots.map((at) => ({ piece: 'wall', at })));
  },

  actions: {
    buildWall(state, action, ctx) {
      if (state.phase !== 'main') return err('WRONG_PHASE', `Not allowed during ${state.phase}.`);
      if (state.turn.activePlayerId !== action.playerId) return err('NOT_YOUR_TURN', "It's not your turn.");
      if (state.turn.step !== 'main') return err('WRONG_STEP', state.turn.step === 'roll' ? 'Roll the dice first.' : 'Finish the current step first.');
      const e = wallError(state, action.playerId, action.vertex);
      if (e) return e;
      removeCards(getPlayer(state, action.playerId).resources, state.rules.costs.wall);
      state.board.walls = { ...(state.board.walls || {}), [action.vertex]: action.playerId };
      ctx.events.push({ type: 'built', playerId: action.playerId, piece: 'wall', at: action.vertex });
      return undefined;
    },
  },
};
