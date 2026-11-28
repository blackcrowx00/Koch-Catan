import { test } from 'node:test';
import assert from 'node:assert/strict';
import { legalRobberHexes, robberVictims, pendingActors } from '../../shared/engine.js';
import { handSize } from '../../shared/cards.js';
import { createBoardState } from '../../shared/board.js';
import { mainGame, act, actEvents, rejects, forceDice, hand, put, setHand, V } from './helpers.js';

function rollSeven(s) {
  forceDice(s, [3, 4]);
  return act(s, { type: 'rollDice', playerId: 'p1' });
}

test('7: no production', () => {
  const s = mainGame(3);
  put(s, V(-1, 0, 'N'), 'p1', 'city');
  const after = rollSeven(s);
  assert.equal(handSize(hand(after, 'p1')), 0);
});

test('7: hand limit is 9; more than 9 discards floor(hand / 2)', () => {
  const s = mainGame(3);
  setHand(s, 'p1', { wood: 9 });           // at the limit: keeps all
  setHand(s, 'p2', { wood: 5, ore: 5 });   // 10 -> discard 5
  setHand(s, 'p3', { sheep: 11 });         // 11 -> discard 5
  const after = rollSeven(s);
  assert.equal(after.turn.step, 'discard');
  assert.deepEqual(after.turn.pendingDiscards, { p2: 5, p3: 5 });
  assert.deepEqual(pendingActors(after).sort(), ['p2', 'p3']);
});

test('7: no one over the limit goes straight to the robber', () => {
  const after = rollSeven(mainGame(3));
  assert.equal(after.turn.step, 'robber');
});

test('discard: player chooses the cards; must be the exact count and cards they hold', () => {
  const s = mainGame(3);
  setHand(s, 'p2', { wood: 5, ore: 5 });
  let after = rollSeven(s);
  rejects(after, { type: 'discard', playerId: 'p2', cards: { wood: 4 } }, 'WRONG_COUNT');
  rejects(after, { type: 'discard', playerId: 'p2', cards: { wood: 6 } }, 'WRONG_COUNT');
  rejects(after, { type: 'discard', playerId: 'p2', cards: { sheep: 5 } }, 'MISSING_CARDS');
  rejects(after, { type: 'discard', playerId: 'p2', cards: { gold: 5 } }, 'BAD_CARDS');
  rejects(after, { type: 'discard', playerId: 'p3', cards: {} }, 'NOT_PENDING');
  after = act(after, { type: 'discard', playerId: 'p2', cards: { wood: 2, ore: 3 } });
  assert.deepEqual(hand(after, 'p2'), { wood: 3, brick: 0, sheep: 0, wheat: 0, ore: 2 });
});

test('discard: all discards finish before the robber moves', () => {
  const s = mainGame(3);
  setHand(s, 'p1', { wood: 10 });
  setHand(s, 'p2', { ore: 12 });
  put(s, V(-1, 0, 'N'), 'p2');
  let after = rollSeven(s);
  rejects(after, { type: 'moveRobber', playerId: 'p1', hex: '-1,0', victimId: 'p2' }, 'WRONG_STEP');
  after = act(after, { type: 'discard', playerId: 'p1', cards: { wood: 5 } });
  assert.equal(after.turn.step, 'discard');
  rejects(after, { type: 'moveRobber', playerId: 'p1', hex: '-1,0', victimId: 'p2' }, 'WRONG_STEP');
  after = act(after, { type: 'discard', playerId: 'p2', cards: { ore: 6 } });
  assert.equal(after.turn.step, 'robber');
});

test('discard: other players see the count, the type goes only to the discarder', () => {
  const s = mainGame(3);
  setHand(s, 'p2', { wood: 10 });
  const { events } = actEvents(rollSeven(s), { type: 'discard', playerId: 'p2', cards: { wood: 5 } });
  assert.equal(events[0].count, 5);
  assert.deepEqual(events[0].private.to, ['p2']);
  assert.equal(events[0].cards, undefined);
});

test('robber: must move to a different land hex with an opponent building', () => {
  const s = mainGame(3);
  put(s, V(-1, 0, 'N'), 'p2');  // touches -1,0 / -1,-1 / 0,-1
  put(s, V(1, 1, 'S'), 'p1');   // own only: 1,1 / 0,2
  const after = rollSeven(s);
  assert.deepEqual(legalRobberHexes(after, 'p1').sort(), ['-1,-1', '-1,0', '0,-1']);
  rejects(after, { type: 'moveRobber', playerId: 'p1', hex: '1,1' }, 'BAD_ROBBER_HEX');      // only own building
  rejects(after, { type: 'moveRobber', playerId: 'p1', hex: '2,-2' }, 'BAD_ROBBER_HEX');     // empty hex
  rejects(after, { type: 'moveRobber', playerId: 'p1', hex: '9,9' }, 'BAD_ROBBER_HEX');      // off board
  rejects(after, { type: 'moveRobber', playerId: 'p2', hex: '-1,0' }, 'NOT_YOUR_TURN');
});

test('robber: cannot stay on the same hex', () => {
  const s = mainGame(3);
  put(s, V(-1, 0, 'N'), 'p2');
  s.board.robberHex = '-1,0';
  assert.ok(!legalRobberHexes(rollSeven(s), 'p1').includes('-1,0'));
});

