// One test or more for each numbered rule in RULES.md that the other files don't cover.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, applyAction, gameView, skipTurn, kickPlayer, resolvePrompt, decide, INTENTS } from '../engine/index.js';
import { die } from '../engine/rng.js';
import { BOARD, CARDS, COLORS, LEVELS, RULES, SETS, SUBTITLE } from '../config.js';

const S = 'Strike it Rich', T = '10th Mountain Cache';
const game = (over = {}, n = 2) => Object.assign(createGame({ players: ['a', 'b', 'c', 'd', 'e'].slice(0, n).map(id => ({ id })), seed: 7, rules: { pickPieces: false, rollFirst: false } }), over);
const at = name => BOARD.findIndex(b => b.name === name);
const act = (s, type, more = {}, playerId = 'a') => applyAction(s, { type, playerId, ...more });
// Rolls these dice, and says OK to any rent.
const ok = s => (s.phase === 'pay' ? applyAction(s, { type: 'payRent', playerId: s.players[s.turn].id }).state : s);
const roll = (s, x, y) => ok(land(s, x, y));
function land(s, x = 1, y = 2) { let c = 0; while (die(7, c) !== x || die(7, c + 1) !== y) c++; s.rng.count = c; return act(s, 'roll', {}, s.players[s.turn].id).state; }
const cash = s => s.players.map(p => p.cash);
/** Player a draws this card. */
function draw(deck, text, over = {}, n = 2) {
  const s = game(over, n), i = CARDS[deck].findIndex(c => c[0].startsWith(text));
  assert.ok(i >= 0, text);
  s.players[0].pos = (deck === S ? 7 : 17) - 3; s.decks[deck] = [i, ...s.decks[deck].filter(x => x !== i)];
  return roll(s);
}
const side = o => ({ places: [], cash: 0, cards: 0, ...o });
const propose = (s, give, get, from = 'a', to = 'b') => act(s, 'propose', { to, give: side(give), get: side(get) }, from);

