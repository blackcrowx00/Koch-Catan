import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createSession } from '../server/session.js';
import { createStore } from '../server/store.js';
import { baseConfig } from '../shared/config.js';

const tmpStore = () => createStore(fs.mkdtempSync(path.join(os.tmpdir(), 'catan-save-')));
let n = 0;
const id = () => `a${++n}`;

function lobbyOf(count, opts = {}) {
  const s = createSession({ randomSeed: () => 99, ...opts });
  const seats = [];
  for (let i = 0; i < count; i++) seats.push(s.join({ name: `P${i + 1}` }));
  return { s, seats };
}

function started(count = 3, opts) {
  const { s, seats } = lobbyOf(count, opts);
  assert.ok(s.startGame().ok);
  return { s, seats };
}

const intent = (s, pid, type, extra = {}) => s.intent(pid, { type, clientActionId: id(), expectedVersion: s.version(), ...extra });

// --- lobby (carried over from Phase 1) ---------------------------------------

test('lobby: joining gives an id and a token; names are trimmed', () => {
  const s = createSession();
  const res = s.join({ name: '  Mom ' });
  assert.equal(res.playerId, 'p1');
  assert.match(res.token, /^[0-9a-f]{32}$/);
  assert.equal(s.state.seats[0].name, 'Mom');
});

test('lobby: empty and duplicate names are rejected', () => {
  const s = createSession();
  assert.equal(s.join({ name: '  ' }).error.code, 'NAME_REQUIRED');
  s.join({ name: 'Ann' });
  assert.equal(s.join({ name: 'ann' }).error.code, 'NAME_TAKEN');
});

test('lobby: names are cut to the configured length', () => {
  const s = createSession();
  s.join({ name: 'x'.repeat(50) });
  assert.equal(s.state.seats[0].name.length, baseConfig.maxNameLength);
});

test('lobby: holds at most maxPlayers', () => {
  const { s } = lobbyOf(baseConfig.maxPlayers);
  assert.equal(s.join({ name: 'Extra' }).error.code, 'LOBBY_FULL');
});

test('lobby: rejoining with a token returns the same seat, even when full', () => {
  const { s, seats } = lobbyOf(baseConfig.maxPlayers);
  assert.equal(s.join({ token: seats[1].token }).playerId, seats[1].playerId);
});

test('lobby: an unknown token is rejected', () => {
  assert.equal(createSession().join({ token: 'nope' }).error.code, 'BAD_TOKEN');
});

test('lobby: leaving frees the seat; version goes up on each change', () => {
  const s = createSession();
  const v0 = s.version();
  const { playerId } = s.join({ name: 'Ann' });
  s.leave(playerId);
  assert.equal(s.state.seats.length, 0);
  assert.equal(s.version(), v0 + 2);
});

// --- settings and start --------------------------------------------------------

test('admin: VP target, family modules, board, and seat order before the start', () => {
  const { s, seats } = lobbyOf(3);
  assert.ok(s.setRules({ vpTarget: 10, modules: ['pot', 'walls'], board: 'base' }).ok);
  assert.equal(s.setRules({ vpTarget: 2 }).error.code, 'BAD_VP');
  assert.equal(s.setRules({ modules: ['nope'] }).error.code, 'BAD_MODULES');
  assert.equal(s.setRules({ board: 'moon' }).error.code, 'BAD_BOARD');
  const order = [seats[2].playerId, seats[0].playerId, seats[1].playerId];
  assert.ok(s.setSeats(order).ok);
  assert.equal(s.setSeats(order.slice(0, 2)).error.code, 'BAD_SEATS');
  s.startGame();
  assert.deepEqual(s.state.game.players.map((p) => p.id), order);
  assert.equal(s.state.game.rules.vpTarget, 10);
  assert.deepEqual(s.state.game.rules.modules, ['pot', 'walls']);
  assert.equal(s.setRules({ vpTarget: 9 }).error.code, 'GAME_STARTED');
});

