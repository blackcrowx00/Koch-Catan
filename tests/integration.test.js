// Phase 3 "done when": scripted WebSocket clients play a full game using only their
// own views, including a socket dropped mid-turn, and a server killed and restarted
// mid-game that resumes from its save.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
import { startServer } from '../server/index.js';
import { makeRand } from './sim/bot.js';
import { RESOURCES } from '../shared/cards.js';

/** A player that only knows its own view, like a phone. */
class ViewBot {
  constructor(name, seed) {
    this.name = name;
    this.rand = makeRand(seed);
    this.token = null;
    this.state = null;
    this.actedOn = -1;
    this.n = 0;
    this.errors = [];
    this.sawReconnectSnapshot = false;
  }

  connect(url) {
    this.ws = new WebSocket(url);
    this.ws.on('message', (raw) => this.onMessage(JSON.parse(raw)));
    return new Promise((resolve, reject) => {
      this.ws.once('open', () => {
        this.send(this.token ? { type: 'join', token: this.token } : { type: 'join', name: this.name });
        resolve();
      });
      this.ws.once('error', reject);
    });
  }

  send(msg) {
    if (this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ ...msg, clientActionId: `${this.name}-${++this.n}`, expectedVersion: this.state ? this.state.version : 0 }));
  }

  onMessage(msg) {
    if (msg.type === 'joined') { this.token = msg.token; this.id = msg.playerId; }
    if (msg.type === 'error' && !['STALE_VERSION', 'DUPLICATE'].includes(msg.code)) this.errors.push(msg.code);
    if (msg.type !== 'state') return;
    if (this.expectSnapshot && msg.state.game) { this.sawReconnectSnapshot = true; this.expectSnapshot = false; }
    this.state = msg.state;
    this.act();
  }

  act() {
    const st = this.state;
    if (!st || st.mode !== 'game' || !st.you || this.paused) return;
    if (this.actedOn === st.version) return; // one intent per version
    const g = st.game;
    const pr = g.prompt;
    const me = g.players.find((p) => p.id === st.you.id);
    const pick = (xs) => xs[this.rand.int(xs.length)];
    let msg = null;
    switch (pr.kind) {
      case 'orderRoll': msg = { type: 'rollForOrder' }; break;
      case 'setupSettlement': msg = { type: 'placeSetup', vertex: pick(pr.vertices) }; break;
      case 'setupRoad': msg = { type: 'placeSetup', edge: pick(pr.edges) }; break;
      case 'roll': msg = { type: 'rollDice' }; break;
      case 'potRoll': msg = { type: 'potRoll' }; break;
      case 'discard': {
        const pool = [];
        for (const r of RESOURCES) for (let i = 0; i < me.resources[r]; i++) pool.push(r);
        const cards = {};
        for (let i = 0; i < pr.count; i++) { const c = pool.splice(this.rand.int(pool.length), 1)[0]; cards[c] = (cards[c] || 0) + 1; }
        msg = { type: 'discard', cards };
        break;
      }
      case 'robber': {
        const h = pick(pr.hexes);
        msg = { type: 'moveRobber', hex: h.hex, victimId: h.victims.length ? pick(h.victims) : null };
        break;
      }
      case 'main': {
        const best = pr.builds.filter((b) => b.piece === 'city').concat(pr.builds.filter((b) => b.piece === 'settlement'));
        const roads = pr.builds.filter((b) => b.piece === 'road');
        if (best.length) msg = { type: 'build', ...best[0] };
        else if (roads.length && this.rand.chance(0.5)) msg = { type: 'build', ...pick(roads) };
        else {
          const give = RESOURCES.find((r) => me.resources[r] >= pr.ratios[r] + 1);
          const need = RESOURCES.filter((r) => me.resources[r] === 0);
          if (give && need.length && !this.tradedThisTurn) { msg = { type: 'bankTrade', give, get: pick(need) }; this.tradedThisTurn = true; }
          else { msg = { type: 'endTurn' }; this.tradedThisTurn = false; }
        }
        break;
      }
      default: return;
    }
    this.actedOn = st.version;
    this.send(msg);
  }

  drop() { this.ws.terminate(); }
}