test('rule 1: 2 to 4 players', () => {
  for (const n of [1, 5]) assert.throws(() => game({}, n));
  for (const n of [2, 3, 4]) assert.equal(game({}, n).players.length, n);
});
test('rule 7: 25 places in 9 color sets, as listed', () => {
  const sets = {};
  for (const b of BOARD) if (b.type === 'place') (sets[SETS[b.set]] ||= []).push(b.name);
  assert.deepEqual(sets, {
    'Brown': ['Dollar Store', 'Ace Hardware'],
    'Light Blue': ['Grateful Paws', "Earl's", 'National Fish Hatchery'],
    'Orange': ['Elks Club', 'Koda Lake', "Quincy's"],
    'Light Green': ['City on a Hill', 'High Mountain Pies', 'Manhattan Bar'],
    'Red': ['Tabor Opera House', 'National Mining Museum', 'Leadville Railroad'],
    'Dark Green': ['Mt. Massive Golf Course', "Hank's Hunting Grounds", 'The Valley', 'Mt. Princeton Hot Springs'],
    'Yellow': ['Mineral Belt Trail', 'Mt. Elbert', 'Mt. Massive'],
    'Pink': ['Ski Cooper', 'Melanzana'],
    'Purple': ['Giddy Betsy', 'The Cabin'],
  });
  assert.equal(new Set(COLORS).size, SETS.length);
});
test('rule 8: water rent is $40, $80, $160, and waters take no buildings', () => {
  for (const [owned, rent] of [[[5], 40], [[5, 25], 80], [[5, 25, 35], 160]]) {
    const s = game({ owners: Object.fromEntries(owned.map(i => [i, 'b'])) }); s.players[0].pos = 2;
    assert.deepEqual(cash(roll(s)), [1500 - rent, 1500 + rent]);
  }
  assert.ok(act(game({ owners: { 5: 'a', 25: 'a', 35: 'a' } }), 'build', { pos: 5 }).error);
});
test('rules 9 and 20: each fee is charged and goes to the Dump', () => {
  for (const [name, fee] of [['Parking Lot', 75], ['HOA Fee', 100], ['Leadville Taxes', 150]]) {
    const s = game(); s.players[0].pos = at(name) - 3;
    const r = roll(s);
    assert.equal(r.players[0].cash, 1500 - fee); assert.equal(r.pot, fee);
  }
});
test('rule 11: a place can be left unsold', () => {
  const s = game({ phase: 'buy' }); s.players[0].pos = 1;
  const r = act(s, 'skipBuy').state;
  assert.equal(r.owners[1], undefined); assert.equal(r.phase, 'end');
});
test('rules 13 and 16: rent is 5, 12, 25, 35 times the basic rent with buildings', () => {
  [5, 12, 25, 35].forEach((times, k) => {
    const s = game({ owners: { 1: 'b', 3: 'b' }, levels: { 3: k + 1 } });
    assert.equal(roll(s).players[1].cash, 1500 + 7 * times);
  });
});
test('rule 16: level names, and Ski Cooper has its own', () => {
  const owners = { 36: 'a', 37: 'a', 38: 'a', 39: 'a' };
  ['Green', 'Blue', 'Black', 'Double Black'].forEach((run, k) => {
    const labels = gameView(game({ owners, levels: { 36: k, 37: k, 38: k, 39: k } }), 'a').prompt.manage.map(m => m.label);
    assert.ok(labels.includes(`Ski Cooper: Build ${run} $170`)); assert.ok(labels.includes(`Melanzana: Build ${LEVELS[k]} $180`));
  });
});
test('rule 15: buildings are also sold evenly', () => {
  const s = game({ owners: { 36: 'a', 37: 'a' }, levels: { 36: 2, 37: 1 } });
  assert.ok(act(s, 'sellBuilding', { pos: 37 }).error);
  assert.ok(act(s, 'sellBuilding', { pos: 36 }).state);
});
test('rule 18: an offer can be made between turns, and the next roll ends it', () => {
  const s = propose(game({ owners: { 1: 'b' } }), { places: [1] }, { cash: 60 }, 'b', 'a').state;
  const r = roll(s);
  assert.equal(r.trade, null); assert.ok(r.log.some(e => e.type === 'tradeOff'));
});
test('rule 19: jail cards can be traded; a set with buildings cannot', () => {
  const s = game({ owners: { 36: 'a', 37: 'a' }, levels: { 36: 1 } }); s.players[0].free = [[S, 12]];
  assert.ok(propose(s, { places: [37] }, { cash: 5 }).error);
  const r = act(propose(s, { cards: 1 }, { cash: 5 }).state, 'accept', {}, 'b').state;
  assert.deepEqual(r.players.map(p => p.free.length), [0, 1]); assert.deepEqual(cash(r), [1505, 1495]);
});
test('rule 23: doubles free you from jail for nothing, with no extra roll', () => {
  const s = game(); Object.assign(s.players[0], { pos: 10, jail: 1 });
  const r = roll(s, 2, 2);
  assert.equal(r.players[0].jail, null); assert.equal(r.players[0].cash, 1500); assert.equal(r.players[0].pos, 14); assert.equal(r.again, false);
});
test('rule 24: the owner collects rent in jail', () => {
  const s = game({ owners: { 3: 'b' } }); Object.assign(s.players[1], { pos: 10, jail: 0 });
  assert.equal(roll(s).players[1].cash, 1507);
});
test('rule 25: advancing past Start pays $200', () => {
  const s = game(); s.players[0].pos = at('Mt. Massive Golf Course') - 6; // the Rock Shop, 3 before it
  s.decks[S] = [CARDS[S].findIndex(c => c[2] === 'City on a Hill')];
  const r = roll(s);
  assert.equal(r.players[0].pos, at('City on a Hill')); assert.equal(r.players[0].cash, 1700);
});
test('rule 27: no rent on a mortgaged place', () => {
  assert.deepEqual(cash(roll(game({ owners: { 3: 'b' }, mortgaged: { 3: true } }))), [1500, 1500]);
});
test('rule 30: everyone still playing must vote, not counting computers or players who are out', () => {
  const s = createGame({ players: [{ id: 'a' }, { id: 'b' }, { id: 'c', computer: true }, { id: 'd' }], seed: 7, rules: { pickPieces: false, rollFirst: false } });
  s.players[3].out = true;
  const one = act(s, 'voteEnd').state;
  assert.notEqual(one.phase, 'ended');
  assert.equal(act(one, 'voteEnd', {}, 'b').state.phase, 'ended');
});
test('rule 30: a bankruptcy that leaves only voters ends the game', () => {
  const s = game({ votes: ['a', 'b'], turn: 2, phase: 'end', debts: [{ to: null, amount: 10 }] }, 3); s.players[2].cash = -10;
  assert.equal(act(s, 'bankrupt', {}, 'c').state.phase, 'ended');
});
test('rule 31: the total counts cash, places and buildings, minus mortgages', () => {
  const s = game({ rules: { ...RULES, rounds: 25 }, turn: 1, round: 25, phase: 'end', owners: { 36: 'a', 37: 'a', 39: 'b' }, levels: { 36: 1 }, mortgaged: { 39: true } });
  assert.deepEqual(act(s, 'endTurn', {}, 'b').state.totals, { a: 1500 + 340 + 360 + 170, b: 1700 });
});

