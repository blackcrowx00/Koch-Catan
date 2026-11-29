// Computer players. They play on the server through the same intents as a phone, and
// decide using only their own player view (gameView): their own hand, counts for
// everyone else, and the public board. So they can't peek at hidden cards.
import { getGeometry, hexNumbers, resourceOf } from '../shared/board.js';
import { RESOURCES } from '../shared/cards.js';
import { gameView } from './views.js';

export const BOT_NAMES = ['Robo Rosie', 'Bot Bea', 'Sir Bolt', 'Cogsworth', 'Gizmo Gus', 'Pixel Pat'];

const PIPS = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 };
const hexPips = (h) => hexNumbers(h).reduce((n, x) => n + (PIPS[x] || 0), 0);

// ---------------------------------------------------------------------------
// Board reading helpers (public information only)

function hexById(board) {
  const out = {};
  for (const h of board.hexes) out[h.id] = h;
  return out;
}

/** How good a corner is to settle: production, variety, and a little for ports. */
function vertexScore(board, vid, myResources = null) {
  const geo = getGeometry(board);
  const v = geo.vertices[vid];
  if (!v || !v.land) return -1;
  const byId = hexById(board);
  let score = 0;
  const kinds = new Set();
  for (const hid of v.hexes) {
    const h = byId[hid];
    const res = resourceOf(h.terrain);
    if (!res) continue;
    const pips = hexPips(h) * (board.robberHex === hid ? 0.4 : 1);
    score += pips;
    if (!kinds.has(res)) score += 1.5;
    kinds.add(res);
    if (myResources && !myResources.has(res)) score += 1; // something I don't produce yet
  }
  if (v.port) score += v.port === '3:1' ? 1 : 0.7;
  return score;
}

function settleable(board, vid) {
  const geo = getGeometry(board);
  const v = geo.vertices[vid];
  if (!v || !v.land || board.buildings[vid]) return false;
  return !v.adj.some((a) => board.buildings[a]);
}

