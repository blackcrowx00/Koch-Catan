// Private chat between players (server/chat.js): tap a name, send a short message; only the
// two players see it. Not part of the game state; not in saves.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createChat, CHAT_LIMITS } from '../server/chat.js';
import { startServer } from '../server/index.js';
import { wsClient } from './helpers.js';

const seats = [{ id: 'p1', name: 'Ann' }, { id: 'p2', name: 'Bob' }, { id: 'p3', name: 'Cy' }, { id: 'p4', name: 'Robo', bot: true }];

test('chat: a message goes from one player to another, trimmed, with an id and time', () => {
  const chat = createChat({ now: () => 1000 });
  const res = chat.send({ from: 'p1', to: 'p2', text: '  trade wood?  ', seats, clientActionId: 'a1' });
  assert.deepEqual(res.message, { id: 1, from: 'p1', to: 'p2', text: 'trade wood?', at: 1000 });
  assert.deepEqual(chat.historyFor('p2'), [res.message]);
  assert.deepEqual(chat.historyFor('p3'), [], 'others never see it');
});

test('chat: refuses empty, too long, to yourself, to a computer player, or to nobody', () => {
  const chat = createChat({ now: () => 1 });
  const code = (args) => chat.send({ from: 'p1', to: 'p2', text: 'hi', seats, ...args }).error?.code;
  assert.equal(code({ text: '   ' }), 'EMPTY');
  assert.equal(code({ text: 'x'.repeat(CHAT_LIMITS.maxLength + 1) }), 'TOO_LONG');
  assert.equal(code({ to: 'p1' }), 'BAD_RECIPIENT');
  assert.equal(code({ to: 'p4' }), 'BAD_RECIPIENT');
  assert.equal(code({ to: 'p9' }), 'BAD_RECIPIENT');
  assert.equal(code({ text: 42 }), 'EMPTY');
});

test('chat: a resent message (same id) is delivered once; a flood is slowed down', () => {
  let t = 0;
  const chat = createChat({ now: () => t });
  const first = chat.send({ from: 'p1', to: 'p2', text: 'hi', seats, clientActionId: 'x' });
  assert.equal(chat.send({ from: 'p1', to: 'p2', text: 'hi', seats, clientActionId: 'x' }).duplicate, true);
  assert.equal(chat.historyFor('p2').length, 1);
  assert.ok(first.message);
  for (let i = 0; i < CHAT_LIMITS.perWindow - 1; i++) assert.ok(chat.send({ from: 'p1', to: 'p2', text: `m${i}`, seats, clientActionId: `y${i}` }).message);
  assert.equal(chat.send({ from: 'p1', to: 'p2', text: 'too fast', seats, clientActionId: 'z' }).error.code, 'TOO_FAST');
  t += CHAT_LIMITS.windowMs + 1;
  assert.ok(chat.send({ from: 'p1', to: 'p2', text: 'ok now', seats, clientActionId: 'z2' }).message);
});

test('chat: history keeps the latest messages per player', () => {
  const chat = createChat({ now: () => 0, keep: 5 });
  for (let i = 0; i < 8; i++) chat.send({ from: i % 2 ? 'p1' : 'p2', to: i % 2 ? 'p2' : 'p1', text: `m${i}`, seats, clientActionId: `c${i}` });
  assert.deepEqual(chat.historyFor('p1').map((m) => m.text), ['m3', 'm4', 'm5', 'm6', 'm7']);
});

// --- through the server -----------------------------------------------------------------

let srv, wsUrl;
const clients = [];
const client = () => { const c = wsClient(wsUrl); clients.push(c); return c; };
before(async () => {
  srv = startServer({ port: 0, host: '127.0.0.1', quiet: true, saveDir: null, botDelayMs: 0 });
  wsUrl = `ws://127.0.0.1:${await srv.ready}/ws`;
});
after(async () => { for (const c of clients) c.close(); await srv.close(); });