test('rule 31: a tie is settled by a die roll, rolled again when the high numbers match', () => {
  const counts = new Set();
  const winners = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    const s = createGame({ players: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], seed, rules: { pickPieces: false, rollFirst: false } });
    Object.assign(s, { turn: 2, round: 25, phase: 'end' }); s.players[2].cash = 100; s.rules.rounds = 25;
    const { state: r, events } = act(s, 'endTurn', {}, 'c');
    const last = r.tie.at(-1), high = Math.max(...last.map(x => x.n));
    assert.ok(r.tie.flat().every(x => x.playerId !== 'c' && x.n >= 1 && x.n <= 6), 'only tied players roll');
    assert.deepEqual(last.filter(x => x.n === high).map(x => x.playerId), [r.winner]);
    for (const again of r.tie.slice(0, -1)) assert.equal(again[0].n, again[1].n);
    assert.equal(events.filter(e => e.type === 'tieRoll').length, r.tie.length);
    counts.add(r.tie.length); winners.add(r.winner);
  }
  assert.ok(counts.has(2), 'some ties need a second roll'); assert.deepEqual([...winners].sort(), ['a', 'b']);
});
test('rule 31: no die roll without a tie', () => {
  const s = game({ rules: { ...RULES, rounds: 25 }, turn: 1, round: 25, phase: 'end' }); s.players[0].cash = 1501;
  const r = act(s, 'endTurn', {}, 'b').state;
  assert.deepEqual(r.tie, []); assert.equal(r.winner, 'a');
});
test('rule 26: two "Lose a turn" cards in one turn skip only one turn', () => {
  const s = game(); const lose = CARDS[T].findIndex(c => c[1] === 'lose');
  s.players[0].skip = true; s.players[0].pos = 14; s.decks[T] = [lose];
  let r = act(roll(s), 'endTurn').state; // a second card on top of the first
  assert.equal(r.turn, 1);
  r = act(Object.assign(r, { phase: 'end' }), 'endTurn', {}, 'b').state;
  assert.equal(r.turn, 1, 'a is skipped once');
  r = act(Object.assign(r, { phase: 'end' }), 'endTurn', {}, 'b').state;
  assert.equal(r.turn, 0, 'then plays');
});

test('cards that collect or pay do exactly what they say', () => {
  for (const deck of [S, T]) for (const [text, kind, value] of CARDS[deck]) {
    if (kind !== 'get' && kind !== 'pay') continue;
    assert.ok(text.includes(`$${value}`), text);
    const r = draw(deck, text);
    assert.equal(r.players[0].cash, 1500 + (kind === 'get' ? value : -value), text);
    assert.equal(r.pot, kind === 'pay' ? value : 0, text);
  }
});
test('cards that charge for each place or building', () => {
  const over = { owners: { 36: 'a', 37: 'a', 5: 'a', 1: 'b' }, levels: { 36: 2, 37: 1 } };
  assert.equal(draw(T, 'Septic system', over).players[0].cash, 1200);
  assert.equal(draw(T, 'Replace the septic', over).players[0].cash, 1425);
});
test('card: the player on your right gets $50, skipping anyone who is out', () => {
  assert.deepEqual(cash(draw(T, 'Caught on a Ring', {}, 4)), [1450, 1500, 1500, 1550]);
  const s = game({}, 4); s.players[3].out = true;
  assert.deepEqual(cash(draw(T, 'Caught on a Ring', { players: s.players }, 4)), [1450, 1500, 1550, 1500]);
});
test('cards that move you: City on a Hill is free, the others charge rent', () => {
  assert.deepEqual(cash(draw(S, 'Lucky day', { owners: { 16: 'b' } })), [1500, 1500]);
  assert.deepEqual(cash(draw(S, 'Melly', { owners: { 37: 'b' } })), [1464, 1536]);
  for (const [text, name] of [['Wake everyone', 'Ski Cooper'], ['Enjoy the fireworks', 'The Cabin']]) assert.equal(draw(S, text).players[0].pos, at(name));
});
test('cards: lose a turn, go to jail, get out of jail free', () => {
  for (const [text, kind] of CARDS[T]) {
    const p = () => draw(T, text).players[0];
    if (kind === 'lose') assert.equal(p().skip, true, text);
    if (kind === 'jail') { assert.equal(p().jail, 0, text); assert.equal(p().cash, 1500, text); }
    if (kind === 'free') assert.equal(p().free.length, 1);
  }
  assert.equal(draw(S, 'Get out').players[0].free.length, 1);
});