function resourcesProduced(board, me) {
  const geo = getGeometry(board);
  const byId = hexById(board);
  const out = new Set();
  for (const [vid, b] of Object.entries(board.buildings)) {
    if (b.owner !== me) continue;
    for (const hid of geo.vertices[vid].hexes) {
      const r = resourceOf(byId[hid].terrain);
      if (r) out.add(r);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Card planning

function missingFor(hand, cost) {
  const out = {};
  for (const r of RESOURCES) {
    const need = (cost[r] || 0) - (hand[r] || 0);
    if (need > 0) out[r] = need;
  }
  return out;
}

/** What the bot is saving for next. */
function goal(g, me, builds) {
  const has = (piece) => builds.some((b) => b.piece === piece);
  if (has('city')) return 'city';
  if (has('settlement')) return 'settlement';
  const mySettlements = Object.values(g.board.buildings).filter((b) => b.owner === me.id && b.type === 'settlement').length;
  const canSettleSomewhere = Object.keys(getGeometry(g.board).vertices).some((v) => settleable(g.board, v));
  if (mySettlements > 0 && me.piecesLeft.city > 0) {
    const cityMissing = Object.values(missingFor(me.resources, g.rules.costs.city)).reduce((a, b) => a + b, 0);
    if (cityMissing <= 2 || !canSettleSomewhere) return 'city';
  }
  return canSettleSomewhere && me.piecesLeft.settlement > 0 ? 'settlement' : 'city';
}

/** Cards the bot can spare: more than it needs for its goal. */
function surplus(hand, cost) {
  const out = {};
  for (const r of RESOURCES) {
    const extra = (hand[r] || 0) - (cost[r] || 0);
    if (extra > 0) out[r] = extra;
  }
  return out;
}

const total = (cards) => RESOURCES.reduce((n, r) => n + (cards[r] || 0), 0);

// ---------------------------------------------------------------------------
// Decisions

function pickSetupVertex(g, botId, vertices) {
  let best = null;
  let bestScore = -Infinity;
  const mine = resourcesProduced(g.board, botId);
  for (const v of vertices) {
    const s = vertexScore(g.board, v, mine);
    if (s > bestScore) { bestScore = s; best = v; }
  }
  return best;
}

/** Road (or setup road) that heads toward the best open corner. */
function pickRoad(g, me, edges) {
  const geo = getGeometry(g.board);
  let best = null;
  let bestScore = -Infinity;
  for (const eid of edges) {
    const e = geo.edges[eid];
    let score = 0;
    for (const end of e.v) {
      if (settleable(g.board, end)) score = Math.max(score, vertexScore(g.board, end) + 2);
      for (const next of geo.vertices[end].adj) {
        if (settleable(g.board, next)) score = Math.max(score, vertexScore(g.board, next));
      }
    }
    if (score > bestScore) { bestScore = score; best = eid; }
  }
  return best;
}

function pickDiscard(hand, count, keepCost) {
  const left = { ...hand };
  const out = {};
  for (let i = 0; i < count; i++) {
    // Drop the card we hold most of, preferring cards the goal doesn't need.
    const choice = RESOURCES.filter((r) => left[r] > 0)
      .sort((a, b) => (left[b] - (keepCost[b] || 0)) - (left[a] - (keepCost[a] || 0)))[0];
    left[choice] -= 1;
    out[choice] = (out[choice] || 0) + 1;
  }
  return out;
}

function pickRobber(g, me, hexes) {
  const geo = getGeometry(g.board);
  const byId = hexById(g.board);
  const vpOf = (id) => g.players.find((p) => p.id === id).vp;
  let best = null;
  let bestScore = -Infinity;
  for (const { hex, victims } of hexes) {
    const h = byId[hex];
    const pips = hexPips(h);
    let score = 0;
    for (const vid of geo.hexVertices[hex]) {
      const b = g.board.buildings[vid];
      if (!b) continue;
      const weight = b.type === 'city' ? 2 : 1;
      if (b.owner === me.id) score -= pips * weight * 3;
      else score += pips * weight * (1 + vpOf(b.owner) / 2);
    }
    if (victims.length) score += 2;
    if (score > bestScore) { bestScore = score; best = { hex, victims }; }
  }
  const victims = best.victims.slice().sort((a, b) => {
    const pa = g.players.find((p) => p.id === a);
    const pb = g.players.find((p) => p.id === b);
    return pb.vp - pa.vp || pb.handCount - pa.handCount;
  });
  return { type: 'moveRobber', hex: best.hex, victimId: victims[0] ?? null };
}

/** Is this trade good for me? I get something my goal needs and give only what I can spare. */
function goodTrade(g, me, give, get, partnerId) {
  const builds = g.prompt.kind === 'main' ? g.prompt.builds : [];
  const cost = g.rules.costs[goal(g, me, builds)] || {};
  const need = missingFor(me.resources, cost);
  const spare = surplus(me.resources, cost);
  const helps = RESOURCES.some((r) => (get[r] || 0) > 0 && need[r]);
  const affordable = RESOURCES.every((r) => (give[r] || 0) <= (spare[r] || 0));
  const partner = g.players.find((p) => p.id === partnerId);
  const nearWin = partner && partner.vp >= g.rules.vpTarget - 2;
  return helps && affordable && total(give) <= total(get) + 1 && !nearWin;
}

/**
 * The bot's next intent, or null to do nothing right now.
 * view: this bot's player view (server/views.js gameView). memo: per-bot scratch state.
 */
export function decide(g, botId, memo, now = Date.now()) {
  if (!g || g.phase === 'ended') return null;
  const pr = g.prompt;
  const me = g.players.find((p) => p.id === botId);
  if (!me || me.kicked || !pr) return null;
  const turnKey = g.turn ? g.turn.number : 0;
  if (memo.turn !== turnKey) Object.assign(memo, { turn: turnKey, bank: 0, roads: 0, proposed: 0, offerSince: null });

  // Answer trade offers aimed at me (I'm not the active player).
  if (g.phase === 'main' && g.turn.step === 'main' && g.turn.activePlayerId !== botId) {
    for (const o of g.turn.offers) {
      if (o.from !== g.turn.activePlayerId || (o.to && o.to !== botId) || o.declinedBy.includes(botId)) continue;
      // The offerer gives o.give and wants o.get: for me, I give o.get and get o.give.
      const yes = goodTrade(g, me, o.get, o.give, o.from) && RESOURCES.every((r) => (me.resources[r] || 0) >= (o.get[r] || 0));
      return { type: 'respondTrade', offerId: o.id, response: yes ? 'accept' : 'decline' };
    }
    return null;
  }

  switch (pr.kind) {
    case 'orderRoll': return { type: 'rollForOrder' };
    case 'setupSettlement': return { type: 'placeSetup', vertex: pickSetupVertex(g, botId, pr.vertices) };
    case 'setupRoad': {
      // On island maps a setup road may be a boat; take whichever heads to the better corner.
      const boats = pr.boatEdges || [];
      const best = pickRoad(g, me, [...pr.edges, ...boats]);
      return boats.includes(best) && !pr.edges.includes(best)
        ? { type: 'placeSetup', edge: best, piece: 'boat' }
        : { type: 'placeSetup', edge: best };
    }
    case 'roll': return { type: 'rollDice' };
    case 'potRoll': return { type: 'potRoll' };
    case 'discard': {
      const builds = [];
      return { type: 'discard', cards: pickDiscard(me.resources, pr.count, g.rules.costs[goal(g, me, builds)] || {}) };
    }
    case 'robber': return pickRobber(g, me, pr.hexes);
    case 'main': break;
    default: return null;
  }

  // My turn, after rolling.
  const offers = g.turn.offers;
  // Counters sent to me: take the good ones.
  for (const o of offers) {
    if (o.to === botId && o.from !== botId) {
      const yes = goodTrade(g, me, o.get, o.give, o.from) && RESOURCES.every((r) => (me.resources[r] || 0) >= (o.get[r] || 0));
      return { type: 'respondTrade', offerId: o.id, response: yes ? 'accept' : 'decline' };
    }
  }
  // My own offer is open: give people a few seconds to answer, then withdraw it.
  const mine = offers.filter((o) => o.from === botId);
  if (mine.length) {
    if (memo.offerSince === null) memo.offerSince = now;
    if (now - memo.offerSince < memo.offerWaitMs) return null;
    memo.offerSince = null;
    return { type: 'cancelTrade', offerId: mine[0].id };
  }

  const builds = pr.builds;
  const pick = (piece, score) => {
    const spots = builds.filter((b) => b.piece === piece);
    if (!spots.length) return null;
    return spots.map((b) => [b, score(b.at)]).sort((a, b) => b[1] - a[1])[0][0];
  };
  const city = pick('city', (v) => vertexScore(g.board, v));
  if (city) return { type: 'build', piece: 'city', at: city.at };
  const settlement = pick('settlement', (v) => vertexScore(g.board, v, resourcesProduced(g.board, botId)));
  if (settlement) return { type: 'build', piece: 'settlement', at: settlement.at };

  const target = goal(g, me, builds);
  const cost = g.rules.costs[target] || {};
  const handSize = total(me.resources);
  const wall = builds.find((b) => b.piece === 'wall');
  if (wall && handSize >= 7) return { type: 'buildWall', vertex: wall.at };

  // Roads (or boats on island maps) only when there's no open corner within reach,
  // and not too many per turn. Both head toward the best open corner.
  const lineSpots = builds.filter((b) => b.piece === 'road' || b.piece === 'boat');
  const boatsMap = g.board.boats || {};
  const reachable = Object.keys(getGeometry(g.board).vertices).some((v) => settleable(g.board, v)
    && getGeometry(g.board).vertices[v].edges.some((e) => g.board.roads[e] === botId || boatsMap[e] === botId));
  if (lineSpots.length && !reachable && memo.roads < 2 && target === 'settlement') {
    memo.roads += 1;
    const at = pickRoad(g, me, lineSpots.map((b) => b.at));
    const piece = lineSpots.find((b) => b.at === at && b.piece === 'road') ? 'road' : 'boat';
    return { type: 'build', piece, at };
  }

  // Bank or port trade toward the goal.
  const need = missingFor(me.resources, cost);
  const spare = surplus(me.resources, cost);
  if (memo.bank < 3 && Object.keys(need).length) {
    const give = RESOURCES.filter((r) => (spare[r] || 0) >= pr.ratios[r]).sort((a, b) => pr.ratios[a] - pr.ratios[b])[0];
    if (give) {
      memo.bank += 1;
      return { type: 'bankTrade', give, get: Object.keys(need)[0], count: 1 };
    }
  }

  // One player trade per turn: 1 spare card for 1 needed card, to everyone.
  if (memo.proposed < 1 && Object.keys(need).length && Object.keys(spare).length) {
    const giveRes = Object.keys(spare).sort((a, b) => spare[b] - spare[a])[0];
    const getRes = Object.keys(need).find((r) => r !== giveRes);
    if (getRes) {
      memo.proposed += 1;
      return { type: 'proposeTrade', give: { [giveRes]: 1 }, get: { [getRes]: 1 }, to: null };
    }
  }
  return { type: 'endTurn' };
}

/**
 * Let one computer player act, if any has something to do.
 * Returns { acted, events, waiting } where waiting means a bot is waiting on people.
 */
export function botStep(session, memos, { offerWaitMs = 8000, now = Date.now() } = {}) {
  const st = session.state;
  if (!st.game || st.game.phase === 'ended') return { acted: false };
  let waiting = false;
  for (const seat of st.seats.filter((s) => s.bot)) {
    const memo = (memos[seat.id] ||= { errors: 0, offerWaitMs });
    memo.offerWaitMs = offerWaitMs;
    const view = gameView(st.game, seat.id);
    const intent = decide(view, seat.id, memo, now);
    if (!intent) {
      if (memo.offerSince !== null && memo.offerSince !== undefined) waiting = true;
      continue;
    }
    const res = session.intent(seat.id, { ...intent, clientActionId: `bot-${seat.id}-${st.game.version}-${intent.type}`, expectedVersion: session.version() });
    if (!res.error) return { acted: true, events: res.events || [] };
    // A move the rules refused: fall back so the game never stalls on a computer player.
    memo.errors += 1;
    memo.lastError = `${intent.type}: ${res.error.code}`;
    const fixed = session.resolvePrompt(seat.id);
    if (!fixed.error) return { acted: true, events: fixed.events || [] };
    if (view.prompt.kind === 'main') {
      const end = session.intent(seat.id, { type: 'endTurn', clientActionId: `bot-${seat.id}-${st.game.version}-end`, expectedVersion: session.version() });
      if (!end.error) return { acted: true, events: end.events || [] };
    }
  }
  return { acted: false, waiting };
}

/** True if there are no hidden-card fields this bot could have looked at (used in tests). */
export function viewIsFair(view, botId) {
  return view.players.every((p) => p.id === botId || p.resources === undefined);
}