test('lobby defaults: family rules (pot, walls) on and a random board', () => {
  const s = createSession();
  assert.deepEqual(s.state.settings, { vpTarget: 8, modules: ['pot', 'walls'], board: 'random', theme: 'classic' });
  s.join({ name: 'A' }); s.join({ name: 'B' }); s.join({ name: 'C' });
  s.startGame();
  assert.deepEqual(s.state.game.rules.modules, ['pot', 'walls']);
  assert.equal(s.state.game.board.id, 'random');
});

test('lobby settings are kept for the next game and across a restart', () => {
  const store = tmpStore();
  const s = createSession({ store });
  s.setRules({ modules: ['walls'], board: 'base', vpTarget: 10 });
  s.setTheme('sleek');
  const resumed = createSession({ store });
  assert.deepEqual(resumed.state.settings, { vpTarget: 10, modules: ['walls'], board: 'base', theme: 'sleek' });
});

test('admin: VP target defaults to 8', () => {
  assert.equal(started(3).s.state.game.rules.vpTarget, 8);
});

test('start needs 3-4 players', () => {
  assert.equal(lobbyOf(2).s.startGame().error.code, 'PLAYER_COUNT');
});

test('a new name joining during a game goes on the waiting list, not into the game', () => {
  const { s } = started(3);
  const res = s.join({ name: 'Late' });
  assert.equal(res.waiting, true);
  const seat = s.state.seats.find((p) => p.id === res.playerId);
  assert.equal(seat.waiting, true);
  assert.ok(!s.state.game.players.some((p) => p.id === res.playerId), 'not dealt into the running game');
  assert.equal(s.join({ name: 'late' }).error.code, 'NAME_TAKEN');
  // Their token brings them back to the waiting list after a reconnect.
  assert.equal(s.join({ token: res.token }).playerId, res.playerId);
});

test('the waiting list joins the next game; waiting players can leave or be removed', () => {
  const { s } = started(3);
  const late = s.join({ name: 'Late' });
  const gone = s.join({ name: 'Gone' });
  assert.ok(s.leave(gone.playerId).ok, 'a waiting player may leave during a game');
  const third = s.join({ name: 'Third' });
  assert.ok(s.kickPlayer(third.playerId).ok, 'the host can remove a waiting player');
  assert.deepEqual(s.state.seats.filter((p) => p.waiting).map((p) => p.name), ['Late']);
  assert.ok(s.backToLobby().ok);
  const seat = s.state.seats.find((p) => p.id === late.playerId);
  assert.equal(seat.waiting, undefined, 'seated for the next game');
  assert.equal(s.state.seats.length, 4);
  assert.ok(s.startGame().ok);
  assert.ok(s.state.game.players.some((p) => p.id === late.playerId));
});

test('the waiting list has a limit', () => {
  const { s } = started(3);
  for (let i = 0; i < baseConfig.maxWaiting; i++) assert.ok(s.join({ name: `W${i}` }).ok);
  assert.equal(s.join({ name: 'One more' }).error.code, 'WAITING_FULL');
});

// --- intents ------------------------------------------------------------------------

test('intent: applies a game action for the sender only', () => {
  const { s, seats } = started(3);
  const res = intent(s, seats[0].playerId, 'rollForOrder');
  assert.ok(res.ok);
  assert.ok(!s.state.game.orderRoll.pending.includes(seats[0].playerId));
  // playerId in the message is ignored: the server uses the sender
  const v = s.version();
  intent(s, seats[1].playerId, 'rollForOrder', { playerId: seats[2].playerId });
  assert.ok(s.state.game.orderRoll.pending.includes(seats[2].playerId) || s.state.game.phase !== 'orderRoll');
  assert.equal(s.version(), v + 1);
});

test('intent: duplicates are rejected (double tap or retry after reconnect)', () => {
  const { s, seats } = started(3);
  const msg = { type: 'rollForOrder', clientActionId: 'same', expectedVersion: s.version() };
  assert.ok(s.intent(seats[0].playerId, msg).ok);
  assert.equal(s.intent(seats[0].playerId, { ...msg, expectedVersion: s.version() }).error.code, 'DUPLICATE');
});

