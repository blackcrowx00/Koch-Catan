// Computer players (server/bots.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
import { createSession } from '../server/session.js';
import { botStep, decide, viewIsFair, BOT_NAMES } from '../server/bots.js';
import { gameView } from '../shared/views.js';
import { startServer } from '../server/index.js';
import { baseConfig } from '../shared/config.js';

function botGame({ humans = 0, bots = 3, seed = 1, modules = [], board = 'base', vpTarget = 8 } = {}) {
  const s = createSession({ randomSeed: () => seed });
  for (let i = 0; i < humans; i++) s.join({ name: `Human${i + 1}` });
  for (let i = 0; i < bots; i++) assert.ok(s.addBot(BOT_NAMES).ok);
  s.setRules({ modules, board, vpTarget });
  assert.ok(s.startGame().ok);
  return s;
}

/** Run computer players until the game ends (or a step limit). Fake clock for offer waits. */
function playOut(s, maxSteps = 20000) {
  const memos = {};
  let now = 0;
  for (let i = 0; i < maxSteps && s.state.game.phase !== 'ended'; i++) {
    now += 1000;
    const res = botStep(s, memos, { offerWaitMs: 3000, now });
    if (!res.acted && !res.waiting) return { stuck: true, memos };
  }
  return { stuck: s.state.game.phase !== 'ended', memos };
}

test('computer players: added in the lobby with their own names and colors', () => {
  const s = createSession();
  s.join({ name: 'Mom' });
  const a = s.addBot(BOT_NAMES);
  const b = s.addBot(BOT_NAMES);
  const seats = s.state.seats;
  assert.ok(a.ok && b.ok);
  assert.deepEqual(seats.map((p) => Boolean(p.bot)), [false, true, true]);
  assert.equal(new Set(seats.map((p) => p.name)).size, 3);
  assert.equal(new Set(seats.map((p) => p.color)).size, 3);
  assert.equal(seats[1].token, null);
});

test('computer players: count toward the player limit, lobby only, can be removed', () => {
  const s = createSession();
  for (let i = 0; i < baseConfig.maxPlayers; i++) s.addBot(BOT_NAMES);
  assert.equal(s.addBot(BOT_NAMES).error.code, 'LOBBY_FULL');
  assert.ok(s.kickPlayer(s.state.seats[0].id).ok);
  assert.equal(s.state.seats.length, baseConfig.maxPlayers - 1);
  s.startGame();
  assert.equal(s.addBot(BOT_NAMES).error.code, 'GAME_STARTED');
});

test('computer players: nobody can reclaim a computer player seat', () => {
  const s = botGame({ humans: 1, bots: 2 });
  const bot = s.state.seats.find((p) => p.bot);
  assert.equal(s.requestReclaim(bot.id).error.code, 'BOT_SEAT');
});

test('computer players decide from their own view only (no hidden cards)', () => {
  const s = botGame({ bots: 3, seed: 4 });
  playOut(s, 200);
  for (const seat of s.state.seats) {
    const view = gameView(s.state.game, seat.id);
    assert.ok(viewIsFair(view, seat.id));
    // decide() works on that view alone
    decide(view, seat.id, { offerWaitMs: 1000 }, 0);
  }
});

for (const [label, opts] of [
  ['3 computer players, base rules', { bots: 3 }],
  ['4 computer players, base rules', { bots: 4 }],
  ['3 computer players, family rules, random board', { bots: 3, modules: ['pot', 'walls'], board: 'random' }],
  ['4 computer players, family rules, random board', { bots: 4, modules: ['pot', 'walls'], board: 'random' }],
  ['3 computer players, family rules, Islands (boats)', { bots: 3, modules: ['pot', 'walls'], board: 'islands' }],
]) {
  test(`computer players finish whole games: ${label}`, () => {
    for (let seed = 1; seed <= 12; seed++) {
      const s = botGame({ ...opts, seed });
      const { stuck, memos } = playOut(s);
      assert.ok(!stuck, `seed ${seed} got stuck at turn ${s.state.game.turn && s.state.game.turn.number}`);
      assert.ok(s.state.game.winner, `seed ${seed}: no winner`);
      const errors = Object.values(memos).reduce((n, m) => n + m.errors, 0);
      const last = Object.values(memos).map((m) => m.lastError).filter(Boolean);
      assert.equal(errors, 0, `seed ${seed}: computer players made illegal moves: ${last.join(', ')}`);
    }
  });
}

