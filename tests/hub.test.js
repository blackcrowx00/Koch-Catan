// Main lobby: everyone joins, chats as a group, and votes; the host opens a game for all phones.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createSession } from '../server/session.js';
import { createStore } from '../server/store.js';
import { createChat, EVERYONE } from '../server/chat.js';
import { startServer } from '../server/index.js';
import { GAMES } from '../shared/games.js';
import { wsClient } from './helpers.js';

const withPlayers = (s = createSession()) => {
  const ids = ['Ann', 'Bob', 'Cy'].map((name) => s.join({ name }).playerId);
  return { s, ids };
};

// A game that is listed but not ready yet, for the "Coming soon" checks.
const SOON = { id: 'soon', name: 'Soon', icon: '?', description: '', ready: false };
before(() => { GAMES.push(SOON); });
after(() => { GAMES.splice(GAMES.indexOf(SOON), 1); });

test('hub: Catan and Leadville-opoly are ready to play', () => {
  assert.deepEqual(GAMES.filter((g) => g !== SOON).map((g) => [g.id, g.ready]), [['catan', true], ['leadville', true]]);
});

test('hub: a vote can be cast, changed, and taken back; unknown games and strangers are refused', () => {
  const { s, ids } = withPlayers();
  assert.ok(s.voteGame(ids[0], 'catan').ok);
  assert.ok(s.voteGame(ids[0], 'soon').ok);
  assert.deepEqual(s.state.votes, { [ids[0]]: 'soon' });
  assert.ok(s.voteGame(ids[0], null).ok);
  assert.deepEqual(s.state.votes, {});
  assert.equal(s.voteGame(ids[0], 'constructor').error.code, 'BAD_GAME');
  assert.equal(s.voteGame('p99', 'catan').error.code, 'NOT_JOINED');
});

test('hub: leaving or being removed drops the vote', () => {
  const { s, ids } = withPlayers();
  s.voteGame(ids[0], 'catan');
  s.voteGame(ids[1], 'catan');
  s.leave(ids[0]);
  s.kickPlayer(ids[1]);
  assert.deepEqual(s.state.votes, {});
});

test('hub: the host opens a ready game, votes reset, and can go back to the main lobby', () => {
  const { s, ids } = withPlayers();
  s.voteGame(ids[0], 'catan');
  assert.equal(s.pickGame('soon').error.code, 'NOT_READY');
  assert.equal(s.pickGame('nope').error.code, 'BAD_GAME');
  assert.equal(s.state.picked, null);
  assert.ok(s.pickGame('catan').ok);
  assert.equal(s.state.picked, 'catan');
  assert.deepEqual(s.state.votes, {});
  assert.equal(s.voteGame(ids[0], 'catan').error.code, 'GAME_PICKED');
  assert.ok(s.pickGame(null).ok);
  assert.equal(s.state.picked, null);
  assert.equal(s.state.seats.length, 3, 'everyone keeps their seat');
});

test('hub: no switching during a game; ending it returns to the Catan start page', () => {
  const { s } = withPlayers();
  s.pickGame('catan');
  assert.ok(s.startGame().ok);
  assert.equal(s.pickGame(null).error.code, 'GAME_STARTED');
  s.resetGame();
  assert.equal(s.state.picked, 'catan');
});

test('hub: a game saved before the main lobby existed resumes, then ends at the Catan start page', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-'));
  try {
    const store = createStore(dir);
    const { s } = withPlayers(createSession({ store }));
    s.startGame();
    const { reclaims, picked, votes, ...old } = s.state;
    store.save({ session: old });
    const again = createSession({ store });
    assert.ok(again.state.game);
    assert.equal(again.state.picked, 'catan');
    again.resetGame();
    assert.equal(again.state.picked, 'catan');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('hub: a busy group chat does not push private messages out of the history', () => {
  const chat = createChat({ now: () => 0, keep: 3 });
  const seats = Array.from({ length: 4 }, (_, i) => ({ id: `p${i}`, name: `N${i}` }));
  chat.send({ from: 'p0', to: 'p1', text: 'secret', seats });
  for (let i = 0; i < 5; i++) chat.send({ from: 'p2', to: EVERYONE, text: `g${i}`, seats });
  assert.deepEqual(chat.historyFor('p1').map((m) => m.text), ['secret', 'g2', 'g3', 'g4']);
  assert.deepEqual(chat.historyFor('p3').map((m) => m.text), ['g2', 'g3', 'g4'], 'private stays private');
});

test('hub over the server: group chat, votes, and the host moving every phone', async () => {
  const srv = startServer({ port: 0, host: '127.0.0.1', quiet: true, saveDir: null, adminPin: '1234' });
  const url = `ws://127.0.0.1:${await srv.ready}/ws`;
  const all = [];
  const cl = async () => { const c = wsClient(url); all.push(c); await c.opened; return c; };
  try {
    const [a, b, stranger, host] = [await cl(), await cl(), await cl(), await cl()];
    a.send('join', { name: 'Ann' }); const ann = (await a.next('joined')).playerId;
    b.send('join', { name: 'Bob' }); await b.next('joined');
    host.send('adminAuth', { pin: '1234' }); await host.next('adminOk');

    a.send('chat', { to: 'all', text: 'Catan tonight?' });
    const got = (await b.next('chat')).message;
    assert.deepEqual([got.from, got.name, got.text], [ann, 'Ann', 'Catan tonight?']);
    assert.equal((await a.next('chat')).message.id, got.id, 'the sender sees it too');
    await assert.rejects(stranger.next('chat', 200), /timeout/, 'not before joining');
    stranger.send('chat', { to: 'all', text: 'hi' });
    assert.equal((await stranger.next('error')).code, 'NOT_JOINED');
    // Someone who joins later can read back.
    stranger.send('join', { name: 'Cy' });
    assert.deepEqual((await stranger.next('chatHistory')).messages.map((m) => m.text), ['Catan tonight?']);

    a.send('voteGame', { game: 'catan' });
    await b.until((s) => s.hub.votes[ann] === 'catan');
    a.send('pickGame', { game: 'catan' });
    assert.equal((await a.next('error')).code, 'NOT_ADMIN');
    host.send('pickGame', { game: 'soon' });
    assert.equal((await host.next('error')).code, 'NOT_READY');
    host.send('pickGame', { game: 'catan' });
    await Promise.all([a, b, stranger].map((c) => c.until((s) => s.hub.picked === 'catan' && s.mode === 'lobby')));
    host.send('pickGame', { game: null });
    await b.until((s) => s.hub.picked === null);
  } finally {
    for (const c of all) c.close();
    await srv.close();
  }
});