// Rule 28: debts and bankruptcy.
const owing = (n, over = {}) => { const s = game({ phase: 'end', debts: [{ to: 'b', amount: n }], ...over }, 3); s.players[0].cash = -n; return s; };
test('rule 28: the owner gets only what the other player can pay, and the rest as it is raised', () => {
  const s = game({ owners: { 3: 'b', 1: 'b', 6: 'b', 8: 'b', 39: 'a' }, levels: { 3: 4 } }, 3); s.players[0].cash = 100; // rent $245
  const r = roll(s);
  assert.deepEqual(cash(r), [-145, 1600, 1500]);
  assert.deepEqual(cash(act(r, 'mortgage', { pos: 39 }).state), [55, 1745, 1500]);
});
test('rule 28: the creditor gets the same however the bankruptcy happens', () => {
  const over = { owners: { 36: 'a', 37: 'a' }, levels: { 36: 1, 37: 1 } }; // $175 from buildings, $350 from mortgages
  for (const end of [s => act(s, 'bankrupt'), s => resolvePrompt(s, 'a'), skipTurn]) {
    const r = end(owing(1000, structuredClone(over))).state;
    assert.equal(r.players[0].out, true); assert.equal(r.players[1].cash, 1500 + 175 + 350);
    assert.deepEqual(r.owners, { 36: 'b', 37: 'b' }); assert.deepEqual(r.mortgaged, { 36: true, 37: true });
  }
});
test('rule 28: a bankruptcy never costs the creditor money', () => {
  const s = game({ owners: { 13: 'b' } }, 3); Object.assign(s.players[0], { cash: 20, pos: 10, jail: 2 }); // $50 fee, then $13 rent
  const r = act(roll(s), 'bankrupt').state;
  assert.deepEqual(cash(r), [0, 1500, 1500]); assert.equal(r.pot, 20);
});
test('rule 28: removing a player who owes money does not pay the owner from nowhere', () => {
  const r = kickPlayer(owing(1000), 'a').state;
  assert.equal(r.players[1].cash, 1500); assert.equal(r.players[0].cash, 0);
});
test('rule 28: when the player who is owed is removed, their share goes to the Dump', () => {
  const s = kickPlayer(owing(100, { owners: { 39: 'a' } }), 'b').state;
  const r = act(s, 'mortgage', { pos: 39 }).state;
  assert.equal(r.players[0].cash, 100); assert.equal(r.pot, 100);
});
test('rule 20: the Dump holds only money that was really paid', () => {
  const s = game({}, 3); s.players[0].cash = 10;
  assert.equal(draw(T, 'Handy Andy', { players: s.players }, 3).pot, 10);
});