test('intent: stale expectedVersion is rejected', () => {
  const { s, seats } = started(3);
  const v = s.version();
  intent(s, seats[0].playerId, 'rollForOrder');
  const res = s.intent(seats[1].playerId, { type: 'rollForOrder', clientActionId: id(), expectedVersion: v });
  assert.equal(res.error.code, 'STALE_VERSION');
});

test('intent: missing clientActionId, unknown types, and illegal moves give errors', () => {
  const { s, seats } = started(3);
  const p = seats[0].playerId;
  assert.equal(s.intent(p, { type: 'rollForOrder', expectedVersion: s.version() }).error.code, 'BAD_ACTION_ID');
  assert.equal(intent(s, p, 'teleport').error.code, 'UNKNOWN_TYPE');
  assert.equal(intent(s, p, 'rollDice').error.code, 'WRONG_PHASE');
  assert.equal(intent(s, 'zz', 'rollForOrder').error.code, 'NOT_JOINED');
});

// --- reclaim, kick -----------------------------------------------------------------

test('reclaim: admin approval issues a new token and the old one stops working', () => {
  const { s, seats } = started(3);
  const req = s.requestReclaim(seats[1].playerId);
  assert.ok(req.ok);
  const ok = s.approveReclaim(req.request.id);
  assert.equal(ok.playerId, seats[1].playerId);
  assert.notEqual(ok.token, seats[1].token);
  assert.equal(s.join({ token: seats[1].token }).error.code, 'BAD_TOKEN');
  assert.equal(s.join({ token: ok.token }).playerId, seats[1].playerId);
  assert.equal(s.approveReclaim(req.request.id).error.code, 'NO_REQUEST');
});

test('reclaim: deny drops the request', () => {
  const { s, seats } = started(3);
  const req = s.requestReclaim(seats[1].playerId);
  assert.ok(s.denyReclaim(req.request.id).ok);
  assert.equal(s.state.reclaims.length, 0);
  assert.equal(s.requestReclaim('nobody').error.code, 'NO_SEAT');
});

test('kick: in a game, the token is revoked and the player is out of the turn order', () => {
  const { s, seats } = started(3);
  const res = s.kickPlayer(seats[2].playerId);
  assert.ok(res.ok);
  assert.equal(s.join({ token: seats[2].token }).error.code, 'BAD_TOKEN');
  assert.ok(s.state.game.players.find((p) => p.id === seats[2].playerId).kicked);
});

test('kick: in the lobby, the seat is removed', () => {
  const { s, seats } = lobbyOf(3);
  s.kickPlayer(seats[0].playerId);
  assert.equal(s.state.seats.length, 2);
});

test('skip turn and resolve prompt go through the session', () => {
  const { s, seats } = started(3);
  assert.ok(s.resolvePrompt(seats[0].playerId).ok);
  assert.ok(s.skipTurn().ok);
  assert.equal(s.state.game.orderRoll.pending.length === 0 || s.state.game.phase !== 'orderRoll', true);
});

// --- saves, undo, resume ---------------------------------------------------------------

test('save: every change is written; a new session on the same store resumes the game', () => {
  const store = tmpStore();
  const { s, seats } = started(3, { store });
  intent(s, seats[0].playerId, 'rollForOrder');
  const resumed = createSession({ store });
  assert.deepEqual(resumed.state.game, s.state.game);
  assert.deepEqual(resumed.state.seats, s.state.seats);
  assert.deepEqual(resumed.state.seen, s.state.seen);
  assert.equal(resumed.join({ token: seats[1].token }).playerId, seats[1].playerId);
});

test('save: holds schemaVersion, the rules config, and the PRNG state', () => {
  const store = tmpStore();
  started(3, { store });
  const raw = JSON.parse(fs.readFileSync(path.join(store.dir, 'state.json'), 'utf8'));
  assert.equal(raw.schemaVersion, 1);
  assert.equal(raw.session.game.rules.vpTarget, 8);
  assert.equal(typeof raw.session.game.rng.seed, 'number');
});

test('save: writes are atomic (temp file, then rename); stray temp files are ignored', () => {
  const store = tmpStore();
  const { s } = started(3, { store });
  fs.writeFileSync(path.join(store.dir, 'state.json.999.tmp'), '{broken');
  const again = createStore(store.dir);
  assert.ok(!fs.readdirSync(store.dir).some((f) => f.endsWith('.tmp')));
  assert.equal(again.load().session.game.version, s.state.game.version);
});

