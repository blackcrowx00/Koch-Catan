import { BOARD, RULES, BOT, PLAYERS, CARDS, LEVELS, RUNS, PIECES } from '../config.js';
import { die, u32 } from './rng.js';
import { spots, sellBack, buyBack, mortgageValue, rentNow } from './deeds.js';

export const INTENTS = ['roll', 'payJail', 'useCard', 'buy', 'skipBuy', 'payRent', 'auction', 'bid', 'passBid', 'endTurn',
  'build', 'sellBuilding', 'mortgage', 'unmortgage', 'propose', 'accept', 'reject', 'voteEnd', 'bankrupt', 'pickPiece', 'rollFirst'];
const JAIL = BOARD.findIndex(b => b.type === 'jail');
const pick = o => o && { places: Array.isArray(o.places) ? [...o.places] : o.places, cash: o.cash, cards: o.cards };
const copy = x => JSON.parse(JSON.stringify(x));
const fail = (code, message) => ({ error: { code, message } });
const by = (s, id) => s.players.find(p => p.id === id);
const actor = s => s.phase === 'auction' ? s.auction.turn : s.players[s.turn].id;

const lvl = (s, i) => s.levels[i] || 0;
// Only the same owner's places count: in a game saved before the sets changed, two players can have buildings in one set.
const ownSpots = (s, i) => spots(BOARD[i].set).filter(j => s.owners[j] === s.owners[i]);
const built = (s, i) => ownSpots(s, i).some(j => lvl(s, j));
const alive = s => s.players.filter(p => !p.out);
function can(s, p, type, i) {
  const b = Number.isInteger(i) && BOARD[i];
  if (!b || s.owners[i] !== p.id) return false;
  const set = spots(b.set), levels = set.map(j => lvl(s, j));
  if (type === 'build') return b.type === 'place' && lvl(s, i) < 4 && lvl(s, i) === Math.min(...levels) && p.cash >= b.cost && set.every(j => s.owners[j] === p.id && !s.mortgaged[j]);
  if (type === 'sellBuilding') return lvl(s, i) > 0 && lvl(s, i) === Math.max(...ownSpots(s, i).map(j => lvl(s, j)));
  if (type === 'mortgage') return !s.mortgaged[i] && !built(s, i);
  return !!s.mortgaged[i] && p.cash >= buyBack(s.rules, i);
}
function manage(s, p, type, i, ev) {
  const was = lvl(s, i), before = p.cash;
  if (type === 'build') { s.levels[i] = was + 1; p.cash -= BOARD[i].cost; }
  if (type === 'sellBuilding') { s.levels[i]--; p.cash += sellBack(s.rules, i); }
  if (type === 'mortgage') { s.mortgaged[i] = true; p.cash += mortgageValue(s.rules, i); }
  if (type === 'unmortgage') { delete s.mortgaged[i]; p.cash -= buyBack(s.rules, i); }
  // level: the building that was put up or sold. rent: what the place charges now.
  const e = { type: { build: 'built', sellBuilding: 'soldBuilding', mortgage: 'mortgaged', unmortgage: 'boughtBack' }[type], playerId: p.id, pos: i, amount: Math.abs(p.cash - before) };
  if (type === 'build' || type === 'sellBuilding') Object.assign(e, { level: Math.max(was, lvl(s, i)), rent: rentNow(s, i) });
  ev.push(e);
}
const raisable = (s, p) => Object.keys(s.owners).filter(i => s.owners[i] === p.id).reduce((n, i) => n + lvl(s, i) * sellBack(s.rules, i) + (s.mortgaged[i] ? 0 : mortgageValue(s.rules, i)), 0);
// Money owed. A payment that the player can't cover makes their cash negative, and s.debts lists who the
// missing part is for (a player id, or null for the Dump). Creditors are paid as the money comes in.
const credit = (s, to, n) => { if (to) by(s, to).cash += n; else s.pot += n; };
function charge(s, p, n, to) {
  const now = Math.min(n, Math.max(0, p.cash));
  p.cash -= n; credit(s, to, now);
  if (now < n) s.debts.push({ to, amount: n - now });
  return now;
}
function payDebts(s, ev) {
  let paid = s.debts.reduce((n, d) => n + d.amount, 0) - Math.max(0, -s.players[s.turn].cash);
  while (paid > 0) {
    const d = s.debts[0], n = Math.min(paid, d.amount);
    credit(s, d.to, n); d.amount -= n; paid -= n;
    ev.push({ type: 'debtPaid', from: s.players[s.turn].id, to: d.to, amount: n });
    if (!d.amount) s.debts.shift();
  }
}
function release(s, p, to) {
  for (const i in s.owners) if (s.owners[i] === p.id) {
    delete s.levels[i];
    if (to) s.owners[i] = to.id; else { delete s.owners[i]; delete s.mortgaged[i]; }
  }
  for (const [name, i] of p.free.splice(0)) if (to) to.free.push([name, i]); else s.decks[name].push(i);
  p.out = true; s.votes = s.votes.filter(id => id !== p.id);
  for (const d of s.debts) if (d.to === p.id) d.to = null;
  if (s.trade && [s.trade.from, s.trade.to].includes(p.id)) s.trade = null;
  if (s.due?.to === p.id) { s.due = null; after(s); }
}
const over = s => alive(s).length < 2 || (s.votes.length > 0 && voted(s)) ||
  (s.players.some(p => !p.computer) && alive(s).every(p => p.computer)); // only computers are left: nobody could vote to stop
