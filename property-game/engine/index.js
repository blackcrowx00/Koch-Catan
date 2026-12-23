import { BOARD, RULES, PLAYERS, CARDS, LEVELS, RUNS, PIECES } from '../config.js';
import { die, u32 } from './rng.js';

export const INTENTS = ['roll', 'payJail', 'useCard', 'buy', 'leave', 'auction', 'bid', 'passBid', 'endTurn',
  'build', 'sellBuilding', 'mortgage', 'unmortgage', 'propose', 'accept', 'reject', 'voteEnd', 'bankrupt', 'pickPiece'];
const half = n => Math.floor(n / 2);
const pick = o => o && { places: Array.isArray(o.places) ? [...o.places] : o.places, cash: o.cash, cards: o.cards };
const copy = x => JSON.parse(JSON.stringify(x));
const fail = (code, message) => ({ error: { code, message } });
const by = (s, id) => s.players.find(p => p.id === id);
const actor = s => s.phase === 'auction' ? s.auction.turn : s.players[s.turn].id;

const spots = set => BOARD.map((b, i) => i).filter(i => BOARD[i].set === set);
const lvl = (s, i) => s.levels[i] || 0;
const built = (s, i) => spots(BOARD[i].set).some(j => lvl(s, j));
const alive = s => s.players.filter(p => !p.out);
function can(s, p, type, i) {
  const b = BOARD[i];
  if (!b || s.owners[i] !== p.id) return false;
  const set = spots(b.set), levels = set.map(j => lvl(s, j));
  if (type === 'build') return b.type === 'place' && lvl(s, i) < 4 && lvl(s, i) === Math.min(...levels) && p.cash >= b.cost && set.every(j => s.owners[j] === p.id && !s.mortgaged[j]);
  if (type === 'sellBuilding') return lvl(s, i) > 0 && lvl(s, i) === Math.max(...levels);
  if (type === 'mortgage') return !s.mortgaged[i] && !built(s, i);
  return !!s.mortgaged[i] && p.cash >= Math.ceil(b.price * 55 / 100);
}
function manage(s, p, type, i) {
  const b = BOARD[i];
  if (type === 'build') { s.levels[i] = lvl(s, i) + 1; p.cash -= b.cost; }
  if (type === 'sellBuilding') { s.levels[i]--; p.cash += half(b.cost); }
  if (type === 'mortgage') { s.mortgaged[i] = true; p.cash += b.price / 2; }
  if (type === 'unmortgage') { delete s.mortgaged[i]; p.cash -= Math.ceil(b.price * 55 / 100); }
}
const raisable = (s, p) => Object.keys(s.owners).filter(i => s.owners[i] === p.id).reduce((n, i) => n + lvl(s, i) * half(BOARD[i].cost) + (s.mortgaged[i] ? 0 : BOARD[i].price / 2), 0);
function release(s, p, to) {
  for (const i in s.owners) if (s.owners[i] === p.id) {
    delete s.levels[i];
    if (to) s.owners[i] = to.id; else { delete s.owners[i]; delete s.mortgaged[i]; }
  }
  for (const [name, i] of p.free.splice(0)) if (to) to.free.push([name, i]); else s.decks[name].push(i);
  p.out = true; s.votes = s.votes.filter(id => id !== p.id);
  if (s.trade && [s.trade.from, s.trade.to].includes(p.id)) s.trade = null;
}
function bankrupt(s, p, ev) {
  const to = s.owe && by(s, s.owe);
  if (to && !to.out) to.cash += p.cash;
  p.cash = 0; release(s, p, to && !to.out ? to : null);
  ev.push({ type: 'bankrupt', playerId: p.id });
  if (alive(s).length < 2) finish(s); else nextTurn(s);
}
function settle(s, ev) {
  const p = s.players[s.turn];
  for (const type of ['sellBuilding', 'mortgage']) {
    for (let moved = true; moved && p.cash < 0;) {
      moved = false;
      for (let i = 0; i < 40; i++) if (p.cash < 0 && can(s, p, type, i)) { manage(s, p, type, i); moved = true; }
    }
  }
  if (p.cash < 0) bankrupt(s, p, ev);
}
function tradeOk(s, t) {
  const side = (id, o) => {
    const p = by(s, id);
    return p && !p.out && o && Array.isArray(o.places) && o.places.every(i => s.owners[i] === id && !built(s, i)) &&
      Number.isInteger(o.cash) && o.cash >= 0 && (o.cash === 0 || o.cash <= p.cash) && Number.isInteger(o.cards) && o.cards >= 0 && o.cards <= p.free.length;
  };
  return t.from !== t.to && side(t.from, t.give) && side(t.to, t.get) && [t.give, t.get].some(o => o.places.length || o.cash || o.cards);
}
function swap(s, from, to, o) {
  for (const i of o.places) s.owners[i] = to.id;
  from.cash -= o.cash; to.cash += o.cash; to.free.push(...from.free.splice(0, o.cards));
}
const voted = s => alive(s).filter(p => !p.computer).every(p => s.votes.includes(p.id));