test('odd input from a phone is refused, and never throws or gets saved', () => {
  const evil = JSON.parse('{"toString":1,"valueOf":1}'), deep = JSON.parse('['.repeat(5000) + '1' + ']'.repeat(5000));
  const junk = [undefined, null, -1, 1.5, 40, 1e308, '1', '__proto__', 'constructor', true, [], [1], {}, evil, deep, 'x'.repeat(50000)];
  const owners = { 1: 'a', 3: 'a', 6: 'a', 8: 'a' };
  for (const over of [{ owners }, { owners, phase: 'buy' }, { owners, phase: 'end' }, { phase: 'auction', auction: { pos: 39, bid: 0, leader: null, turn: 'a', in: ['a', 'b'] } }]) {
    for (const v of junk) {
      for (const type of [...INTENTS, v]) for (const field of ['pos', 'amount', 'piece', 'to', 'give', 'get', 'playerId']) {
        const r = applyAction(game(over), { type, playerId: 'a', to: 'b', give: side({}), get: side({}), [field]: v });
        assert.ok(r.error || r.state);
      }
      if (v === 1) continue;
      assert.ok(propose(game(over), { places: [v] }, { cash: 1 }).error);
      assert.ok(act(game(over), 'mortgage', { pos: v }).error);
    }
  }
  assert.ok(propose(game({ owners }), { places: [1, 1] }, { cash: 1 }).error);
});
test('a computer player holds its turn for an open offer between two other players', () => {
  const s = createGame({ players: [{ id: 'a' }, { id: 'b' }, { id: 'c', computer: true }], seed: 7, rules: { pickPieces: false, rollFirst: false } });
  Object.assign(s, { turn: 2, owners: { 1: 'a' } });
  const t = propose(s, { places: [1] }, { cash: 60 }).state, memo = {}, wait = t.rules.offerWaitMs;
  assert.equal(decide(gameView(t, 'c'), 'c', memo, 1000), null);
  assert.equal(decide(gameView(t, 'c'), 'c', memo, 1000 + wait).type, 'roll');
  const done = act(t, 'accept', {}, 'b').state;
  assert.equal(decide(gameView(done, 'c'), 'c', memo, 1100).type, 'roll');
});
test('offer after offer cannot stall a computer player for ever', () => {
  const s = createGame({ players: [{ id: 'a' }, { id: 'b' }, { id: 'c', computer: true }], seed: 7, rules: { pickPieces: false, rollFirst: false } });
  Object.assign(s, { turn: 2, owners: { 1: 'a' } });
  const memo = {}; let now = 0, move = null;
  for (let k = 1; k < 50 && !move; k++, now += 20000) move = decide(gameView(propose(s, { places: [1] }, { cash: k }).state, 'c'), 'c', memo, now);
  assert.equal(move.type, 'roll');
  assert.ok(now - 20000 >= s.rules.offerHoldMs && now - 20000 < s.rules.offerHoldMs + 20000);
});
test('the log keeps the last 30 things, without bids', () => {
  let s = game({ phase: 'auction', auction: { pos: 39, bid: 0, leader: null, turn: 'a', in: ['a', 'b'] } });
  s = act(s, 'bid', { amount: 10 }).state;
  assert.deepEqual(s.log, []);
  s.log = Array.from({ length: 30 }, () => ({ type: 'old' }));
  s = act(s, 'passBid', {}, 'b').state;
  assert.equal(s.log.length, 30); assert.equal(s.log.at(-1).type, 'won');
});
test('the last few dollars can still be bid', () => {
  const s = game({ phase: 'auction', auction: { pos: 39, bid: 100, leader: 'b', turn: 'a', in: ['a', 'b'] } }); s.players[0].cash = 104;
  assert.deepEqual(gameView(s, 'a').prompt.choices.map(c => c.label), ['Bid $104', 'Pass']);
});