// Sell buildings, then mortgage places, until the debt is paid or nothing is left.
function raise(s, p, ev) {
  for (const type of ['sellBuilding', 'mortgage']) {
    for (let moved = true; moved && p.cash < 0;) {
      moved = false;
      for (let i = 0; i < BOARD.length; i++) if (p.cash < 0 && can(s, p, type, i)) { manage(s, p, type, i, ev); moved = true; }
    }
  }
  payDebts(s, ev);
}
function bankrupt(s, p, ev) {
  raise(s, p, ev); // everything is sold and mortgaged first, so the creditor gets the same however it happens
  const to = s.debts.find(d => d.to)?.to || null;
  p.cash = 0; s.debts = []; release(s, p, to && by(s, to));
  ev.push({ type: 'bankrupt', playerId: p.id, to });
  if (over(s)) finish(s, ev); else nextTurn(s, ev);
}
function settle(s, ev) {
  const p = s.players[s.turn];
  raise(s, p, ev);
  if (p.cash < 0) bankrupt(s, p, ev);
}
function tradeOk(s, t) {
  const side = (id, o) => {
    const p = by(s, id);
    return p && !p.out && o && Array.isArray(o.places) && new Set(o.places).size === o.places.length && o.places.every(i => Number.isInteger(i) && s.owners[i] === id && !built(s, i)) &&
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
function advancePick(s, ev) {
  const i = s.players.findIndex(p => !p.out && !p.piece);
  if (i >= 0) s.turn = i;
  else if (s.rules.rollFirst) startFirst(s, ev);
  else begin(s, s.players.findIndex(p => !p.out));
}
function begin(s, i) { s.phase = 'roll'; s.turn = s.starter = i; s.dice = null; }
// Rolling to see who goes first. in: who is rolling. rolls: the rolls so far. tries: goes up after each tie.
function startFirst(s, ev) {
  s.phase = 'first'; s.first = { in: alive(s).map(p => p.id), rolls: [], tries: 1 };
  nextFirst(s, ev);
}
function rollFirst(s, p, ev) {
  const dice = [die(s.rng.seed, s.rng.count++), die(s.rng.seed, s.rng.count++)];
  s.dice = dice; s.first.rolls.push({ playerId: p.id, n: dice[0] + dice[1] }); ev.push({ type: 'firstRoll', playerId: p.id, dice });
  nextFirst(s, ev);
}
function nextFirst(s, ev) {
  const f = s.first, waiting = () => f.in.find(id => !f.rolls.some(r => r.playerId === id));
  f.in = f.in.filter(id => !by(s, id).out); f.rolls = f.rolls.filter(r => f.in.includes(r.playerId));
  const rolls = f.rolls;
  if (f.in.length > 1 && !waiting()) {
    const best = Math.max(...rolls.map(r => r.n));
    f.in = rolls.filter(r => r.n === best).map(r => r.playerId);
    if (f.in.length > 1) { ev.push({ type: 'firstTie', rolls, players: [...f.in] }); f.rolls = []; f.tries++; }
  }
  const at = id => s.players.findIndex(p => p.id === id);
  if (f.in.length > 1) { s.turn = at(waiting()); return; }
  ev.push({ type: 'first', playerId: f.in[0], rolls });
  delete s.first; begin(s, at(f.in[0]));
}
export function createGame({ players, seed, rules = {} }) {
  if (!players || players.length < PLAYERS.min || players.length > PLAYERS.max) throw new Error(`${PLAYERS.min} to ${PLAYERS.max} players`);
  const r = { ...RULES, ...rules };
  const rng = { seed, count: 0 }, decks = {};
  for (const name in CARDS) {
    const d = decks[name] = CARDS[name].map((_, i) => i);
    for (let i = d.length - 1; i > 0; i--) { const j = u32(seed, rng.count++) % (i + 1); [d[i], d[j]] = [d[j], d[i]]; }
  }
  const s = { decks, card: null, paid: null, levels: {}, mortgaged: {}, trade: null, due: null, votes: [], debts: [], log: [], version: 0, phase: r.pickPieces ? 'pick' : 'roll', turn: 0, round: 1, owners: {}, pot: 0, doubles: 0, again: false,
    dice: null, auction: null, winner: null, rules: r, rng,
    players: players.map(({ id, name, color, computer }) => ({ computer: !!computer, piece: null, id, name, color, cash: r.startCash, pos: 0, jail: null, out: false, skip: false, free: [] })) };
  if (!r.pickPieces && r.rollFirst) startFirst(s, []);
  return s;
}

const after = s => { s.phase = s.again ? 'roll' : 'end'; };
function jail(s, p, ev) { p.pos = JAIL; p.jail = 0; s.again = false; s.doubles = 0; ev.push({ type: 'jailed', playerId: p.id }); }
function rent(s, p) {
  const owner = s.owners[p.pos], amount = rentNow(s, p.pos);
  if (!amount || owner === p.id) return;
  s.due = { to: owner, pos: p.pos, amount };
}
// Rent is due from landing until the player says OK. Only then does the money move.
function payRent(s, ev) {
  const p = s.players[s.turn], { to, pos, amount } = s.due;
  s.due = null;
  const now = charge(s, p, amount, to);
  s.paid = { from: p.id, to, amount }; ev.push({ type: 'rent', ...s.paid, pos, now });
  after(s);
}
function draw(s, p, name, ev) {
  const i = s.decks[name].shift(), [text, kind, value] = CARDS[name][i];
  s.card = { deck: name, text, playerId: p.id }; ev.push({ type: 'card', ...s.card });
  if (kind === 'free') { p.free.push([name, i]); return after(s); }
  s.decks[name].push(i);
  // now: what was really paid; the rest follows as it is raised (debtPaid)
  const cash = (n, now, to) => ev.push({ type: 'cardCash', playerId: p.id, amount: n, now, ...(to && { to }) });
  const fine = n => { const now = charge(s, p, n, null); if (n) cash(-n, now); };
  if (kind === 'go' || kind === 'treat') return move(s, p, (BOARD.findIndex(b => b.name === value) - p.pos + BOARD.length) % BOARD.length, ev, kind === 'treat');
  if (kind === 'get') { p.cash += value; cash(value, value); }
  if (kind === 'pay') fine(value);
  if (kind === 'perBuilding') fine(value * Object.keys(s.levels).filter(j => s.owners[j] === p.id).reduce((n, j) => n + s.levels[j], 0));
  if (kind === 'perPlace') fine(value * Object.values(s.owners).filter(id => id === p.id).length);
  if (kind === 'right') {
    const n = s.players.length, at = s.players.indexOf(p);
    for (let k = 1; k < n; k++) { const q = s.players[(at - k + n) % n]; if (!q.out) { cash(-value, charge(s, p, value, q.id), q.id); break; } }
  }
  if (kind === 'lose') p.skip = true;
  if (kind === 'jail') jail(s, p, ev);
  after(s);
}
function move(s, p, n, ev, noRent) {
  const from = p.pos, to = from + n;
  p.pos = to % BOARD.length;
  const sp = BOARD[p.pos];
  ev.push({ type: 'moved', playerId: p.id, from, steps: n, pos: p.pos });
  if (to >= BOARD.length) { p.cash += s.rules.startPay; ev.push({ type: 'start', playerId: p.id, amount: s.rules.startPay }); }
  if (sp.type === 'gojail') { jail(s, p, ev); return after(s); }
  if (sp.type === 'fee') { const now = charge(s, p, sp.amount, null); ev.push({ type: 'fee', playerId: p.id, pos: p.pos, amount: sp.amount, now }); }
  if (sp.type === 'dump' && s.pot) { p.cash += s.pot; ev.push({ type: 'pot', playerId: p.id, amount: s.pot }); s.pot = 0; }
  if (sp.type === 'card') return draw(s, p, sp.deck, ev);
  if (sp.price && !s.owners[p.pos]) s.phase = 'buy';
  else {
    if (sp.price && !noRent) rent(s, p);
    if (s.due) s.phase = 'pay'; else after(s);
  }
}
function finish(s, ev) {
  if (s.due) payRent(s, ev);
  const worth = p => p.cash + Object.keys(s.owners).reduce((n, i) => n + (s.owners[i] === p.id ? BOARD[i].price - (s.mortgaged[i] ? mortgageValue(s.rules, i) : 0) + lvl(s, i) * BOARD[i].cost : 0), 0);
  s.phase = 'ended'; s.auction = s.trade = null;
  s.totals = Object.fromEntries(alive(s).map(p => [p.id, worth(p)])); // shown on the end screen
  // A tie: each tied player rolls one die and the highest wins. Players who roll the same high number roll again.
  const best = Math.max(...Object.values(s.totals));
  let tied = alive(s).filter(p => s.totals[p.id] === best).map(p => p.id);
  s.tie = [];
  while (tied.length > 1) {
    const rolls = tied.map(playerId => ({ playerId, n: die(s.rng.seed, s.rng.count++) })), high = Math.max(...rolls.map(r => r.n));
    s.tie.push(rolls); ev.push({ type: 'tieRoll', rolls });
    tied = rolls.filter(r => r.n === high).map(r => r.playerId);
  }
  s.winner = tied[0];
}
function nextTurn(s, ev) {
  let i = s.turn;
  for (;;) {
    i = (i + 1) % s.players.length;
    if (i === (s.starter ?? 0)) s.round++; // a round goes once around the table, from whoever went first
    const q = s.players[i];
    if (q.out) continue;
    if (!q.skip) break;
    q.skip = false; ev.push({ type: 'lostTurn', playerId: q.id });
  }
  Object.assign(s, { turn: i, phase: 'roll', again: false, doubles: 0, auction: null, due: null, debts: [] });
  if (s.rules.rounds && s.round > s.rules.rounds) finish(s, ev);
}
function auctionStep(s, from, ev) {
  const a = s.auction;
  const order = s.players.map(p => p.id);
  if (!a.in.length || (a.in.length === 1 && a.leader === a.in[0])) {
    if (a.leader) { by(s, a.leader).cash -= a.bid; s.owners[a.pos] = a.leader; ev.push({ type: 'won', playerId: a.leader, pos: a.pos, amount: a.bid }); }
    else ev.push({ type: 'unsold', pos: a.pos });
    s.auction = null; return after(s);
  }
  let i = order.indexOf(from);
  do { i = (i + 1) % order.length; } while (!a.in.includes(order[i]));
  a.turn = order[i];
}

// Every change ends here: pay what is owed, keep the last things that happened, and count the version.
const LOG = 30;
function commit(s, ev) {
  if (s.phase !== 'ended') payDebts(s, ev);
  s.log = [...s.log, ...ev.filter(e => e.type !== 'bid')].slice(-LOG);
  s.version++;
  return { state: s, events: ev };
}

export function applyAction(state, action) {
  const s = copy(state), ev = [], { type, playerId, amount } = action || {};
  if (s.phase === 'ended') return fail('ended', 'The game is over.');
  if (!INTENTS.includes(type)) return fail('unknown', 'Unknown move.');
  const me = by(s, playerId);
  if (!me || me.out) return fail('player', 'You are not in this game.');
  const done = () => commit(s, ev);
  if (type === 'voteEnd') {
    s.votes = s.votes.includes(playerId) ? s.votes.filter(id => id !== playerId) : [...s.votes, playerId];
    if (voted(s)) finish(s, ev);
    return done();
  }
  if (type === 'propose') {
    const t = { from: playerId, to: action.to, give: pick(action.give), get: pick(action.get) };
    if (s.trade) return fail('trade', 'Another trade is still waiting for an answer.');
    if (s.phase === 'auction' || s.phase === 'pay' || s.phase === 'pick' || s.phase === 'first' || (s.phase === 'buy' && playerId !== actor(s))) return fail('trade', 'You can trade once this choice is made.');
    if (!tradeOk(s, t)) return fail('trade', 'Check the offer: it is empty, or someone does not have that much cash or those places or cards.');
    s.trade = t; (s.asked ||= {})[playerId] = s.round; return done();
  }
  if (type === 'accept' || type === 'reject') {
    const t = s.trade;
    if (!t || !(playerId === t.to || (type === 'reject' && playerId === t.from))) return fail('trade', 'No trade for you.');
    if (type === 'accept') {
      if (s.phase === 'auction' || !tradeOk(s, t)) return fail('trade', 'That trade is no longer possible.');
      swap(s, by(s, t.from), me, t.give); swap(s, me, by(s, t.from), t.get); ev.push({ type: 'traded', from: t.from, to: t.to, cash: t.give.cash - t.get.cash, give: t.give, get: t.get, mortgaged: [...t.give.places, ...t.get.places].filter(i => s.mortgaged[i]) });
    } else ev.push({ type: 'tradeOff', from: t.from, to: t.to, by: playerId });
    s.trade = null; return done();
  }
  if (playerId !== actor(s)) return fail('turn', 'It is not your turn.');
  const p = by(s, playerId), wrong = () => fail('phase', 'You cannot do that now.');
  if (type === 'pickPiece') {
    if (s.phase !== 'pick' || !freePieces(s).includes(action.piece)) return fail('piece', 'That piece is not available.');
    p.piece = action.piece; advancePick(s, ev);
  } else if (type === 'rollFirst') {
    if (s.phase !== 'first') return wrong();
    rollFirst(s, p, ev);
  } else if (['build', 'sellBuilding', 'mortgage', 'unmortgage'].includes(type)) {
    if (s.phase === 'auction' || s.phase === 'pay' || !can(s, p, type, action.pos)) return wrong();
    manage(s, p, type, action.pos, ev);
  } else if (type === 'bankrupt') {
    if (s.phase === 'pay' || p.cash >= 0 || p.cash + raisable(s, p) >= 0) return wrong();
    bankrupt(s, p, ev);
  } else if (type === 'roll') {
    if (s.phase !== 'roll' || p.cash < 0) return wrong();
    if (s.trade) ev.push({ type: 'tradeOff', from: s.trade.from, to: s.trade.to });
    s.trade = null; s.debts = [];
    s.card = s.paid = null;
    const d = [die(s.rng.seed, s.rng.count++), die(s.rng.seed, s.rng.count++)], dbl = d[0] === d[1];
    s.dice = d; ev.push({ type: 'rolled', playerId, dice: d });
    if (p.jail !== null) {
      s.again = false;
      if (!dbl && ++p.jail < s.rules.jailTries) s.phase = 'end';
      else { if (!dbl) { const now = charge(s, p, s.rules.jailFee, null); ev.push({ type: 'jailFee', playerId, amount: s.rules.jailFee, now }); } p.jail = null; move(s, p, d[0] + d[1], ev); }
    } else {
      s.doubles = dbl ? s.doubles + 1 : 0; s.again = dbl;
      if (s.doubles === s.rules.jailDoubles) { jail(s, p, ev); after(s); } else move(s, p, d[0] + d[1], ev);
    }
  } else if (type === 'payRent') {
    if (s.phase !== 'pay') return wrong();
    payRent(s, ev);
  } else if (type === 'payJail') {
    if (s.phase !== 'roll' || p.jail === null || p.cash < s.rules.jailFee) return wrong();
    p.cash -= s.rules.jailFee; s.pot += s.rules.jailFee; p.jail = null; ev.push({ type: 'jailFee', playerId, amount: s.rules.jailFee, now: s.rules.jailFee });
  } else if (type === 'useCard') {
    if (s.phase !== 'roll' || p.jail === null || !p.free.length) return wrong();
    const [name, i] = p.free.shift(); s.decks[name].push(i); p.jail = null;
  } else if (type === 'buy' || type === 'skipBuy' || type === 'auction') {
    if (s.phase !== 'buy') return wrong();
    if (type === 'buy') {
      const { price } = BOARD[p.pos];
      if (p.cash < price) return fail('cash', 'Not enough money.');
      p.cash -= price; s.owners[p.pos] = playerId; ev.push({ type: 'bought', playerId, pos: p.pos, amount: price }); after(s);
    } else if (type === 'skipBuy') { ev.push({ type: 'passed', playerId, pos: p.pos }); after(s); }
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
    nextTurn(s, ev);
  }
  return done();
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
      else if (state.phase === 'first') choices = [c('rollFirst', 'Roll to go first')];
      else if (state.phase === 'roll' && !debt) choices = [c('roll', 'Roll dice'), ...(me.jail !== null && me.cash >= state.rules.jailFee ? [c('payJail', `Pay $${state.rules.jailFee}`)] : []), ...(me.jail !== null && me.free.length ? [c('useCard', 'Use jail card')] : [])];
      else if (state.phase === 'buy') choices = [...(me.cash >= BOARD[me.pos].price ? [c('buy', `Buy $${BOARD[me.pos].price}`)] : []), c('auction', 'Auction it'), c('skipBuy', 'Leave it')];
      else if (state.phase === 'pay') choices = [c('payRent', `OK, pay $${state.due.amount}`)];
      else if (state.phase === 'auction') {
        const bids = state.rules.bidSteps.map(n => state.auction.bid + n).filter(n => n <= me.cash);
        if (!bids.length && me.cash > state.auction.bid) bids.push(me.cash); // the last few dollars
        choices = [...bids.map(n => c('bid', `Bid $${n}`, n)), c('passBid', 'Pass')];
      }
      else if (!debt) choices = [c('endTurn', 'End turn')];
      if (debt && state.phase !== 'pay' && me.cash + raisable(state, me) < 0) choices.push(c('bankrupt', 'Declare bankruptcy'));
      if (state.phase !== 'auction' && state.phase !== 'pay') for (const type of ['build', 'sellBuilding', 'mortgage', 'unmortgage']) BOARD.forEach((b, i) => {
        if (!can(state, me, type, i)) return;
        const names = RUNS[b.name] || LEVELS;
        const label = type === 'build' ? `Build ${names[lvl(state, i)]} $${b.cost}` : type === 'sellBuilding' ? `Sell ${names[lvl(state, i) - 1]} +$${sellBack(state.rules, i)}` : type === 'mortgage' ? `Mortgage +$${mortgageValue(state.rules, i)}` : `Buy back $${buyBack(state.rules, i)}`;
        manageList.push({ type, pos: i, label: `${b.name}: ${label}` });
      });
    }
    const t = state.trade;
    if (t?.to === viewerId) choices.push(c('accept', 'Accept trade'), c('reject', 'Refuse trade'));
    if (t?.from === viewerId) choices.push(c('reject', 'Cancel trade'));
    const trade = t || state.phase === 'auction' || state.phase === 'pay' || state.phase === 'pick' || state.phase === 'first' || (state.phase === 'buy' && !mine) ? null : Object.fromEntries(alive(state).map(p => [p.id,
      { places: Object.keys(state.owners).map(Number).filter(i => state.owners[i] === p.id && !built(state, i)), cards: p.free.length }]));
    prompt = { choices, manage: manageList, trade, people: alive(state).filter(p => !p.computer).length, voteEnd: me.computer ? null : state.votes.includes(viewerId) ? 'Take back end vote' : 'Vote to end game' };
  }
  for (const q of pub.players) q.connected = connected ? connected.has(q.id) : true;
  return { ...pub, you: viewerId, actor: state.phase === 'ended' ? null : actor(state), prompt };
}
export const filterEvent = event => copy(event);
// Computer players. They only use their own view of the game.
// Does this player own the rest of the set this place is in?
const completes = (owners, id, i) => BOARD[i].type === 'place' && spots(BOARD[i].set).every(j => j === i || owners[j] === id);
// What a place is worth to a player: double if it completes their set, less the cost of buying back a mortgage.
const value = (view, id, i, owners = view.owners) => BOARD[i].price * (completes(owners, id, i) ? 2 : 1) - (view.mortgaged[i] ? buyBack(view.rules, i) : 0);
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
    const owner = view.owners[i], cash = BOARD[i].price * 2 - (view.mortgaged[i] ? buyBack(view.rules, i) : 0);
    if (BOARD[i].type !== 'place' || !owner || owner === me.id || me.cash - cash < BOT.reserve) continue;
    if (!view.prompt.trade[owner]?.places.includes(i) || !completes(view.owners, me.id, i)) continue;
    return { type: 'propose', playerId: me.id, to: owner, give: { places: [], cash, cards: 0 }, get: { places: [i], cash: 0, cards: 0 } };
  }
  return null;
}
// memo: an object to keep notes in between calls. now: the time in milliseconds. Without them it waits for ever for an answer to an open offer.
export function decide(view, playerId, memo = {}, now = 0) {
  if (view.you !== playerId || !view.prompt) return null;
  const { choices, manage: list } = view.prompt;
  // On its turn it holds still while any offer is open, because rolling would wipe it. The clock restarts for each
  // offer, but one turn never holds longer than offerHoldMs, so nobody can stall it with offer after offer.
  const turn = `${view.round} ${view.turn}`;
  if (memo.turn !== turn) Object.assign(memo, { turn, holdSince: null });
  const open = view.trade && view.actor === playerId ? JSON.stringify(view.trade) : null;
  if (memo.offer !== open) Object.assign(memo, { offer: open, offerSince: null });
  if (view.trade?.to === playerId) return { type: goodTrade(view, playerId) ? 'accept' : 'reject', playerId };
  if (view.actor !== playerId) return null;
  const me = view.players.find(p => p.id === playerId);
  const has = type => choices.some(c => c.type === type);
  const go = (type, extra) => ({ type, playerId, ...extra });
  if (has('payRent')) return go('payRent');
  if (me.cash < 0) {
    const inFullSet = i => spots(BOARD[i].set).every(j => view.owners[j] === playerId);
    const m = list.find(x => x.type === 'mortgage' && !inFullSet(x.pos)) || list.find(x => x.type === 'sellBuilding') || list.find(x => x.type === 'mortgage');
    if (m) return go(m.type, { pos: m.pos });
    if (has('bankrupt')) return go('bankrupt');
  }
  if (has('rollFirst')) return go('rollFirst');
  if (view.phase === 'pick') return go('pickPiece', { piece: choices.find(c => c.type === 'pickPiece').piece });
  if (view.phase === 'auction') {
    const i = view.auction.pos, mine = value(view, playerId, i);
    const key = completes(view.owners, playerId, i);
    const blocks = view.players.some(p => p.id !== playerId && !p.out && completes(view.owners, p.id, i));
    const limit = Math.min(key ? mine * BOT.bidOwnSet : blocks ? BOARD[i].price * BOT.bidBlock : BOARD[i].price * BOT.bidOther, me.cash - (key ? 0 : BOT.reserve));
    const bid = choices.find(c => c.type === 'bid');
    return bid && bid.amount <= limit ? go('bid', { amount: bid.amount }) : go('passBid');
  }
  if (open) {
    memo.offerSince ??= now; memo.holdSince ??= now;
    if (now - memo.offerSince < view.rules.offerWaitMs && now - memo.holdSince < view.rules.offerHoldMs) return null;
    if (view.trade.from === playerId) return go('reject');
  }
  if (view.phase === 'buy') {
    const key = completes(view.owners, playerId, me.pos);
    return go(has('buy') && me.cash - BOARD[me.pos].price >= (key ? 0 : BOT.reserve) ? 'buy' : 'auction');
  }
  const cost = m => m.type === 'build' ? BOARD[m.pos].cost : buyBack(view.rules, m.pos);
  for (const type of ['unmortgage', 'build']) {
    const best = list.filter(m => m.type === type && me.cash - cost(m) >= BOT.reserve).sort((a, b) => BOARD[b.pos].price - BOARD[a.pos].price)[0];
    if (best) return go(type, { pos: best.pos });
  }
  const trade = offer(view, me);
  if (trade) return trade;
  if (has('useCard')) return go('useCard');
  if (has('payJail') && me.cash >= BOT.reserve * 3 && view.round <= 10) return go('payJail');
  if (has('roll')) return go('roll');
  return has('endTurn') ? go('endTurn') : null;
}
export function resolvePrompt(state, playerId) {
  if (state.trade?.to === playerId) return applyAction(state, { type: 'reject', playerId });
  if (playerId === actor(state) && state.players[state.turn].cash < 0 && state.phase !== 'auction' && state.phase !== 'pay') {
    const s = copy(state), ev = []; settle(s, ev);
    return commit(s, ev);
  }
  if (state.phase === 'pick') return applyAction(state, { type: 'pickPiece', playerId, piece: freePieces(state)[0] });
  const type = { first: 'rollFirst', roll: 'roll', buy: 'skipBuy', pay: 'payRent', auction: 'passBid', end: 'endTurn' }[state.phase];
  return applyAction(state, { type, playerId });
}
export function skipTurn(state) {
  if (state.phase === 'ended') return fail('ended', 'The game is over.');
  const s = copy(state), ev = [{ type: 'skipped', playerId: state.players[state.turn].id }], was = s.turn;
  s.trade = null;
  if (s.phase === 'pick') { s.players[was].piece = freePieces(s)[0]; advancePick(s, ev); return commit(s, ev); }
  if (s.phase === 'first') { rollFirst(s, s.players[was], ev); return commit(s, ev); }
  if (s.due) payRent(s, ev);
  if (s.players[was].cash < 0) settle(s, ev);
  if (s.phase !== 'ended' && s.turn === was) nextTurn(s, ev);
  return commit(s, ev);
}
export function kickPlayer(state, playerId) {
  if (state.phase === 'ended' || !by(state, playerId) || by(state, playerId).out) return fail('player', 'Cannot remove that player.');
  const s = copy(state), ev = [{ type: 'kicked', playerId }];
  const current = s.players[s.turn].id === playerId, bidding = s.phase === 'auction' && s.auction.turn === playerId;
  if (current) s.due = null;
  release(s, by(s, playerId), null); by(s, playerId).kicked = true;
  by(s, playerId).cash = Math.max(0, by(s, playerId).cash); // an unpaid debt leaves with them
  if (s.auction) { s.auction.in = s.auction.in.filter(id => id !== playerId); if (s.auction.leader === playerId) Object.assign(s.auction, { leader: null, bid: 0 }); }
  if (over(s)) finish(s, ev);
  else if (s.phase === 'pick') advancePick(s, ev);
  else if (s.phase === 'first') nextFirst(s, ev);
  else if (current) nextTurn(s, ev);
  else if (bidding || (s.auction && s.auction.in.length < 2)) auctionStep(s, playerId, ev);
  return commit(s, ev);
}
