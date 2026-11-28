import { test, after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';
import { startServer } from '../server.js';

const here = path.dirname(fileURLToPath(import.meta.url));
let srv, base, wsBase;

before(async () => {
  const logDir = fs.mkdtempSync(path.join(os.tmpdir(), 'phase0-'));
  srv = startServer({ port: 0, host: '127.0.0.1', pingMs: 200, logDir, quiet: true });
  const port = await srv.ready;
  base = `http://127.0.0.1:${port}`;
  wsBase = `ws://127.0.0.1:${port}/ws`;
});
after(() => srv.close());

// Collects messages; next(type) resolves with the next message of that type.
function client(deviceId, name, opts = {}) {
  const ws = new WebSocket(wsBase, opts);
  const queue = [];
  const waiters = [];
  ws.on('message', (raw) => {
    const msg = JSON.parse(raw);
    const i = waiters.findIndex((w) => w.type === msg.type);
    if (i >= 0) waiters.splice(i, 1)[0].resolve(msg); else queue.push(msg);
  });
  const opened = new Promise((r) => ws.on('open', () => { ws.send(JSON.stringify({ type: 'hello', deviceId, name })); r(); }));
  return {
    ws, opened,
    send: (m) => ws.send(JSON.stringify(m)),
    next(type, ms = 2000) {
      const i = queue.findIndex((m) => m.type === type);
      if (i >= 0) return Promise.resolve(queue.splice(i, 1)[0]);
      return new Promise((resolve, reject) => {
        const t = setTimeout(() => reject(new Error(`timeout waiting for ${type}`)), ms);
        waiters.push({ type, resolve: (m) => { clearTimeout(t); resolve(m); } });
      });
    },
  };
}

test('/health returns ok', async () => {
  const r = await fetch(`${base}/health`);
  assert.equal(r.status, 200);
  assert.equal((await r.json()).ok, true);
});

test('serves the phone page and the status page', async () => {
  for (const p of ['/', '/status']) {
    const r = await fetch(base + p);
    assert.equal(r.status, 200);
    assert.match(await r.text(), /<!doctype html>/i);
  }
  assert.equal((await fetch(`${base}/nope`)).status, 404);
});

test('ping gets a pong; ticks and chat reach every phone', async () => {
  const a = client('dev-a', 'Alice');
  const b = client('dev-b', 'Bob');
  await Promise.all([a.opened, b.opened]);
  await a.next('welcome'); await b.next('welcome');

  a.send({ type: 'ping', t: 123 });
  assert.equal((await a.next('pong')).t, 123);

  a.send({ type: 'tick', n: 1 });
  assert.equal((await b.next('tick')).from, 'Alice');

  b.send({ type: 'chat', text: 'hi' });
  const got = await a.next('chat');
  assert.deepEqual([got.from, got.text], ['Bob', 'hi']);

  a.ws.close(); b.ws.close();
});

test('a new socket for the same device replaces the old one', async () => {
  const first = client('dev-c', 'Carol');
  await first.opened; await first.next('welcome');
  const closed = new Promise((r) => first.ws.on('close', (code) => r(code)));
  const second = client('dev-c', 'Carol');
  await second.opened;
  assert.equal((await second.next('welcome')).connects, 2);
  assert.equal(await closed, 4000);

  const stats = await (await fetch(`${base}/stats`)).json();
  const carol = stats.devices.filter((d) => d.name === 'Carol');
  assert.equal(carol.length, 1);
  assert.equal(carol[0].connected, true);
  second.ws.close();
});

test('server heartbeat terminates a socket that stops answering pings', async () => {
  const c = client('dev-d', 'Dead', { autoPong: false }); // never answers pings
  await c.opened; await c.next('welcome');
  const code = await new Promise((r) => c.ws.on('close', r));
  assert.ok(code, 'socket closed by server');
});

test('offline guard: public/ has no http:// or https:// URLs', () => {
  const dir = path.join(here, '..', 'public');
  for (const f of fs.readdirSync(dir)) {
    const text = fs.readFileSync(path.join(dir, f), 'utf8');
    assert.doesNotMatch(text, /https?:\/\//, `${f} contains a remote URL`);
  }
});