test('robber: desert is legal only with an opponent building touching it', () => {
  let s = mainGame(3);
  s.board.robberHex = '1,-2';
  put(s, V(0, 0, 'N'), 'p1'); // own building on the desert only
  put(s, V(2, 0, 'SE'), 'p2');
  assert.ok(!legalRobberHexes(rollSeven(s), 'p1').includes('0,0'));
  s = mainGame(3);
  s.board.robberHex = '1,-2';
  put(s, V(0, 0, 'S'), 'p2');
  setHand(s, 'p2', { wheat: 1 });
  const after = rollSeven(s);
  assert.ok(legalRobberHexes(after, 'p1').includes('0,0'));
  // The steal still happens on the desert.
  const moved = act(after, { type: 'moveRobber', playerId: 'p1', hex: '0,0', victimId: 'p2' });
  assert.equal(hand(moved, 'p1').wheat, 1);
});

test('robber: land hexes only', () => {
  const def = { id: 't', hexes: [
    { q: 0, r: 0, terrain: 'wood', number: 5 },
    { q: 1, r: 0, terrain: 'sea' },
    { q: 0, r: 1, terrain: 'ore', number: 6 },
    { q: -1, r: 1, terrain: 'desert' },
  ] };
  const s = mainGame(3, { board: def });
  put(s, V(0, 0, 'SE'), 'p2'); // touches wood, sea, ore
  const hexes = legalRobberHexes(rollSeven(s), 'p1');
  assert.ok(!hexes.includes('1,0'));
  assert.deepEqual(hexes.sort(), ['0,0', '0,1']);
});

test('robber: if no hex is legal, any other land hex is allowed (never hang)', () => {
  const s = mainGame(3);
  const after = rollSeven(s); // no buildings anywhere
  const hexes = legalRobberHexes(after, 'p1');
  assert.equal(hexes.length, 18);
  assert.ok(!hexes.includes(after.board.robberHex));
  const moved = act(after, { type: 'moveRobber', playerId: 'p1', hex: hexes[0] });
  assert.equal(moved.turn.step, 'main');
});

test('steal: roller picks the victim from opponents on the hex with at least 1 card', () => {
  const s = mainGame(4);
  put(s, V(-1, 0, 'N'), 'p2');
  put(s, V(-1, 0, 'S'), 'p3');
  put(s, V(-1, 0, 'NE'), 'p1');
  setHand(s, 'p2', { ore: 1 });
  // p3 has no cards
  const after = rollSeven(s);
  assert.deepEqual(robberVictims(after, '-1,0', 'p1'), ['p2']);
  rejects(after, { type: 'moveRobber', playerId: 'p1', hex: '-1,0', victimId: 'p3' }, 'BAD_VICTIM');
  rejects(after, { type: 'moveRobber', playerId: 'p1', hex: '-1,0', victimId: 'p1' }, 'BAD_VICTIM');
  rejects(after, { type: 'moveRobber', playerId: 'p1', hex: '-1,0' }, 'BAD_VICTIM');
  rejects(after, { type: 'moveRobber', playerId: 'p1', hex: '-1,0', victimId: 'p4' }, 'BAD_VICTIM');
});

test('steal: one random card moves from victim to thief; type is private to the two', () => {
  const s = mainGame(3);
  put(s, V(-1, 0, 'N'), 'p2');
  setHand(s, 'p2', { ore: 2, wood: 1 });
  const { state, events } = actEvents(rollSeven(s), { type: 'moveRobber', playerId: 'p1', hex: '-1,0', victimId: 'p2' });
  assert.equal(handSize(hand(state, 'p2')), 2);
  assert.equal(handSize(hand(state, 'p1')), 1);
  const stole = events.find((e) => e.type === 'stole');
  assert.deepEqual(stole.private.to, ['p1', 'p2']);
  assert.equal(hand(state, 'p1')[stole.private.card], 1);
  assert.equal(stole.card, undefined);
  assert.equal(state.board.robberHex, '-1,0');
  assert.equal(state.turn.step, 'main');
});

test('steal: the stolen card is random (seeded)', () => {
  const seen = new Set();
  for (let seed = 1; seed < 40; seed++) {
    const s = mainGame(3, { seed });
    put(s, V(-1, 0, 'N'), 'p2');
    setHand(s, 'p2', { ore: 1, wood: 1, wheat: 1 });
    const after = act(rollSeven(s), { type: 'moveRobber', playerId: 'p1', hex: '-1,0', victimId: 'p2' });
    seen.add(Object.keys(hand(after, 'p1')).find((r) => hand(after, 'p1')[r] === 1));
  }
  assert.equal(seen.size, 3);
});

test('steal: no one qualifies means no steal, and no victim may be named', () => {
  const s = mainGame(3);
  put(s, V(-1, 0, 'N'), 'p2'); // p2 has no cards
  const after = rollSeven(s);
  rejects(after, { type: 'moveRobber', playerId: 'p1', hex: '-1,0', victimId: 'p2' }, 'BAD_VICTIM');
  const { state, events } = actEvents(after, { type: 'moveRobber', playerId: 'p1', hex: '-1,0' });
  assert.ok(!events.some((e) => e.type === 'stole'));
  assert.equal(state.turn.step, 'main');
});

test('board helper: createBoardState is plain JSON', () => {
  const b = createBoardState({ id: 'x', hexes: [{ q: 0, r: 0, terrain: 'desert' }] });
  assert.deepEqual(JSON.parse(JSON.stringify(b)), b);
});