test('snapshots: only the last 20 are kept', () => {
  const store = tmpStore();
  const { s } = started(3, { store });
  for (let i = 0; i < 30; i++) assert.ok(s.skipTurn().ok);
  assert.equal(store.listSnapshots().length, 20);
});

test('undo: goes back one action at a time; the version keeps going up', () => {
  const store = tmpStore();
  const { s, seats } = started(3, { store });
  const v0 = s.state.game;
  intent(s, seats[0].playerId, 'rollForOrder');
  intent(s, seats[1].playerId, 'rollForOrder');
  const after2 = s.version();
  assert.ok(s.undo().ok);
  assert.ok(s.version() > after2);
  assert.ok(!s.state.game.orderRoll.pending.includes(seats[0].playerId));
  assert.ok(s.state.game.orderRoll.pending.includes(seats[1].playerId));
  assert.ok(s.undo().ok);
  assert.deepEqual(s.state.game.orderRoll, v0.orderRoll);
  assert.equal(s.undo().error.code, 'NO_UNDO');
});

test('load save: jump back to any kept snapshot', () => {
  const store = tmpStore();
  const { s, seats } = started(3, { store });
  const first = store.listSnapshots()[0].version;
  intent(s, seats[0].playerId, 'rollForOrder');
  intent(s, seats[1].playerId, 'rollForOrder');
  assert.ok(s.loadSnapshot(first).ok);
  assert.equal(s.state.game.orderRoll.pending.length, 3);
  assert.equal(store.listSnapshots().length, 1);
  assert.equal(s.loadSnapshot(123456).error.code, 'NO_SNAPSHOT');
});

test('reset and play again: back to the lobby with the same seats and tokens', () => {
  const { s, seats } = started(3);
  assert.equal(intent(s, seats[0].playerId, 'playAgain').error.code, 'WRONG_PHASE');
  s.state.game.phase = 'ended';
  const v = s.version();
  assert.ok(intent(s, seats[0].playerId, 'playAgain').ok);
  assert.equal(s.state.game, null);
  assert.ok(s.version() > v);
  assert.equal(s.join({ token: seats[2].token }).playerId, seats[2].playerId);
  assert.ok(s.startGame().ok);
  assert.ok(s.resetGame().ok);
  assert.equal(s.state.game, null);
});

test('colors: each player gets a different color; players can pick a free one before the start', () => {
  const { s, seats } = lobbyOf(3);
  const colors = s.state.seats.map((p) => p.color);
  assert.equal(new Set(colors).size, 3);
  assert.deepEqual(colors, baseConfig.colors.slice(0, 3));
  assert.equal(s.setColor(seats[0].playerId, colors[1]).error.code, 'COLOR_TAKEN');
  assert.equal(s.setColor(seats[0].playerId, 'plaid').error.code, 'BAD_COLOR');
  assert.ok(s.setColor(seats[0].playerId, 'pink').ok);
  s.startGame();
  assert.equal(s.state.game.players.find((p) => p.id === seats[0].playerId).color, 'pink');
  assert.equal(s.setColor(seats[1].playerId, 'sky').error.code, 'GAME_STARTED');
});

test('colors: a freed color goes to the next player who joins', () => {
  const { s, seats } = lobbyOf(2);
  const first = s.state.seats[0].color;
  s.leave(seats[0].playerId);
  s.join({ name: 'New' });
  assert.equal(s.state.seats.find((p) => p.name === 'New').color, first);
});

test('theme: the admin picks one look for everyone, any time, and it is saved', () => {
  const { s } = lobbyOf(3);
  assert.equal(s.state.settings.theme, 'classic');
  assert.equal(s.setTheme('neon').error.code, 'BAD_THEME');
  assert.ok(s.setTheme('retro').ok);
  assert.ok(s.startGame().ok);
  assert.ok(s.setTheme('tabletop').ok, 'can change during a game');
  assert.equal(s.state.settings.theme, 'tabletop');
});
