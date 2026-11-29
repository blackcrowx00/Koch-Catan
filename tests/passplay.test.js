// Pass-and-play (shared/passplay.js): one device, several players.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLocalGame, whoActs, applyLocal, undoLocal, botMove, isBot } from '../shared/passplay.js';
import { gameView } from '../shared/views.js';
import { decide } from '../shared/bots.js';
import { RESOURCES } from '../shared/cards.js';

const seats = (bots = []) => ['Mom', 'Sis', 'Ryan'].map((name, i) => ({ id: `p${i + 1}`, name, color: ['blue', 'orange', 'white'][i], bot: bots.includes(i) }));

function inMain(local, active = 'p1') {
  const g = local.game;
  g.phase = 'main';
  g.orderRoll = { pending: [], rolls: {} };
  g.turnOrder = ['p1', 'p2', 'p3'];
  g.turn = { number: 1, activePlayerId: active, dice: [3, 4], step: 'main', pendingDiscards: {}, offers: [], offerSeq: 1 };
  return local;
}

test('needs at least one person', () => {
  assert.throws(() => createLocalGame({ seats: seats([0, 1, 2]), seed: 1 }), /at least one person/);
  const local = createLocalGame({ seats: seats([2]), seed: 1 });
  assert.deepEqual(local.bots, ['p3']);
});

test('the device goes to whoever must act: order roll, setup, turns', () => {
  let local = createLocalGame({ seats: seats(), seed: 1 });
  assert.deepEqual(whoActs(local.game), { id: 'p1', reason: 'orderRoll' });
  local = applyLocal(local, 'p1', { type: 'rollForOrder' }).local;
  assert.equal(whoActs(local.game).id, 'p2');
});

test('on a 7, each player over the limit gets the device to discard, then the roller', () => {
  const local = inMain(createLocalGame({ seats: seats(), seed: 1 }));
  local.game.turn.step = 'discard';
  local.game.turn.pendingDiscards = { p2: 5, p3: 4 };
  assert.deepEqual(whoActs(local.game), { id: 'p2', reason: 'discard' });
  local.game.turn.pendingDiscards = {};
  local.game.turn.step = 'robber';
  assert.deepEqual(whoActs(local.game), { id: 'p1', reason: 'robber' });
});

test('a trade offer to everyone goes round the others in turn order, then back', () => {
  let local = inMain(createLocalGame({ seats: seats(), seed: 1 }));
  local.game.players[0].resources.wood = 2;
  local = applyLocal(local, 'p1', { type: 'proposeTrade', give: { wood: 1 }, get: { ore: 1 } }).local;
  assert.deepEqual(whoActs(local.game), { id: 'p2', reason: 'trade', offerId: 'o1' });
  local = applyLocal(local, 'p2', { type: 'respondTrade', offerId: 'o1', response: 'decline' }).local;
  assert.equal(whoActs(local.game).id, 'p3');
  local = applyLocal(local, 'p3', { type: 'respondTrade', offerId: 'o1', response: 'decline' }).local;
  assert.deepEqual(whoActs(local.game), { id: 'p1', reason: 'main' });
});

test('an offer aimed at one player goes only to that player; a counter comes back to the active player', () => {
  let local = inMain(createLocalGame({ seats: seats(), seed: 1 }));
  local.game.players[0].resources.wood = 2;
  local.game.players[2].resources.ore = 2;
  local = applyLocal(local, 'p1', { type: 'proposeTrade', give: { wood: 1 }, get: { ore: 1 }, to: 'p3' }).local;
  assert.equal(whoActs(local.game).id, 'p3');
  local = applyLocal(local, 'p3', { type: 'respondTrade', offerId: 'o1', response: 'counter', give: { ore: 1 }, get: { wood: 2 } }).local;
  assert.deepEqual(whoActs(local.game), { id: 'p3', reason: 'trade', offerId: 'o1' }, 'p3 still owes an answer to the original');
  local = applyLocal(local, 'p3', { type: 'respondTrade', offerId: 'o1', response: 'decline' }).local;
  assert.deepEqual(whoActs(local.game).reason, 'counter');
  assert.equal(whoActs(local.game).id, 'p1');
});

test('moves are checked by the rules engine (only the player who must act)', () => {
  const local = createLocalGame({ seats: seats(), seed: 1 });
  assert.equal(applyLocal(local, 'p1', { type: 'rollDice' }).error.code, 'WRONG_PHASE');
});

test('undo goes back one move by a person, skipping computer players\' moves', () => {
  let local = createLocalGame({ seats: seats([1]), seed: 1 });
  local = applyLocal(local, 'p1', { type: 'rollForOrder' }).local;
  local = applyLocal(local, 'p2', { type: 'rollForOrder' }).local; // computer player
  const res = undoLocal(local);
  assert.ok(!res.error);
  assert.ok(res.local.game.orderRoll.pending.includes('p1'), 'back before Mom rolled');
  assert.ok(res.local.game.version > local.game.version);
  assert.equal(undoLocal(createLocalGame({ seats: seats(), seed: 1 })).error.code, 'NO_UNDO');
});

test('a whole pass-and-play game: people and computer players, each seeing only their own view', () => {
  for (const botSeats of [[1, 2], [2], []]) {
    let local = createLocalGame({ seats: seats(botSeats), seed: 7 + botSeats.length, rules: { modules: ['pot', 'walls'] }, board: 'random' });
    const memos = {};
    let now = 0;
    let maxSaved = 0;
    for (let step = 0; step < 20000 && local.game.phase !== 'ended'; step++) {
      now += 1000;
      const who = whoActs(local.game);
      const view = gameView(local.game, who.id);
      // The device only ever shows the acting player's hand.
      for (const p of view.players) if (p.id !== who.id) assert.equal(p.resources, undefined);
      const memo = (memos[who.id] ||= { offerWaitMs: 2000 });
      if (isBot(local, who.id)) {
        // Computer players: the same move function the page uses; it must never get stuck.
        const res = botMove(local, who.id, memo, now);
        assert.ok(!res.error, res.error && res.error.message);
        local = res.local;
        continue;
      }
      // People (played here by the bot logic), through the same checks as the page.
      let intent = decide(view, who.id, memo, now);
      if (!intent && view.prompt.kind === 'main') intent = { type: 'endTurn' };
      assert.ok(intent, `no move for ${who.id} (${who.reason})`);
      const res = applyLocal(local, who.id, intent);
      if (res.error) {
        const fallback = view.prompt.kind === 'main' ? { type: 'endTurn' } : null;
        assert.ok(fallback, `${intent.type}: ${res.error.code}`);
        local = applyLocal(local, who.id, fallback).local;
      } else local = res.local;
      // What the page saves on the device (game + undo history) must fit in browser storage.
      maxSaved = Math.max(maxSaved, JSON.stringify(local).length);
    }
    assert.equal(local.game.phase, 'ended', `bots ${botSeats}: no winner`);
    assert.ok(maxSaved < 2_000_000, `saved game too big: ${maxSaved}`);
    assert.ok(RESOURCES.length);
  }
});