test('chat over the server: only the recipient (and the sender) get it; it works mid-game', async () => {
  const [a, b, c] = [client(), client(), client()];
  await Promise.all([a.opened, b.opened, c.opened]);
  const ids = {};
  for (const [cl, name] of [[a, 'Ann'], [b, 'Bob'], [c, 'Cy']]) { cl.send('join', { name }); ids[name] = (await cl.next('joined')).playerId; }
  assert.ok(srv.session.startGame().ok);

  a.send('chat', { to: ids.Bob, text: 'want ore?' });
  const got = await b.next('chat');
  assert.equal(got.message.from, ids.Ann);
  assert.equal(got.message.text, 'want ore?');
  assert.equal((await a.next('chat')).message.text, 'want ore?', 'sender sees it too');
  await assert.rejects(c.next('chat', 300), /timeout/, 'Cy must not see it');

  a.send('chat', { to: ids.Ann, text: 'me' });
  assert.equal((await a.next('error')).code, 'BAD_RECIPIENT');

});

test('chat history is sent when a player joins or reconnects with their token', async () => {
  const own = startServer({ port: 0, host: '127.0.0.1', quiet: true, saveDir: null });
  const url = `ws://127.0.0.1:${await own.ready}/ws`;
  const mine = [];
  const cl = () => { const x = wsClient(url); mine.push(x); return x; };
  const a = cl(); const b = cl();
  await Promise.all([a.opened, b.opened]);
  try {
  a.send('join', { name: 'Dee' }); const ja = await a.next('joined');
  b.send('join', { name: 'Eve' }); const jb = await b.next('joined');
  a.send('chat', { to: jb.playerId, text: 'hello Eve' });
  await b.next('chat');
  b.close();
  const b2 = cl();
  await b2.opened;
  b2.send('join', { token: jb.token });
  await b2.next('joined');
  const hist = await b2.next('chatHistory');
  assert.deepEqual(hist.messages.map((m) => [m.from, m.text]), [[ja.playerId, 'hello Eve']]);
  } finally {
    for (const x of mine) x.close();
    await own.close();
  }
});

test('waiting list over the server: everyone is told, the newcomer sees counts only, and they can chat both ways', async () => {
  const own = startServer({ port: 0, host: '127.0.0.1', quiet: true, saveDir: null });
  const url = `ws://127.0.0.1:${await own.ready}/ws`;
  const mine = [];
  const cl = () => { const x = wsClient(url); mine.push(x); return x; };
  try {
    const [a, b, c] = [cl(), cl(), cl()];
    await Promise.all([a.opened, b.opened, c.opened]);
    const ids = {};
    for (const [x, name] of [[a, 'Ann'], [b, 'Bob'], [c, 'Cy']]) { x.send('join', { name }); ids[name] = (await x.next('joined')).playerId; }
    assert.ok(own.session.startGame().ok);
    const d = cl();
    await d.opened;
    d.send('join', { name: 'Dad' });
    const joined = await d.next('joined');
    assert.equal(joined.waiting, true);
    // Ann hears about it.
    for (;;) {
      const ev = await a.next('event');
      if (ev.events.some((e) => e.type === 'waitingJoined' && e.name === 'Dad')) break;
    }
    // Dad's view: waiting, the game with counts only.
    const v = await d.until((s) => s.waiting === true && s.game);
    assert.ok(v.game.players.every((p) => p.resources === undefined), 'no hands for the waiting list');
    assert.ok(v.lobby.players.find((p) => p.name === 'Dad').waiting);
    // Chat both ways.
    d.send('chat', { to: ids.Ann, text: 'can I play next?' });
    assert.equal((await a.next('chat')).message.text, 'can I play next?');
    assert.equal((await d.next('chat')).message.text, 'can I play next?', 'Dad sees his own message too');
    a.send('chat', { to: joined.playerId, text: 'yes after this one' });
    assert.equal((await d.next('chat')).message.text, 'yes after this one');
  } finally {
    for (const x of mine) x.close();
    await own.close();
  }
});
