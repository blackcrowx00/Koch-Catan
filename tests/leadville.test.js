// Leadville-opoly on the real server: lobby, moves, hidden information, saves, computer players.
// Its own rules are tested in property-game/tests/.
import { botStep } from '../server/bots.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createSession } from '../server/session.js';
import { createStore } from '../server/store.js';
import { startServer } from '../server/index.js';
import { rulesFor } from '../server/games.js';
import { wsClient } from './helpers.js';

const opened = (names = ['Ann', 'Bob'], s = createSession({ randomSeed: () => 7 })) => {
  const ids = names.map((name) => s.join({ name }).playerId);
  assert.ok(s.pickGame('leadville').ok);
  return { s, ids };
};
let n = 0;
const move = (s, id, type, fields = {}) => s.intent(id, { type, ...fields, clientActionId: `m${++n}`, expectedVersion: s.version() });
const started = (...args) => {
  const { s, ids } = opened(...args);
  assert.ok(s.startGame().ok);
  move(s, ids[0], 'pickPiece', { piece: 'Ski' });
  assert.ok(move(s, ids[1], 'pickPiece', { piece: 'Book' }).ok);
  // Everyone rolls to see who goes first. With this seed it is Ann.
  while (s.state.game.phase === 'first') assert.ok(move(s, s.state.game.players[s.state.game.turn].id, 'rollFirst').ok);
  assert.equal(s.state.game.turn, 0);
  return { s, ids };
};
const withDir = async (fn) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lv-'));
  try { await fn(dir); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
};

test('leadville: 2 people are enough, and Catan still needs 3', () => {
  const { s } = opened();
  assert.deepEqual([s.rules.minPlayers, s.rules.maxPlayers], [2, 4]);
  s.pickGame('catan');
  assert.equal(s.startGame().error.code, 'PLAYER_COUNT');
  s.pickGame('leadville');
  assert.ok(s.startGame().ok);
  assert.equal(s.state.game.phase, 'pick');
});

test('leadville: moves are checked by its own rules; Catan moves, stale and repeated ones are refused', () => {
  const { s, ids } = started();
  assert.equal(move(s, ids[1], 'roll').error.code, 'turn');
  assert.equal(move(s, ids[0], 'rollDice').error.code, 'UNKNOWN_TYPE');
  const msg = { type: 'roll', clientActionId: 'once', expectedVersion: s.version() };
  assert.ok(s.intent(ids[0], msg).ok);
  assert.equal(s.intent(ids[0], msg).error.code, 'DUPLICATE');
  assert.equal(s.intent(ids[0], { ...msg, clientActionId: 'twice' }).error.code, 'STALE_VERSION');
});

test('leadville: ending the game goes back to its own start page with everyone seated', () => {
  const { s } = started();
  s.join({ name: 'Cy' });
  s.resetGame();
  assert.equal(s.state.picked, 'leadville');
  assert.ok(s.startGame().ok);
  assert.equal(s.state.game.players.length, 3);
});

test('leadville: the dice seed and the card order never leave the server', () => {
  const { s, ids } = started();
  for (const id of [...ids, null]) {
    const text = JSON.stringify(s.rules.gameView(s.state.game, id));
    assert.doesNotMatch(text, /"(rng|seed|decks)"/);
  }
});

test('leadville: a game resumes from the save, and undo steps back', () => withDir((dir) => {
  const { s, ids } = started(['Ann', 'Bob'], createSession({ store: createStore(dir), randomSeed: () => 7 }));
  move(s, ids[0], 'roll');
  const again = createSession({ store: createStore(dir) });
  assert.deepEqual(again.state.game, s.state.game);
  assert.equal(again.state.picked, 'leadville');
  const version = again.version();
  assert.ok(again.undo().ok);
  assert.equal(again.state.game.phase, 'roll');
  assert.equal(again.state.game.dice, null);
  assert.ok(again.version() > version, 'old taps are stale');
  assert.equal(again.snapshots().at(-1).turn, 1, 'saves are listed by round');
}));

test('leadville: a save that names a game no longer listed opens the main lobby', () => withDir((dir) => {
  const { s } = opened(['Ann', 'Bob'], createSession({ store: createStore(dir) }));
  createStore(dir).save({ session: { ...s.state, picked: 'monopoly' } });
  assert.equal(createSession({ store: createStore(dir) }).state.picked, null);
}));

test('leadville: the host can answer, skip, and remove players', () => {
  const { s, ids } = opened(['Ann', 'Bob', 'Cy']);
  s.startGame();
  for (const id of ids) assert.ok(s.resolvePrompt(id).ok);
  assert.ok(s.skipTurn().ok);
  assert.equal(s.state.game.first.rolls.length, 1, 'skipping rolls for them');
  while (s.state.game.phase === 'first') assert.ok(s.resolvePrompt(s.state.game.players[s.state.game.turn].id).ok);
  s.state.game.turn = 0;
  assert.ok(s.skipTurn().ok);
  assert.equal(s.state.game.turn, 1);
  assert.equal(s.kickPlayer(ids[1]).revoked, ids[1]);
  assert.equal(s.state.game.players[1].kicked, true);
  assert.equal(s.state.game.turn, 2);
});