const freePieces = s => PIECES.filter(x => !s.players.some(p => !p.out && p.piece === x));
function advancePick(s) {
  const i = s.players.findIndex(p => !p.out && !p.piece);
  if (i >= 0) s.turn = i; else { s.phase = 'roll'; s.turn = s.players.findIndex(p => !p.out); }
}
export function createGame({ players, seed, rules = {} }) {
  if (!players || players.length < PLAYERS.min || players.length > PLAYERS.max) throw new Error(`${PLAYERS.min} to ${PLAYERS.max} players`);
  const r = { ...RULES, ...rules };
  const rng = { seed, count: 0 }, decks = {};
  for (const name in CARDS) {
    const d = decks[name] = CARDS[name].map((_, i) => i);
    for (let i = d.length - 1; i > 0; i--) { const j = u32(seed, rng.count++) % (i + 1); [d[i], d[j]] = [d[j], d[i]]; }
  }
  return { decks, card: null, paid: null, levels: {}, mortgaged: {}, trade: null, votes: [], owe: null, version: 0, phase: r.pickPieces ? 'pick' : 'roll', turn: 0, round: 1, owners: {}, pot: 0, doubles: 0, again: false,
    dice: null, auction: null, winner: null, rules: r, rng,
    players: players.map(({ id, name, color, computer }) => ({ computer: !!computer, piece: null, id, name, color, cash: r.startCash, pos: 0, jail: null, out: false, skip: false, free: [] })) };
}