// Changes after the first family game (2026-12-23).
test('rule 13: rent waits for OK, and nothing else can be done first', () => {
  const s = land(game({ owners: { 3: 'b', 39: 'a' } }));
  assert.equal(s.phase, 'pay'); assert.deepEqual(cash(s), [1500, 1500]); assert.deepEqual(s.due, { to: 'b', pos: 3, amount: 7 });
  const { choices, manage, trade } = gameView(s, 'a').prompt;
  assert.deepEqual(choices.map(c => c.label), ['OK, pay $7']); assert.deepEqual(manage, []); assert.equal(trade, null);
  for (const [type, more] of [['endTurn'], ['roll'], ['bankrupt'], ['mortgage', { pos: 39 }]]) assert.ok(act(s, type, more).error, type);
  assert.ok(propose(s, { places: [39] }, { cash: 1 }).error); assert.ok(propose(s, { places: [3] }, { cash: 1 }, 'b', 'a').error);
  assert.ok(act(s, 'payRent', {}, 'b').error);
  const { state: r, events } = act(s, 'payRent');
  assert.deepEqual(cash(r), [1493, 1507]); assert.equal(r.due, null); assert.equal(r.phase, 'end');
  assert.deepEqual(events, [{ type: 'rent', from: 'a', to: 'b', amount: 7, pos: 3, now: 7 }]);
  assert.ok(act(r, 'payRent').error);
});
test('rule 13: after paying on doubles, the player still rolls again', () => {
  const r = roll(game({ owners: { 6: 'b' } }), 3, 3);
  assert.equal(r.phase, 'roll'); assert.equal(r.turn, 0);
});
test('rent that is due is paid if the host answers or skips, or a vote ends the game', () => {
  const due = () => land(game({ owners: { 3: 'b' } }));
  assert.equal(resolvePrompt(due(), 'a').state.players[1].cash, 1507);
  assert.equal(skipTurn(due()).state.players[1].cash, 1507);
  const r = act(act(due(), 'voteEnd').state, 'voteEnd', {}, 'b').state;
  assert.equal(r.phase, 'ended'); assert.deepEqual(r.totals, { a: 1493, b: 1507 + 70 });
});
test('if the owner or the visitor is removed while rent is due, no money moves', () => {
  const due = () => land(game({ owners: { 3: 'b' } }, 3));
  const noOwner = kickPlayer(due(), 'b').state;
  assert.equal(noOwner.due, null); assert.equal(noOwner.phase, 'end'); assert.equal(noOwner.players[0].cash, 1500);
  const noVisitor = kickPlayer(due(), 'a').state;
  assert.equal(noVisitor.due, null); assert.equal(noVisitor.phase, 'roll'); assert.equal(noVisitor.players[1].cash, 1500);
});
test('a computer player says OK to its rent', () => {
  assert.deepEqual(decide(gameView(land(game({ owners: { 3: 'b' } })), 'a'), 'a'), { type: 'payRent', playerId: 'a' });
});
test('rule 29: there is no round limit', () => {
  const s = game({ turn: 1, round: 400, phase: 'end' });
  const r = act(s, 'endTurn', {}, 'b').state;
  assert.equal(r.round, 401); assert.equal(r.phase, 'roll');
});
test('rule 29: the game ends when only computer players are left', () => {
  const s = createGame({ players: [{ id: 'a' }, { id: 'b', computer: true }, { id: 'c', computer: true }], seed: 7, rules: { pickPieces: false, rollFirst: false } });
  s.players[2].cash = 2000;
  const r = kickPlayer(s, 'a').state;
  assert.equal(r.phase, 'ended'); assert.equal(r.winner, 'c');
});
test('passing Start is logged', () => {
  const s = game(); s.players[0].pos = 38;
  const e = land(s).log.find(x => x.type === 'start');
  assert.deepEqual(e, { type: 'start', playerId: 'a', amount: 200 });
});
test('a move says where the piece came from, so the screen can walk it there', () => {
  const s = game(); s.players[0].pos = 38;
  assert.deepEqual(land(s).log.find(x => x.type === 'moved'), { type: 'moved', playerId: 'a', from: 38, steps: 3, pos: 1 });
});
test('a game saved before the sets changed: another player\u2019s buildings in your set never stop you raising money', () => {
  const mortgage = owing(30, { owners: { 6: 'a', 9: 'b' }, levels: { 9: 2 } });
  assert.ok(gameView(mortgage, 'a').prompt.manage.some(m => m.type === 'mortgage' && m.pos === 6));
  assert.equal(act(mortgage, 'mortgage', { pos: 6 }).state.debts.length, 0);
  const sell = owing(30, { owners: { 19: 'a', 21: 'a', 16: 'b', 22: 'b' }, levels: { 19: 1, 21: 1, 16: 2, 22: 2 } });
  assert.deepEqual(gameView(sell, 'a').prompt.manage.filter(m => m.type === 'sellBuilding').map(m => m.pos), [19, 21]);
  assert.equal(act(sell, 'sellBuilding', { pos: 19 }).state.debts.length, 0);
});
test('the middle of the board does not say Family', () => assert.doesNotMatch(SUBTITLE, /family/i));
