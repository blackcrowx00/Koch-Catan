// Plays one seeded random-bot game and checks invariants after every action.
import { createGame, applyAction, piecesOnBoard, victoryPoints } from '../../shared/engine.js';
import { getGeometry } from '../../shared/board.js';
import { RESOURCES } from '../../shared/cards.js';
import { chooseAction, makeRand } from './bot.js';

function checkInvariants(state) {
  for (const p of state.players) {
    for (const r of RESOURCES) if (!(p.resources[r] >= 0)) return `negative ${r} for ${p.id}`;
    const used = piecesOnBoard(state, p.id);
    for (const k of Object.keys(used)) if (used[k] > state.rules.pieces[k]) return `${p.id} over the ${k} limit`;
  }
  const geo = getGeometry(state.board);
  for (const vid of Object.keys(state.board.buildings)) {
    if (geo.vertices[vid].adj.some((a) => state.board.buildings[a])) return `distance rule broken at ${vid}`;
  }
  for (const eid of Object.keys(state.board.roads)) {
    if (!geo.edges[eid] || geo.edges[eid].type === 'sea') return `road on bad edge ${eid}`;
  }
  for (const eid of Object.keys(state.board.boats || {})) {
    if (!geo.edges[eid] || geo.edges[eid].type === 'land') return `boat on bad edge ${eid}`;
    if (state.board.roads[eid]) return `road and boat on the same edge ${eid}`;
  }
  for (const [vid, owner] of Object.entries(state.board.walls || {})) {
    const b = state.board.buildings[vid];
    if (!b || b.owner !== owner || b.type !== 'city') return `wall not under its owner's city at ${vid}`;
  }
  for (const p of state.players) {
    const walls = Object.values(state.board.walls || {}).filter((o) => o === p.id).length;
    if (walls > (state.rules.pieces.wall ?? 0)) return `${p.id} over the wall limit`;
  }
  if (state.pot && Object.values(state.pot).some((n) => n < 0)) return 'negative pot';
  if (state.phase === 'main' && state.turn.step !== 'discard' && Object.keys(state.turn.pendingDiscards).length) {
    return 'pending discards outside discard step';
  }
  return null;
}

/**
 * Returns { seed, ok, reason?, turns, actions, winner }.
 * A game that hasn't ended by maxTurns, a bot with no move, or a failed invariant is "stuck".
 */
export function runGame(seed, { players = 3, rules = {}, board = 'base', maxTurns = 500, maxActions = 60000 } = {}) {
  const rand = makeRand(seed ^ 0x5bd1e995);
  let state = createGame({
    players: Array.from({ length: players }, (_, i) => ({ id: `p${i + 1}`, name: `Bot${i + 1}` })),
    seed,
    rules,
    board,
  });
  let memo = {};
  let turn = 0;
  let actions = 0;
  let errors = 0;
  const fail = (reason) => ({ seed, ok: false, reason, turns: turn, actions });

  while (state.phase !== 'ended') {
    if (state.turn && state.turn.number !== turn) { turn = state.turn.number; memo = {}; }
    if (turn > maxTurns) return fail(`no winner after ${maxTurns} turns`);
    if (++actions > maxActions) return fail('too many actions');

    const action = chooseAction(state, rand, memo);
    if (!action) return fail(`no move in phase ${state.phase}${state.turn ? ` step ${state.turn.step}` : ''}`);
    let res;
    try {
      res = applyAction(state, action);
    } catch (e) {
      return fail(`engine threw on ${JSON.stringify(action)}: ${e.stack}`);
    }
    if (res.error) {
      // Bots only try plausible moves; a rejected one is fine occasionally, but not in a loop.
      if (++errors > 200) return fail(`bot keeps making illegal moves, last ${res.error.code} for ${JSON.stringify(action)}`);
      memo.bank = 99; memo.proposals = 99;
      continue;
    }
    if (res.state.version !== state.version + 1) return fail('version did not go up by 1');
    state = res.state;
    const bad = checkInvariants(state);
    if (bad) return fail(`invariant: ${bad}`);
  }
  if (victoryPoints(state, state.winner) < state.rules.vpTarget) return fail('winner below target');
  return { seed, ok: true, turns: turn, actions, winner: state.winner };
}