const after = s => { s.phase = s.again ? 'roll' : 'end'; };
function jail(s, p, ev) { p.pos = 10; p.jail = 0; s.again = false; s.doubles = 0; ev.push({ type: 'jailed', playerId: p.id }); }
function rent(s, p, ev) {
  const sp = BOARD[p.pos], owner = s.owners[p.pos];
  if (!owner || owner === p.id || s.mortgaged[p.pos]) return;
  const mine = BOARD.map((b, i) => ({ b, i })).filter(x => x.b.set === sp.set);
  const owned = mine.filter(x => s.owners[x.i] === owner).length;
  const amount = sp.type === 'water' ? s.rules.waterRent[owned - 1] : sp.rent * (lvl(s, p.pos) ? s.rules.levelRent[lvl(s, p.pos)] : owned === mine.length ? s.rules.fullSet : 1);
  s.owe = owner;
  p.cash -= amount; by(s, owner).cash += amount;
  s.paid = { from: p.id, to: owner, amount }; ev.push({ type: 'rent', ...s.paid });
}
function draw(s, p, name, ev) {
  const i = s.decks[name].shift(), [text, kind, value] = CARDS[name][i];
  s.card = { deck: name, text, playerId: p.id }; ev.push({ type: 'card', ...s.card });
  if (kind === 'free') { p.free.push([name, i]); return after(s); }
  s.decks[name].push(i);
  const fine = n => { p.cash -= n; s.pot += n; };
  if (kind === 'go' || kind === 'treat') return move(s, p, (BOARD.findIndex(b => b.name === value) - p.pos + 40) % 40, ev, kind === 'treat');
  if (kind === 'get') p.cash += value;
  if (kind === 'pay') fine(value);
  if (kind === 'perBuilding') fine(value * Object.keys(s.levels).filter(j => s.owners[j] === p.id).reduce((n, j) => n + s.levels[j], 0));
  if (kind === 'perPlace') fine(value * Object.values(s.owners).filter(id => id === p.id).length);
  if (kind === 'right') {
    const n = s.players.length, at = s.players.indexOf(p);
    for (let k = 1; k < n; k++) { const q = s.players[(at - k + n) % n]; if (!q.out) { s.owe = q.id; p.cash -= value; q.cash += value; break; } }
  }
  if (kind === 'lose') p.skip = true;
  if (kind === 'jail') jail(s, p, ev);
  after(s);
}
function move(s, p, n, ev, noRent) {
  const to = p.pos + n;
  if (to >= 40) p.cash += s.rules.startPay;
  p.pos = to % 40;
  const sp = BOARD[p.pos];
  ev.push({ type: 'moved', playerId: p.id, pos: p.pos });
  if (sp.type === 'gojail') { jail(s, p, ev); return after(s); }
  if (sp.type === 'fee') { p.cash -= sp.amount; s.pot += sp.amount; }
  if (sp.type === 'dump' && s.pot) { p.cash += s.pot; ev.push({ type: 'pot', playerId: p.id, amount: s.pot }); s.pot = 0; }
  if (sp.type === 'card') return draw(s, p, sp.deck, ev);
  if (sp.price && !s.owners[p.pos]) s.phase = 'buy';
  else { if (sp.price && !noRent) rent(s, p, ev); after(s); }
}
function finish(s) {
  const worth = p => p.cash + Object.keys(s.owners).reduce((n, i) => n + (s.owners[i] === p.id ? BOARD[i].price * (s.mortgaged[i] ? 0.5 : 1) + lvl(s, i) * BOARD[i].cost : 0), 0);
  s.phase = 'ended'; s.auction = s.trade = null;
  s.totals = Object.fromEntries(alive(s).map(p => [p.id, worth(p)])); // shown on the end screen
  s.winner = s.players.filter(p => !p.out).sort((a, b) => worth(b) - worth(a))[0].id;
}
function nextTurn(s) {
  let i = s.turn;
  for (;;) {
    const prev = i;
    i = (i + 1) % s.players.length;
    if (i <= prev) s.round++;
    const q = s.players[i];
    if (q.out) continue;
    if (!q.skip) break;
    q.skip = false;
  }
  Object.assign(s, { turn: i, phase: 'roll', again: false, doubles: 0, auction: null });
  if (s.round > s.rules.rounds) finish(s);
}
function auctionStep(s, from, ev) {
  const a = s.auction;
  const order = s.players.map(p => p.id);
  if (!a.in.length || (a.in.length === 1 && a.leader === a.in[0])) {
    if (a.leader) { by(s, a.leader).cash -= a.bid; s.owners[a.pos] = a.leader; ev.push({ type: 'won', playerId: a.leader, pos: a.pos, amount: a.bid }); }
    s.auction = null; return after(s);
  }
  let i = order.indexOf(from);
  do { i = (i + 1) % order.length; } while (!a.in.includes(order[i]));
  a.turn = order[i];
}

