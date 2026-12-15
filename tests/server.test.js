import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from '../server/index.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { wsClient } from './helpers.js';

let srv, base, wsUrl;
const clients = [];
const client = () => { const c = wsClient(wsUrl); clients.push(c); return c; };

before(async () => {
  srv = startServer({ port: 0, host: '127.0.0.1', quiet: true, saveDir: fs.mkdtempSync(path.join(os.tmpdir(), 'catan-srv-')) });
  const port = await srv.ready;
  base = `http://127.0.0.1:${port}`;
  wsUrl = `ws://127.0.0.1:${port}/ws`;
});
after(async () => { for (const c of clients) c.close(); await srv.close(); });

test('/health returns ok', async () => {
  const r = await fetch(`${base}/health`);
  assert.equal(r.status, 200);
  const body = await r.json();
  assert.equal(body.ok, true);
  const { VERSION } = await import('../shared/version.js');
  assert.equal(body.version, VERSION);
});

test('serves client/ at / and shared/ at /shared/', async () => {
  const page = await fetch(`${base}/`);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /text\/html/);

  const app = await fetch(`${base}/app.js`);
  assert.match(app.headers.get('content-type'), /javascript/);
  // Browsers must never reuse an old copy of the game code after an update.
  assert.equal(app.headers.get('cache-control'), 'no-store');

  const shared = await fetch(`${base}/shared/config.js`);
  assert.equal(shared.status, 200);
  assert.match(shared.headers.get('content-type'), /javascript/);
  assert.match(await shared.text(), /maxPlayers/);
});

test('missing files and path traversal get 404', async () => {
  assert.equal((await fetch(`${base}/nope.js`)).status, 404);
  for (const p of ['/shared/..%2Fpackage.json', '/..%2Fpackage.json', '/shared/%2e%2e/server/index.js']) {
    assert.equal((await fetch(base + p)).status, 404, p);
  }
});

test('two players see each other join the lobby', async () => {
  const a = client();
  const b = client();
  await Promise.all([a.opened, b.opened]);

  a.send('join', { name: 'Ann' });
  const joinedA = await a.next('joined');
  assert.equal(typeof joinedA.token, 'string');

  b.send('join', { name: 'Bob' });
  const joinedB = await b.next('joined');

  const seenByA = await a.until((s) => s.lobby.players.length === 2);
  assert.deepEqual(seenByA.lobby.players.map((p) => p.name), ['Ann', 'Bob']);
  assert.equal(seenByA.you.id, joinedA.playerId);

  const seenByB = await b.until((s) => s.lobby.players.length === 2 && s.you);
  assert.equal(seenByB.you.id, joinedB.playerId);
  assert.ok(!JSON.stringify(seenByB).includes(joinedA.token), 'no tokens in views');

  // Ann drops: Bob sees her as away. Ann reconnects with her token and gets her seat back.
  a.close();
  await b.until((s) => s.lobby.players.find((p) => p.name === 'Ann')?.connected === false);
  const a2 = client();
  await a2.opened;
  a2.send('join', { token: joinedA.token });
  assert.equal((await a2.next('joined')).playerId, joinedA.playerId);
  await b.until((s) => s.lobby.players.find((p) => p.name === 'Ann')?.connected === true);

  for (const c of [a2, b]) { c.send('leave'); await c.next('left'); }
});

test('a second socket with the same token replaces the first', async () => {
  const first = client();
  await first.opened;
  first.send('join', { name: 'Cy' });
  const { token } = await first.next('joined');
  const closed = new Promise((r) => first.ws.on('close', (code) => r(code)));

  const second = client();
  await second.opened;
  second.send('join', { token });
  await second.next('joined');
  assert.equal(await closed, 4000);
  second.send('leave');
  await second.next('left');
});

test('bad messages get error codes, not crashes', async () => {
  const c = client();
  await c.opened;
  c.ws.send('not json');
  assert.equal((await c.next('error')).code, 'BAD_JSON');
  c.send('fly');
  assert.equal((await c.next('error')).code, 'NOT_JOINED');
  c.send('join', { name: '' });
  assert.equal((await c.next('error')).code, 'NAME_REQUIRED');
  c.send('startGame');
  assert.equal((await c.next('error')).code, 'NOT_ADMIN');
  c.send('join', { name: 'Flyer' });
  await c.next('joined');
  c.send('fly');
  assert.equal((await c.next('error')).code, 'UNKNOWN_TYPE');
  c.send('leave');
  await c.next('left');
  c.send('ping', { t: 7 });
  assert.equal((await c.next('pong')).t, 7);
});

test('catan.local: with a name set, the server answers for it and lists http://catan.local:PORT/ first', async () => {
  const other = startServer({ port: 0, host: '127.0.0.1', quiet: true, saveDir: null, mdnsName: 'catan', mdnsPort: 0 });
  const port = await other.ready;
  try {
    const health = await (await fetch(`http://127.0.0.1:${port}/health`)).json();
    assert.equal(health.localName, `http://catan.local:${port}/`);
  } finally { await other.close(); }
  // Off by default (tests, and MDNS_NAME=off on the command line).
  const body = await (await fetch(`${base}/health`)).json();
  assert.equal(body.localName, null);
});