test('leadville: no game move has the same name as a lobby message', async () => {
  // The server handles lobby messages first, so a move with the same name never reaches the game ("Leave it" once did nothing).
  const source = fs.readFileSync(new URL('../server/index.js', import.meta.url), 'utf8');
  const lobby = new Set([...source.matchAll(/case '(\w+)'/g)].map((m) => m[1]));
  assert.ok(lobby.has('leave') && lobby.has('join'));
  for (const id of ['catan', 'leadville']) assert.deepEqual([...rulesFor(id).intents].filter((t) => lobby.has(t)), [], id);
});

test('leadville: computer players let an offer between other players be answered', () => {
  const { s, ids } = opened(['Ann', 'Bob']);
  const bots = [s.addBot(['Robo']).playerId, s.addBot(['Bea']).playerId];
  s.startGame();
  for (const id of [...ids, ...bots]) assert.ok(s.resolvePrompt(id).ok);
  const side = (o) => ({ places: [], cash: 0, cards: 0, ...o });
  const g = () => s.state.game;
  Object.assign(g(), { turn: 2, phase: 'roll', owners: { 1: ids[0] } });
  const memos = {};
  // To a person: the computer player on turn waits, and the person can say yes.
  assert.ok(move(s, ids[0], 'propose', { to: ids[1], give: side({ places: [1] }), get: side({ cash: 60 }) }).ok);
  assert.deepEqual(botStep(s, memos, { now: 1000 }), { acted: false, waiting: true });
  assert.ok(move(s, ids[1], 'accept').ok);
  assert.equal(g().owners[1], ids[1]);
  // To a computer player in a later seat: it answers before the one on turn rolls.
  assert.ok(move(s, ids[1], 'propose', { to: bots[1], give: side({ places: [1] }), get: side({ cash: 40 }) }).ok);
  assert.ok(botStep(s, memos, { now: 2000 }).acted);
  assert.equal(g().owners[1], bots[1]);
});

test('leadville over the server: files, joining, a move on every phone, and who dropped off', async () => {
  const srv = startServer({ port: 0, host: '127.0.0.1', quiet: true, saveDir: null, adminPin: '1234', seed: 7 });
  const port = await srv.ready;
  const all = [1, 2, 3].map(() => wsClient(`ws://127.0.0.1:${port}/ws`));
  const [host, a, b] = all;
  try {
    const get = (p) => fetch(`http://127.0.0.1:${port}/property-game/${p}`);
    for (const p of ['ui/index.js', 'ui/art.js', 'engine/index.js', 'config.js']) assert.equal((await get(p)).status, 200, p);
    assert.equal((await get('ui/leadville.jpg')).headers.get('content-type'), 'image/jpeg');
    for (const p of ['README.md', 'RULES.md', 'package.json', 'dev/server.js', 'tests/step1.test.js', 'config.js/x', 'ui/..%2f..%2fserver/index.js']) assert.equal((await get(p)).status, 404, p);

    await Promise.all(all.map((c) => c.opened));
    a.send('join', { name: 'Ann' }); const ann = (await a.next('joined')).playerId;
    b.send('join', { name: 'Bob' }); const bob = (await b.next('joined')).playerId;
    host.send('adminAuth', { pin: '1234' }); await host.next('adminOk');
    host.send('pickGame', { game: 'leadville' });
    const lobby = (await b.until((s) => s.hub.picked === 'leadville')).lobby;
    assert.equal(lobby.minPlayers, 2);
    host.send('startGame');
    let s = await a.until((x) => x.mode === 'game');
    assert.equal(s.game.prompt.choices.length, 7);
    a.ws.send(JSON.stringify({ type: 'pickPiece', piece: 'Ski', clientActionId: 'x1', expectedVersion: s.version }));
    s = await b.until((x) => x.game?.players[0].piece === 'Ski');
    assert.equal(s.game.actor, bob);
    a.close();
    s = await b.until((x) => x.game?.players.find((p) => p.id === ann).connected === false);
    assert.equal(s.game.players.find((p) => p.id === bob).connected, true);
    s = await host.until((x) => x.game?.players[0].connected === false);
    assert.equal(s.game.prompt, null, 'the host page gets no choices');
  } finally {
    for (const c of all) c.close();
    await srv.close();
  }
});

test('leadville over the server: computer players finish a whole game', async () => {
  const srv = startServer({ port: 0, host: '127.0.0.1', quiet: true, saveDir: null, seed: 11, botDelayMs: 0 });
  await srv.ready;
  try {
    for (let i = 0; i < 3; i++) srv.session.addBot(['Robo Rosie', 'Bot Bea', 'Sir Bolt']);
    srv.session.pickGame('leadville');
    srv.session.startGame();
    const port = srv.server.address().port;
    const c = wsClient(`ws://127.0.0.1:${port}/ws`);
    await c.opened;
    c.send('join', { name: 'Dot' }); // joining during a game wakes the computer players and waits for the next one
    const s = await c.until((x) => x.game?.phase === 'ended', 30_000);
    assert.equal(s.waiting, true);
    assert.ok(s.game.players.some((p) => p.id === s.game.winner));
    c.close();
  } finally {
    await srv.close();
  }
});
