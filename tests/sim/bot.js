// Random bot for the simulator. Picks a random legal-looking action for whoever must act.
// Uses its own seeded RNG (not the game's) so a game replays exactly from its seed.
import {
  pendingActors, legalBuilds, legalSetupVertices, legalSetupEdges,
  legalRobberHexes, robberVictims, tradeRatio, getPlayer,
} from '../../shared/engine.js';
import { RESOURCES, handSize, cardList, hasCards } from '../../shared/cards.js';

export function makeRand(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (n) => Math.floor(next() * n),
    pick(items) { return items[Math.floor(next() * items.length)]; },
    chance: (p) => next() < p,
  };
}

function randomCards(rand, hand, n) {
  const pool = cardList(hand);
  const out = {};
  for (let i = 0; i < n; i++) {
    const card = pool.splice(rand.int(pool.length), 1)[0];
    out[card] = (out[card] || 0) + 1;
  }
  return out;
}

/** turnMemo: per-turn counters kept by the simulator (not game state). */
export function chooseAction(state, rand, turnMemo) {
  if (state.phase === 'orderRoll') {
    return { type: 'rollForOrder', playerId: rand.pick(pendingActors(state)) };
  }
  if (state.phase === 'setup') {
    const playerId = pendingActors(state)[0];
    if (state.setup.step === 'settlement') {
      const spots = legalSetupVertices(state);
      return spots.length ? { type: 'placeSetup', playerId, vertex: rand.pick(spots) } : null;
    }
    const edges = legalSetupEdges(state);
    return edges.length ? { type: 'placeSetup', playerId, edge: rand.pick(edges) } : null;
  }
  if (state.phase !== 'main') return null;

  const t = state.turn;
  const active = t.activePlayerId;
  const me = getPlayer(state, active);

  if (t.step === 'roll') return { type: 'rollDice', playerId: active };
  if (t.step === 'discard') {
    const playerId = rand.pick(Object.keys(t.pendingDiscards));
    return { type: 'discard', playerId, cards: randomCards(rand, getPlayer(state, playerId).resources, t.pendingDiscards[playerId]) };
  }
  if (t.step === 'potRoll') return { type: 'potRoll', playerId: active };
  if (t.step === 'robber') {
    const hex = rand.pick(legalRobberHexes(state, active));
    const victims = robberVictims(state, hex, active);
    return { type: 'moveRobber', playerId: active, hex, victimId: victims.length ? rand.pick(victims) : null };
  }

  // Step main. First, let players answer open offers.
  for (const offer of t.offers) {
    if (offer.from === active) {
      const others = state.players.filter((p) => p.id !== active && (offer.to === null || offer.to === p.id) && !offer.declinedBy.includes(p.id));
      if (!others.length) continue;
      const p = rand.pick(others);
      const r = rand.next();
      if (r < 0.4 && hasCards(p.resources, offer.get) && hasCards(me.resources, offer.give)) {
        return { type: 'respondTrade', playerId: p.id, offerId: offer.id, response: 'accept' };
      }
      if (r < 0.55 && handSize(p.resources) > 0) {
        const give = randomCards(rand, p.resources, 1);
        const want = RESOURCES.filter((x) => !give[x] && me.resources[x] > 0);
        if (want.length && t.offers.length < state.rules.maxOpenOffers && !turnMemo.countered?.[p.id + offer.id]) {
          turnMemo.countered = { ...(turnMemo.countered || {}), [p.id + offer.id]: true };
          return { type: 'respondTrade', playerId: p.id, offerId: offer.id, response: 'counter', give, get: { [rand.pick(want)]: 1 } };
        }
      }
      return { type: 'respondTrade', playerId: p.id, offerId: offer.id, response: 'decline' };
    }
    if (offer.to === active) {
      const ok = hasCards(me.resources, offer.get) && hasCards(getPlayer(state, offer.from).resources, offer.give);
      return { type: 'respondTrade', playerId: active, offerId: offer.id, response: ok && rand.chance(0.5) ? 'accept' : 'decline' };
    }
  }

  const builds = legalBuilds(state, active);
  const of = (piece) => builds.filter((b) => b.piece === piece);
  for (const piece of ['city', 'settlement']) {
    if (of(piece).length && rand.chance(0.9)) return { type: 'build', playerId: active, ...rand.pick(of(piece)) };
  }
  if (of('wall').length && rand.chance(0.5)) return { type: 'buildWall', playerId: active, vertex: rand.pick(of('wall')).at };
  if (of('road').length && rand.chance(0.6)) return { type: 'build', playerId: active, ...rand.pick(of('road')) };

  turnMemo.bank = turnMemo.bank || 0;
  if (turnMemo.bank < 3 && rand.chance(0.7)) {
    // Trade toward the next thing worth building: a city, else a settlement, else a road.
    const owns = Object.values(state.board.buildings).some((b) => b.owner === active && b.type === 'settlement');
    const goal = owns && rand.chance(0.6) ? 'city' : rand.chance(0.8) ? 'settlement' : 'road';
    const cost = state.rules.costs[goal];
    const missing = RESOURCES.filter((r) => (me.resources[r] || 0) < (cost[r] || 0));
    const giveable = RESOURCES.filter((r) => me.resources[r] - (cost[r] || 0) >= tradeRatio(state, active, r));
    if (giveable.length && missing.length) {
      turnMemo.bank += 1;
      return { type: 'bankTrade', playerId: active, give: rand.pick(giveable), get: rand.pick(missing) };
    }
  }

  turnMemo.proposals = turnMemo.proposals || 0;
  if (turnMemo.proposals < 2 && handSize(me.resources) > 0 && rand.chance(0.3)) {
    turnMemo.proposals += 1;
    const give = randomCards(rand, me.resources, 1);
    const get = { [rand.pick(RESOURCES.filter((r) => !give[r]))]: 1 };
    const to = rand.chance(0.3) ? rand.pick(state.players.filter((p) => p.id !== active)).id : null;
    return { type: 'proposeTrade', playerId: active, give, get, to };
  }
  if (t.offers.some((o) => o.from === active) && rand.chance(0.3)) {
    return { type: 'cancelTrade', playerId: active, offerId: rand.pick(t.offers.filter((o) => o.from === active)).id };
  }
  return { type: 'endTurn', playerId: active };
}