function adminClient(url, pin) {
  const ws = new WebSocket(url);
  let state = null;
  const waiters = [];
  ws.on('message', (raw) => {
    const msg = JSON.parse(raw);
    if (msg.type === 'state') state = msg.state;
    for (const w of waiters.splice(0)) w(msg);
  });
  return {
    ready: new Promise((r) => ws.once('open', () => { ws.send(JSON.stringify({ type: 'adminAuth', pin })); r(); })),
    send: (m) => ws.send(JSON.stringify(m)),
    next: () => new Promise((r) => waiters.push(r)),
    get state() { return state; },
    close: () => ws.close(),
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(pred, ms = 30000, what = 'condition') {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (pred()) return;
    await sleep(5);
  }
  throw new Error(`timed out waiting for ${what}`);
}

test('scripted clients play a full game over WebSockets, with a drop, a reconnect, and a server restart', { timeout: 120000 }, async () => {
  const saveDir = fs.mkdtempSync(path.join(os.tmpdir(), 'catan-int-'));
  let srv = startServer({ port: 0, host: '127.0.0.1', quiet: true, saveDir, adminPin: '4321', seed: 2024 });
  let port = await srv.ready;
  let url = `ws://127.0.0.1:${port}/ws`;

  const bots = ['Mom', 'Sis', 'Me'].map((n, i) => new ViewBot(n, 100 + i));
  for (const b of bots) await b.connect(url);
  await waitFor(() => bots.every((b) => b.token), 5000, 'joins');

  const admin = adminClient(url, '4321');
  await admin.ready;
  await waitFor(() => admin.state && admin.state.lobby.players.length === 3, 5000, 'admin lobby view');
  admin.send({ type: 'setRules', vpTarget: 8 });
  admin.send({ type: 'startGame' });

  // Admin never sees a hand.
  await waitFor(() => admin.state && admin.state.game, 5000, 'game start');
  assert.ok(admin.state.game.players.every((p) => p.resources === undefined));

  // 1) Drop a socket mid-turn and reconnect with the token.
  await waitFor(() => bots[1].state?.game?.turn?.number >= 3 && bots[1].state.game.prompt.kind === 'main', 60000, 'Sis in a main step');
  const sis = bots[1];
  sis.paused = true;
  sis.drop();
  await waitFor(() => admin.state.game.players.find((p) => p.id === sis.id).connected === false, 5000, 'Sis shown as disconnected');
  sis.expectSnapshot = true;
  await sis.connect(url);
  await waitFor(() => sis.sawReconnectSnapshot, 5000, 'full snapshot after reconnect');
  sis.paused = false;
  sis.actedOn = -1;
  sis.act();

  // 2) Kill the server mid-game; start a new one on the same save folder.
  await waitFor(() => bots[0].state?.game?.turn?.number >= 12, 60000, 'turn 12');
  for (const b of bots) b.paused = true;
  const versionBefore = srv.session.state.game.version;
  admin.close();
  await srv.close();
  srv = startServer({ port: 0, host: '127.0.0.1', quiet: true, saveDir, adminPin: '4321' });
  port = await srv.ready;
  url = `ws://127.0.0.1:${port}/ws`;
  assert.equal(srv.session.state.game.version, versionBefore, 'resumed from the save');
  for (const b of bots) { b.paused = false; b.actedOn = -1; await b.connect(url); }

  // 3) Play to the end.
  await waitFor(() => bots.every((b) => b.state?.game?.phase === 'ended'), 90000, 'game over');
  const g = bots[0].state.game;
  assert.ok(g.winner);
  assert.ok(g.players.find((p) => p.id === g.winner).vp >= 8);
  for (const b of bots) assert.deepEqual(b.errors, [], `${b.name} got errors`);

  for (const b of bots) b.ws.close();
  await srv.close();
});

test('admin PIN is required for admin messages', async () => {
  const srv = startServer({ port: 0, host: '127.0.0.1', quiet: true, saveDir: fs.mkdtempSync(path.join(os.tmpdir(), 'catan-pin-')), adminPin: '1111', publicUrl: 'https://example-tunnel.test' });
  const port = await srv.ready;
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  const msgs = [];
  ws.on('message', (raw) => msgs.push(JSON.parse(raw)));
  await new Promise((r) => ws.once('open', r));
  ws.send(JSON.stringify({ type: 'adminAuth', pin: '0000' }));
  ws.send(JSON.stringify({ type: 'skipTurn' }));
  ws.send(JSON.stringify({ type: 'adminAuth', pin: '1111' }));
  await waitFor(() => msgs.some((m) => m.type === 'adminOk'), 3000, 'adminOk');
  const errors = msgs.filter((m) => m.type === 'error').map((m) => m.code);
  assert.deepEqual(errors, ['BAD_PIN', 'NOT_ADMIN']);
  const adminState = msgs.filter((m) => m.type === 'state').at(-1).state;
  assert.ok(adminState.admin.urls.length >= 1);
  // The tunnel address, when set, is the first join URL and the one the admin page shows.
  assert.equal(adminState.admin.publicUrl, 'https://example-tunnel.test/');
  assert.equal(adminState.admin.urls[0], 'https://example-tunnel.test/');
  ws.close();
  await srv.close();
});