export function applyAction(state, action) {
  const s = copy(state), ev = [], { type, playerId, amount } = action || {};
  if (s.phase === 'ended') return fail('ended', 'The game is over.');
  if (!INTENTS.includes(type)) return fail('unknown', 'Unknown move.');
  const me = by(s, playerId);
  if (!me || me.out) return fail('player', 'You are not in this game.');
  const done = () => { s.version++; return { state: s, events: ev }; };
  if (type === 'voteEnd') {
    s.votes = s.votes.includes(playerId) ? s.votes.filter(id => id !== playerId) : [...s.votes, playerId];
    if (voted(s)) finish(s);
    return done();
  }
  if (type === 'propose') {
    const t = { from: playerId, to: action.to, give: pick(action.give), get: pick(action.get) };
    if (s.trade || s.phase === 'auction' || s.phase === 'pick' || (s.phase === 'buy' && playerId !== actor(s)) || !tradeOk(s, t)) return fail('trade', 'That trade is not allowed now.');
    s.trade = t; (s.asked ||= {})[playerId] = s.round; return done();
  }
  if (type === 'accept' || type === 'reject') {
    const t = s.trade;
    if (!t || !(playerId === t.to || (type === 'reject' && playerId === t.from))) return fail('trade', 'No trade for you.');
    if (type === 'accept') {
      if (s.phase === 'auction' || !tradeOk(s, t)) return fail('trade', 'That trade is no longer possible.');
      swap(s, by(s, t.from), me, t.give); swap(s, me, by(s, t.from), t.get); ev.push({ type: 'traded' });
    }
    s.trade = null; return done();
  }
  if (playerId !== actor(s)) return fail('turn', 'It is not your turn.');
  const p = by(s, playerId), wrong = () => fail('phase', 'You cannot do that now.');
  if (type === 'pickPiece') {
    if (s.phase !== 'pick' || !freePieces(s).includes(action.piece)) return fail('piece', 'That piece is not available.');
    p.piece = action.piece; advancePick(s);
  } else if (['build', 'sellBuilding', 'mortgage', 'unmortgage'].includes(type)) {
    if (s.phase === 'auction' || !can(s, p, type, action.pos)) return wrong();
    manage(s, p, type, action.pos);
  } else if (type === 'bankrupt') {
    if (p.cash >= 0 || p.cash + raisable(s, p) >= 0) return wrong();
    bankrupt(s, p, ev);
  } else if (type === 'roll') {
    if (s.phase !== 'roll' || p.cash < 0) return wrong();
    s.trade = s.owe = null;
    s.card = s.paid = null;
    const d = [die(s.rng.seed, s.rng.count++), die(s.rng.seed, s.rng.count++)], dbl = d[0] === d[1];
    s.dice = d; ev.push({ type: 'rolled', playerId, dice: d });
    if (p.jail !== null) {
      s.again = false;
      if (!dbl && ++p.jail < 3) s.phase = 'end';
      else { if (!dbl) { p.cash -= s.rules.jailFee; s.pot += s.rules.jailFee; } p.jail = null; move(s, p, d[0] + d[1], ev); }
    } else {
      s.doubles = dbl ? s.doubles + 1 : 0; s.again = dbl;
      if (s.doubles === 3) { jail(s, p, ev); after(s); } else move(s, p, d[0] + d[1], ev);
    }
  } else if (type === 'payJail') {
    if (s.phase !== 'roll' || p.jail === null || p.cash < s.rules.jailFee) return wrong();
    p.cash -= s.rules.jailFee; s.pot += s.rules.jailFee; p.jail = null;
  } else if (type === 'useCard') {
    if (s.phase !== 'roll' || p.jail === null || !p.free.length) return wrong();
    const [name, i] = p.free.shift(); s.decks[name].push(i); p.jail = null;
  } else if (type === 'buy' || type === 'leave' || type === 'auction') {
    if (s.phase !== 'buy') return wrong();
    if (type === 'buy') {
      const { price } = BOARD[p.pos];
      if (p.cash < price) return fail('cash', 'Not enough money.');
      p.cash -= price; s.owners[p.pos] = playerId; ev.push({ type: 'bought', playerId, pos: p.pos }); after(s);
    } else if (type === 'leave') after(s);
    else { s.phase = 'auction'; s.auction = { pos: p.pos, bid: 0, leader: null, turn: playerId, in: s.players.filter(q => !q.out).map(q => q.id) }; }
  } else if (type === 'bid' || type === 'passBid') {
    if (s.phase !== 'auction') return wrong();
    const a = s.auction;
    if (type === 'bid') {
      if (!Number.isInteger(amount) || amount <= a.bid || amount > p.cash) return fail('bid', 'That bid is not allowed.');
      a.bid = amount; a.leader = playerId; ev.push({ type: 'bid', playerId, amount });
    } else a.in = a.in.filter(id => id !== playerId);
    auctionStep(s, playerId, ev);
  } else {
    if (s.phase !== 'end' || p.cash < 0) return wrong();
    nextTurn(s);
  }
  s.version++;
  return { state: s, events: ev };
}