test('computer players answer a person\'s trade offer, and take only useful trades', () => {
  const s = botGame({ humans: 1, bots: 2, seed: 2 });
  const human = s.state.seats[0].id;
  const g = s.state.game;
  // Skip to the human's main step with some cards.
  g.phase = 'main';
  g.turnOrder = s.state.seats.map((p) => p.id);
  g.turn = { number: 5, activePlayerId: human, dice: [3, 4], step: 'main', pendingDiscards: {}, offers: [], offerSeq: 1 };
  g.players[0].resources = { wood: 5, brick: 0, sheep: 0, wheat: 0, ore: 0 };
  g.players[1].resources = { wood: 0, brick: 2, sheep: 1, wheat: 1, ore: 0 }; // needs wood for a settlement
  g.players[2].resources = { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
  const res = s.intent(human, { type: 'proposeTrade', give: { wood: 1 }, get: { sheep: 1 }, clientActionId: 'h1', expectedVersion: s.version() });
  assert.ok(res.ok);
  const memos = {};
  for (let i = 0; i < 3; i++) botStep(s, memos, { now: i });
  // Bot 2 has no sheep: declines. Bot 1 would give its only sheep (needed): declines too.
  assert.equal(s.state.game.turn.offers.length, 0, 'offer closed after both declined');
  const s2 = botGame({ humans: 1, bots: 2, seed: 2 });
  const g2 = s2.state.game;
  Object.assign(g2, { phase: 'main', turnOrder: s2.state.seats.map((p) => p.id) });
  g2.turn = { number: 5, activePlayerId: human, dice: [3, 4], step: 'main', pendingDiscards: {}, offers: [], offerSeq: 1 };
  g2.players[0].resources = { wood: 5, brick: 0, sheep: 0, wheat: 0, ore: 0 };
  g2.players[1].resources = { wood: 0, brick: 1, sheep: 1, wheat: 1, ore: 3 }; // spare ore, needs wood
  g2.players[2].resources = { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
  s2.intent(human, { type: 'proposeTrade', give: { wood: 1 }, get: { ore: 1 }, clientActionId: 'h1', expectedVersion: s2.version() });
  botStep(s2, {}, { now: 0 });
  assert.equal(s2.state.game.players[1].resources.wood, 1, 'the bot that needed wood accepted');
});

test('over WebSockets: one person and two computer players finish a game', { timeout: 60000 }, async () => {
  const saveDir = fs.mkdtempSync(path.join(os.tmpdir(), 'catan-bots-'));
  const srv = startServer({ port: 0, host: '127.0.0.1', quiet: true, saveDir, adminPin: '9999', seed: 77, botDelayMs: 0, botOfferWaitMs: 50 });
  const port = await srv.ready;
  const url = `ws://127.0.0.1:${port}/ws`;
  const open = (onMsg) => new Promise((resolve) => {
    const ws = new WebSocket(url);
    ws.on('message', (raw) => onMsg(ws, JSON.parse(raw)));
    ws.once('open', () => resolve(ws));
  });
  let n = 0;
  const send = (ws, m, version) => ws.send(JSON.stringify({ ...m, clientActionId: `h${++n}`, expectedVersion: version }));

  // The person: does the minimum on each of their prompts.
  let last = null;
  let acted = -1;
  const human = await open((ws, msg) => {
    if (msg.type !== 'state') return;
    last = msg.state;
    const g = last.game;
    if (!g || !last.you || acted === last.version) return;
    const pr = g.prompt;
    const me = g.players.find((p) => p.id === last.you.id);
    let m = null;
    if (pr.kind === 'orderRoll') m = { type: 'rollForOrder' };
    else if (pr.kind === 'setupSettlement') m = { type: 'placeSetup', vertex: pr.vertices[0] };
    else if (pr.kind === 'setupRoad') m = { type: 'placeSetup', edge: pr.edges[0] };
    else if (pr.kind === 'roll') m = { type: 'rollDice' };
    else if (pr.kind === 'potRoll') m = { type: 'potRoll' };
    else if (pr.kind === 'robber') m = { type: 'moveRobber', hex: pr.hexes[0].hex, victimId: pr.hexes[0].victims[0] ?? null };
    else if (pr.kind === 'discard') {
      const cards = {}; let left = pr.count;
      for (const r of Object.keys(me.resources)) { const k = Math.min(left, me.resources[r]); if (k) { cards[r] = k; left -= k; } }
      m = { type: 'discard', cards };
    } else if (pr.kind === 'main') {
      const b = pr.builds.find((x) => x.piece === 'city') || pr.builds.find((x) => x.piece === 'settlement');
      m = b ? { type: 'build', ...b } : { type: 'endTurn' };
    } else if (pr.kind === 'wait' && g.turn && g.turn.step === 'main') {
      const o = g.turn.offers.find((x) => x.from === g.turn.activePlayerId && (!x.to || x.to === last.you.id) && !x.declinedBy.includes(last.you.id));
      if (o) m = { type: 'respondTrade', offerId: o.id, response: 'decline' };
    }
    if (m) { acted = last.version; send(ws, m, last.version); }
  });
  send(human, { type: 'join', name: 'Mom' }, 0);

  const admin = await open(() => {});
  admin.send(JSON.stringify({ type: 'adminAuth', pin: '9999' }));
  await new Promise((r) => setTimeout(r, 50));
  admin.send(JSON.stringify({ type: 'addBot' }));
  admin.send(JSON.stringify({ type: 'addBot' }));
  admin.send(JSON.stringify({ type: 'setRules', vpTarget: 6 }));
  await new Promise((r) => setTimeout(r, 50));
  admin.send(JSON.stringify({ type: 'startGame' }));

  const end = Date.now() + 50000;
  while (Date.now() < end && !(last && last.game && last.game.phase === 'ended')) await new Promise((r) => setTimeout(r, 20));
  assert.equal(last.game.phase, 'ended');
  assert.equal(last.game.players.filter((p) => p.bot).length, 2);
  human.close(); admin.close();
  await srv.close();
});

test('computer players sail: on the Islands map they build boats and settle the small islands', () => {
  let boatGames = 0;
  let islandGames = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const s = botGame({ bots: 3, seed, modules: ['pot', 'walls'], board: 'islands' });
    playOut(s);
    const g = s.state.game;
    if (Object.keys(g.board.boats || {}).length) boatGames++;
    if (Object.keys(g.board.buildings).some((v) => Number(v.split(',')[0]) >= 2)) islandGames++; // east islands have q >= 2
  }
  assert.ok(boatGames >= 7, `boats in only ${boatGames}/10 games`);
  assert.ok(islandGames >= 7, `island settlements in only ${islandGames}/10 games`);
});
