// Hidden-information tests (CLAUDE.md hard rule 2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, applyAction } from '../shared/engine.js';
import { gameView, filterEvent } from '../shared/views.js';
import { chooseAction, makeRand } from './sim/bot.js';
import { RESOURCES } from '../shared/cards.js';

const PLAYERS = ['p1', 'p2', 'p3', 'p4'];

/** Play a seeded bot game, yielding every state along the way. */
function* playGame(seed, maxActions = 3000) {
  const rand = makeRand(seed);
  let state = createGame({ players: PLAYERS.map((id) => ({ id, name: id.toUpperCase() })), seed });
  const memo = {};
  for (let i = 0; i < maxActions && state.phase !== 'ended'; i++) {
    const res = applyAction(state, chooseAction(state, rand, memo));
    if (res.error) { memo.bank = 99; memo.proposals = 99; continue; }
    state = res.state;
    yield { state, events: res.events };
  }
}

function assertNoLeak(view, viewerId, state) {
  for (const p of view.players) {
    if (p.id === viewerId) assert.deepEqual(p.resources, state.players.find((x) => x.id === p.id).resources);
    else assert.equal(p.resources, undefined, `${viewerId ?? 'admin'} can see ${p.id}'s hand`);
  }
  for (const e of view.log) {
    if (e.private) assert.ok(viewerId && e.private.to.includes(viewerId), `${viewerId ?? 'admin'} sees a private ${e.type}`);
  }
  assert.equal(view.rng, undefined);
  const text = JSON.stringify(view);
  assert.ok(!text.includes('"seed"'), 'rng seed leaked');
  assert.ok(!text.includes('"private"') || viewerId, 'admin view has private data');
}

test("leak test: no view ever contains another player's cards, the rng, or others' private events", () => {
  let checked = 0;
  for (const seed of [3, 8]) {
    for (const { state, events } of playGame(seed)) {
      for (const viewer of [...PLAYERS, null]) {
        assertNoLeak(gameView(state, viewer), viewer, state);
        for (const e of events) {
          const f = filterEvent(e, viewer);
          if (f.private) assert.ok(viewer && e.private.to.includes(viewer));
        }
        checked++;
      }
    }
  }
  assert.ok(checked > 1000);
});

test('stolen card type: only thief and victim see it; others see who stole from whom', () => {
  for (const { state, events } of playGame(5)) {
    const stole = events.find((e) => e.type === 'stole');
    if (!stole) continue;
    const others = PLAYERS.filter((p) => p !== stole.thief && p !== stole.victim);
    assert.ok(RESOURCES.includes(filterEvent(stole, stole.thief).private.card));
    assert.ok(RESOURCES.includes(filterEvent(stole, stole.victim).private.card));
    for (const o of [...others, null]) {
      const f = filterEvent(stole, o);
      assert.equal(f.private, undefined);
      assert.equal(f.thief, stole.thief);
      assert.equal(f.victim, stole.victim);
    }
    return;
  }
  assert.fail('no steal happened in this game');
});

test('discards: others see the count, not the card types', () => {
  for (const { events } of playGame(5)) {
    const d = events.find((e) => e.type === 'discarded');
    if (!d) continue;
    const f = filterEvent(d, PLAYERS.find((p) => p !== d.playerId));
    assert.equal(f.count, d.count);
    assert.equal(f.private, undefined);
    return;
  }
  assert.fail('no discard happened');
});

test('views show counts, VP, pieces left, and road length for everyone', () => {
  let last;
  for (const step of playGame(11, 400)) last = step.state;
  const v = gameView(last, 'p2');
  for (const p of v.players) {
    assert.equal(typeof p.handCount, 'number');
    assert.equal(typeof p.vp, 'number');
    assert.equal(typeof p.roadLength, 'number');
    assert.equal(typeof p.piecesLeft.road, 'number');
  }
});

test('prompt: each viewer is told what to do, with legal choices', () => {
  const s = createGame({ players: PLAYERS.map((id) => ({ id, name: id })), seed: 1 });
  assert.equal(gameView(s, 'p1').prompt.kind, 'orderRoll');
  assert.equal(gameView(s, null).prompt, null);
  let state = s;
  for (const p of PLAYERS) state = applyAction(state, { type: 'rollForOrder', playerId: p }).state ?? state;
  if (state.phase === 'setup') {
    const first = state.setup.order[0];
    const pr = gameView(state, first).prompt;
    assert.equal(pr.kind, 'setupSettlement');
    assert.equal(pr.vertices.length, 54);
    assert.equal(gameView(state, state.setup.order[1]).prompt.kind, 'wait');
  }
});