// connected: Set of player ids with a live connection, from the lobby. Leave it out to show everyone as connected.
export function gameView(state, viewerId, connected) {
  const { rng, decks, ...pub } = copy(state);
  const me = viewerId && by(state, viewerId), mine = viewerId && viewerId === actor(state);
  let prompt = null;
  if (state.phase !== 'ended' && me && !me.out) {
    const c = (type, label, amount) => ({ type, label, ...(amount && { amount }) });
    let choices = [], manageList = [];
    if (mine) {
      const debt = me.cash < 0;
      if (state.phase === 'pick') choices = freePieces(state).map(x => ({ type: 'pickPiece', label: x, piece: x }));
      else if (state.phase === 'roll' && !debt) choices = [c('roll', 'Roll dice'), ...(me.jail !== null && me.cash >= state.rules.jailFee ? [c('payJail', `Pay $${state.rules.jailFee}`)] : []), ...(me.jail !== null && me.free.length ? [c('useCard', 'Use jail card')] : [])];
      else if (state.phase === 'buy') choices = [...(me.cash >= BOARD[me.pos].price ? [c('buy', `Buy $${BOARD[me.pos].price}`)] : []), c('auction', 'Auction it'), c('leave', 'Leave it')];
      else if (state.phase === 'auction') choices = [...[10, 50].map(n => state.auction.bid + n).filter(n => n <= me.cash).map(n => c('bid', `Bid $${n}`, n)), c('passBid', 'Pass')];
      else if (!debt) choices = [c('endTurn', 'End turn')];
      if (debt && me.cash + raisable(state, me) < 0) choices.push(c('bankrupt', 'Declare bankruptcy'));
      if (state.phase !== 'auction') for (const type of ['build', 'sellBuilding', 'mortgage', 'unmortgage']) BOARD.forEach((b, i) => {
        if (!can(state, me, type, i)) return;
        const names = RUNS[b.name] || LEVELS;
        const label = type === 'build' ? `Build ${names[lvl(state, i)]} $${b.cost}` : type === 'sellBuilding' ? `Sell ${names[lvl(state, i) - 1]} +$${half(b.cost)}` : type === 'mortgage' ? `Mortgage +$${b.price / 2}` : `Buy back $${Math.ceil(b.price * 55 / 100)}`;
        manageList.push({ type, pos: i, label: `${b.name}: ${label}` });
      });
    }
    const t = state.trade;
    if (t?.to === viewerId) choices.push(c('accept', 'Accept trade'), c('reject', 'Refuse trade'));
    if (t?.from === viewerId) choices.push(c('reject', 'Cancel trade'));
    const trade = t || state.phase === 'auction' || state.phase === 'pick' || (state.phase === 'buy' && !mine) ? null : Object.fromEntries(alive(state).map(p => [p.id,
      { places: Object.keys(state.owners).map(Number).filter(i => state.owners[i] === p.id && !built(state, i)), cards: p.free.length }]));
    prompt = { choices, manage: manageList, trade, voteEnd: me.computer ? null : state.votes.includes(viewerId) ? 'Take back end vote' : 'Vote to end game' };
  }
  for (const q of pub.players) q.connected = connected ? connected.has(q.id) : true;
  return { ...pub, you: viewerId, actor: state.phase === 'ended' ? null : actor(state), prompt };
}
export const filterEvent = event => copy(event);
// Computer players. They only use their own view of the game.
const RESERVE = 150;
// Does this player own the rest of the set this place is in?
const completes = (owners, id, i) => BOARD[i].type === 'place' && spots(BOARD[i].set).every(j => j === i || owners[j] === id);
const buyBack = i => Math.ceil(BOARD[i].price * 55 / 100);
// What a place is worth to a player: double if it completes their set, less the cost of buying back a mortgage.
const value = (view, id, i, owners = view.owners) => BOARD[i].price * (completes(owners, id, i) ? 2 : 1) - (view.mortgaged[i] ? buyBack(i) : 0);
function goodTrade(view, id) {
  const t = view.trade;
  // Look at the sets as they will be after the trade, so that several places of one set count together.
  const then = { ...view.owners };
  for (const i of t.give.places) then[i] = id;
  for (const i of t.get.places) then[i] = t.from;
  const worth = (o, owners) => [...new Set(o.places)].reduce((n, i) => n + value(view, id, i, owners), 0) + o.cash + o.cards * view.rules.jailFee;
  // Charge double for places that complete the other player's set.
  const extra = t.get.places.filter(i => completes(then, t.from, i) && !completes(view.owners, id, i)).reduce((n, i) => n + BOARD[i].price, 0);
  return worth(t.give, then) > 0 && worth(t.give, then) >= worth(t.get, view.owners) + extra;
}
// Offer double price for the one place missing from a set. At most one offer per round.
function offer(view, me) {
  if (!view.prompt.trade || view.asked?.[me.id] === view.round) return null;
  for (let i = 0; i < BOARD.length; i++) {
    const owner = view.owners[i], cash = BOARD[i].price * 2 - (view.mortgaged[i] ? buyBack(i) : 0);
    if (BOARD[i].type !== 'place' || !owner || owner === me.id || me.cash - cash < RESERVE) continue;
    if (!view.prompt.trade[owner]?.places.includes(i) || !completes(view.owners, me.id, i)) continue;
    return { type: 'propose', playerId: me.id, to: owner, give: { places: [], cash, cards: 0 }, get: { places: [i], cash: 0, cards: 0 } };
  }
  return null;
}
// memo: an object to keep notes in between calls. now: the time in milliseconds. Without them it waits for ever for an answer to its own offer.
export function decide(view, playerId, memo = {}, now = 0) {
  if (view.you !== playerId || !view.prompt) return null;
  const { choices, manage: list } = view.prompt;
  if (view.trade?.from !== playerId) memo.offerSince = null;
  if (view.trade?.to === playerId) return { type: goodTrade(view, playerId) ? 'accept' : 'reject', playerId };
  if (view.actor !== playerId) return null;
  const me = view.players.find(p => p.id === playerId);
  const has = type => choices.some(c => c.type === type);
  const go = (type, extra) => ({ type, playerId, ...extra });
  if (me.cash < 0) {
    const inFullSet = i => spots(BOARD[i].set).every(j => view.owners[j] === playerId);
    const m = list.find(x => x.type === 'mortgage' && !inFullSet(x.pos)) || list.find(x => x.type === 'sellBuilding') || list.find(x => x.type === 'mortgage');
    if (m) return go(m.type, { pos: m.pos });
    if (has('bankrupt')) return go('bankrupt');
  }
  if (view.phase === 'pick') return go('pickPiece', { piece: choices.find(c => c.type === 'pickPiece').piece });
  if (view.phase === 'auction') {
    const i = view.auction.pos, mine = value(view, playerId, i);
    const key = completes(view.owners, playerId, i);
    const blocks = view.players.some(p => p.id !== playerId && !p.out && completes(view.owners, p.id, i));
    const limit = Math.min(key ? mine * 0.75 : blocks ? BOARD[i].price * 1.2 : BOARD[i].price * 0.9, me.cash - (key ? 0 : RESERVE));
    const bid = choices.find(c => c.type === 'bid');
    return bid && bid.amount <= limit ? go('bid', { amount: bid.amount }) : go('passBid');
  }
  // Wait for an answer to our own offer, so that rolling does not wipe it.
  if (view.trade?.from === playerId) {
    memo.offerSince ??= now;
    return now - memo.offerSince >= view.rules.offerWaitMs ? go('reject') : null;
  }
  if (view.phase === 'buy') {
    const key = completes(view.owners, playerId, me.pos);
    return go(has('buy') && me.cash - BOARD[me.pos].price >= (key ? 0 : RESERVE) ? 'buy' : 'auction');
  }
  const cost = m => m.type === 'build' ? BOARD[m.pos].cost : Math.ceil(BOARD[m.pos].price * 55 / 100);
  for (const type of ['unmortgage', 'build']) {
    const best = list.filter(m => m.type === type && me.cash - cost(m) >= RESERVE).sort((a, b) => BOARD[b.pos].price - BOARD[a.pos].price)[0];
    if (best) return go(type, { pos: best.pos });
  }
  const trade = offer(view, me);
  if (trade) return trade;
  if (has('useCard')) return go('useCard');
  if (has('payJail') && me.cash >= RESERVE * 3 && view.round <= 10) return go('payJail');
  if (has('roll')) return go('roll');
  return has('endTurn') ? go('endTurn') : null;
}
export function resolvePrompt(state, playerId) {
  if (state.trade?.to === playerId) return applyAction(state, { type: 'reject', playerId });
  if (playerId === actor(state) && state.players[state.turn].cash < 0 && state.phase !== 'auction') {
    const s = copy(state), ev = []; settle(s, ev); s.version++;
    return { state: s, events: ev };
  }
  if (state.phase === 'pick') return applyAction(state, { type: 'pickPiece', playerId, piece: freePieces(state)[0] });
  const type = { roll: 'roll', buy: 'leave', auction: 'passBid', end: 'endTurn' }[state.phase];
  return applyAction(state, { type, playerId });
}
export function skipTurn(state) {
  if (state.phase === 'ended') return fail('ended', 'The game is over.');
  const s = copy(state), ev = [{ type: 'skipped' }], was = s.turn;
  s.trade = null;
  if (s.phase === 'pick') { s.players[was].piece = freePieces(s)[0]; advancePick(s); s.version++; return { state: s, events: ev }; }
  if (s.players[was].cash < 0) settle(s, ev);
  if (s.phase !== 'ended' && s.turn === was) nextTurn(s);
  s.version++;
  return { state: s, events: ev };
}
export function kickPlayer(state, playerId) {
  if (state.phase === 'ended' || !by(state, playerId) || by(state, playerId).out) return fail('player', 'Cannot remove that player.');
  const s = copy(state), ev = [{ type: 'kicked', playerId }];
  const current = s.players[s.turn].id === playerId, bidding = s.phase === 'auction' && s.auction.turn === playerId;
  release(s, by(s, playerId), null); by(s, playerId).kicked = true;
  if (s.auction) { s.auction.in = s.auction.in.filter(id => id !== playerId); if (s.auction.leader === playerId) Object.assign(s.auction, { leader: null, bid: 0 }); }
  if (alive(s).length < 2 || (s.votes.length && voted(s))) finish(s);
  else if (s.phase === 'pick') advancePick(s);
  else if (current) nextTurn(s);
  else if (bidding || (s.auction && s.auction.in.length < 2)) auctionStep(s, playerId, ev);
  s.version++;
  return { state: s, events: ev };
}
