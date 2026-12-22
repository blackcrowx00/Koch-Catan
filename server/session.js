// One session = the seats (names + reconnect tokens), the pre-game settings, and the game.
// No sockets here: server/index.js wires this to WebSockets, tests drive it directly.
// Every method returns { ok: true, ... } or { error: { code, message } }.

import crypto from 'node:crypto';
import { baseConfig } from '../shared/config.js';
import { createGame, applyAction } from '../shared/engine.js';
import { kickPlayer, skipTurn, resolvePrompt } from '../shared/admin.js';
import { BOARDS } from '../shared/boards/index.js';
import { MODULES } from '../shared/modules/index.js';
import { THEMES, DEFAULT_THEME } from '../shared/themes.js';
import { gameById } from '../shared/games.js';

const fail = (code, message) => ({ error: { code, message } });

export function cleanName(raw, maxLength) {
  return String(raw ?? '').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}
const SEEN_LIMIT = 100;

// Game intents a player may send; the server fills in playerId from the socket.
export const GAME_INTENTS = new Set([
  'rollForOrder', 'placeSetup', 'rollDice', 'build', 'discard', 'moveRobber',
  'proposeTrade', 'respondTrade', 'cancelTrade', 'bankTrade', 'endTurn',
  // Family-rule modules (rejected by the engine unless the module is on).
  'potRoll', 'buildWall', 'moveBoat',
]);

export function createSession({ store = null, randomSeed = () => crypto.randomBytes(4).readUInt32LE(0) } = {}) {
  const s = {
    lobbyVersion: 0,
    nextId: 1,
    seats: [],               // [{ id, name, token }] in seat order
    settings: { vpTarget: baseConfig.vpTarget, modules: [...baseConfig.lobbyDefaults.modules], board: baseConfig.lobbyDefaults.board, theme: DEFAULT_THEME },
    picked: null,            // the game the host opened from the main lobby (shared/games.js); null = main lobby
    votes: {},               // playerId -> game id, while in the main lobby
    game: null,
    seen: {},                // playerId -> recent clientActionIds
    reclaims: [],            // [{ id, playerId, at }]
    nextReclaim: 1,
  };

  const loaded = store && store.load();
  if (loaded && loaded.session) Object.assign(s, loaded.session, { reclaims: [] });
  if (s.game && !s.picked) s.picked = 'catan'; // a game saved before the main lobby existed

  function persist({ snapshot = false } = {}) {
    if (!store) return;
    const { reclaims, ...rest } = s;
    store.save({ session: rest });
    if (snapshot && s.game) store.snapshot(s.game);
  }

  const seatById = (id) => s.seats.find((p) => p.id === id);
  const newToken = () => crypto.randomBytes(16).toString('hex');
  const bumpLobby = () => { s.lobbyVersion += 1; };

  function markSeen(playerId, clientActionId) {
    const list = (s.seen[playerId] ||= []);
    list.push(clientActionId);
    if (list.length > SEEN_LIMIT) list.splice(0, list.length - SEEN_LIMIT);
  }

  function setGame(next, { snapshot = true } = {}) {
    s.game = next;
    persist({ snapshot });
  }

  return {
    get state() { return s; },

    /** The version clients must send back as expectedVersion. */
    version() { return s.game ? s.game.version : s.lobbyVersion; },

    // --- seats ---------------------------------------------------------------

    join({ name, token }) {
      if (token) {
        const seat = s.seats.find((p) => p.token === token);
        if (seat) return { ok: true, playerId: seat.id, token: seat.token };
        if (!name) return fail('BAD_TOKEN', 'Your saved seat was not found. Join again or reclaim your seat.');
      }
      const clean = cleanName(name, baseConfig.maxNameLength);
      if (!clean) return fail('NAME_REQUIRED', 'Pick a name first.');
      const taken = s.seats.find((p) => p.name.toLowerCase() === clean.toLowerCase());
      if (taken) return fail('NAME_TAKEN', `Someone is already called ${taken.name}.`);
      const used = new Set(s.seats.map((p) => p.color));
      const color = baseConfig.colors.find((c) => !used.has(c));
      if (s.game) {
        // A game is running: join the waiting list. They can chat with the players, and the
        // host can end the game to seat them in the next one.
        if (s.seats.filter((p) => p.waiting).length >= baseConfig.maxWaiting) return fail('WAITING_FULL', 'The waiting list is full.');
        const seat = { id: `p${s.nextId++}`, name: clean, token: newToken(), color, waiting: true };
        s.seats.push(seat);
        bumpLobby();
        persist();
        return { ok: true, playerId: seat.id, token: seat.token, waiting: true };
      }
      if (s.seats.length >= baseConfig.maxPlayers) return fail('LOBBY_FULL', `The game is full (${baseConfig.maxPlayers} players).`);
      const seat = { id: `p${s.nextId++}`, name: clean, token: newToken(), color };
      s.seats.push(seat);
      bumpLobby();
      persist();
      return { ok: true, playerId: seat.id, token: seat.token };
    },

    /** Lobby only: add a computer player (it has no token and plays on the server). */
    addBot(names) {
      if (s.game) return fail('GAME_STARTED', 'Add computer players before the game starts.');
      if (s.seats.length >= baseConfig.maxPlayers) return fail('LOBBY_FULL', `The game is full (${baseConfig.maxPlayers} players).`);
      const taken = new Set(s.seats.map((p) => p.name.toLowerCase()));
      const name = names.find((n) => !taken.has(n.toLowerCase())) || `Bot ${s.nextId}`;
      const used = new Set(s.seats.map((p) => p.color));
      const color = baseConfig.colors.find((c) => !used.has(c));
      const seat = { id: `p${s.nextId++}`, name, token: null, color, bot: true };
      s.seats.push(seat);
      bumpLobby();
      persist();
      return { ok: true, playerId: seat.id };
    },

    leave(playerId) {
      if (!seatById(playerId)) return fail('NOT_JOINED', 'You have not joined.');
      if (s.game && !seatById(playerId).waiting) return fail('GAME_STARTED', 'You cannot leave a game in progress.');
      s.seats = s.seats.filter((p) => p.id !== playerId);
      delete s.votes[playerId];
      bumpLobby();
      persist();
      return { ok: true };
    },

    /** Main lobby only: say which game you want (null takes the vote back). */
    voteGame(playerId, game) {
      if (!seatById(playerId)) return fail('NOT_JOINED', 'You have not joined.');
      if (s.game || s.picked) return fail('GAME_PICKED', 'The host already picked a game.');
      if (game !== null && !gameById(game)) return fail('BAD_GAME', 'Unknown game.');
      if (game === null) delete s.votes[playerId]; else s.votes[playerId] = game;
      bumpLobby();
      persist();
      return { ok: true };
    },

    /** Lobby only: pick a color nobody else has. */
    setColor(playerId, color) {
      if (s.game) return fail('GAME_STARTED', 'Colors are picked before the game starts.');
      const seat = seatById(playerId);
      if (!seat) return fail('NOT_JOINED', 'You have not joined.');
      if (!baseConfig.colors.includes(color)) return fail('BAD_COLOR', 'Unknown color.');
      const owner = s.seats.find((p) => p.color === color && p.id !== playerId);
      if (owner) return fail('COLOR_TAKEN', `${owner.name} already has that color.`);
      seat.color = color;
      bumpLobby();
      persist();
      return { ok: true };
    },

    requestReclaim(playerId) {
      const seat = seatById(playerId);
      if (!seat) return fail('NO_SEAT', 'Pick your name from the list.');
      if (seat.bot) return fail('BOT_SEAT', 'That seat belongs to a computer player.');
      const req = { id: `r${s.nextReclaim++}`, playerId, at: Date.now() };
      s.reclaims = s.reclaims.filter((r) => r.playerId !== playerId).concat(req);
      return { ok: true, request: req };
    },

    /** Approve: issues a fresh token for the seat; the old one stops working. */
    approveReclaim(requestId) {
      const req = s.reclaims.find((r) => r.id === requestId);
      if (!req) return fail('NO_REQUEST', 'That request is gone.');
      s.reclaims = s.reclaims.filter((r) => r.id !== requestId);
      const seat = seatById(req.playerId);
      if (!seat) return fail('NO_SEAT', 'That seat is gone.');
      seat.token = newToken();
      persist();
      return { ok: true, request: req, playerId: seat.id, token: seat.token };
    },

    denyReclaim(requestId) {
      const req = s.reclaims.find((r) => r.id === requestId);
      if (!req) return fail('NO_REQUEST', 'That request is gone.');
      s.reclaims = s.reclaims.filter((r) => r.id !== requestId);
      return { ok: true, request: req };
    },

    // --- player game intents --------------------------------------------------

    intent(playerId, msg) {
      if (!seatById(playerId)) return fail('NOT_JOINED', 'You have not joined.');
      if (msg.type !== 'playAgain' && !GAME_INTENTS.has(msg.type)) return fail('UNKNOWN_TYPE', `Unknown message type: ${msg.type}`);
      if (typeof msg.clientActionId !== 'string' || !msg.clientActionId || msg.clientActionId.length > 64) {
        return fail('BAD_ACTION_ID', 'Missing clientActionId.');
      }
      if ((s.seen[playerId] || []).includes(msg.clientActionId)) return fail('DUPLICATE', 'Already done.');
      if (msg.expectedVersion !== this.version()) {
        return fail('STALE_VERSION', 'The game changed. Have another look and try again.');
      }

      if (msg.type === 'playAgain') {
        if (!s.game || s.game.phase !== 'ended') return fail('WRONG_PHASE', 'The game is not over.');
        markSeen(playerId, msg.clientActionId);
        return this.backToLobby();
      }

      if (!s.game) return fail('NO_GAME', 'The game has not started.');
      const { clientActionId, expectedVersion, ...fields } = msg;
      const res = applyAction(s.game, { ...fields, playerId });
      if (res.error) return { error: res.error };
      markSeen(playerId, clientActionId);
      setGame(res.state);
      return { ok: true, events: res.events };
    },

    // --- admin ------------------------------------------------------------------

    /** Open a game's start page on every phone; null goes back to the main lobby. */
    pickGame(game) {
      if (s.game) return fail('GAME_STARTED', 'End the game first.');
      if (game !== null) {
        const g = gameById(game);
        if (!g) return fail('BAD_GAME', 'Unknown game.');
        if (!g.ready) return fail('NOT_READY', `${g.name} is coming soon.`);
      }
      s.picked = game;
      s.votes = {};
      bumpLobby();
      persist();
      return { ok: true };
    },

    setRules({ vpTarget, modules, board } = {}) {
      if (s.game) return fail('GAME_STARTED', 'Rules can only change before the game starts.');
      if (vpTarget !== undefined) {
        if (!Number.isInteger(vpTarget) || vpTarget < 3 || vpTarget > 20) return fail('BAD_VP', 'VP target must be 3-20.');
        s.settings.vpTarget = vpTarget;
      }
      if (modules !== undefined) {
        if (!Array.isArray(modules) || modules.some((m) => !Object.hasOwn(MODULES, m))) return fail('BAD_MODULES', 'Unknown family rule.');
        s.settings.modules = [...new Set(modules)];
      }
      if (board !== undefined) {
        if (!Object.hasOwn(BOARDS, board)) return fail('BAD_BOARD', 'Unknown board.');
        s.settings.board = board;
      }
      bumpLobby();
      persist();
      return { ok: true };
    },

    /** The look for every phone; allowed any time, even mid-game. */
    setTheme(theme) {
      if (!THEMES.some((t) => t.id === theme)) return fail('BAD_THEME', 'Unknown theme.');
      s.settings.theme = theme;
      bumpLobby();
      persist();
      return { ok: true };
    },

    setSeats(order) {
      if (s.game) return fail('GAME_STARTED', 'Seats can only change before the game starts.');
      const ids = s.seats.map((p) => p.id);
      if (!Array.isArray(order) || order.length !== ids.length || [...order].sort().join() !== [...ids].sort().join()) {
        return fail('BAD_SEATS', 'Seat order must list every player once.');
      }
      s.seats = order.map((id) => seatById(id));
      bumpLobby();
      persist();
      return { ok: true };
    },

    startGame({ seed } = {}) {
      if (s.game) return fail('GAME_STARTED', 'A game is already running.');
      const n = s.seats.length;
      if (n < baseConfig.minPlayers || n > baseConfig.maxPlayers) {
        return fail('PLAYER_COUNT', `Need ${baseConfig.minPlayers}-${baseConfig.maxPlayers} players (have ${n}).`);
      }
      const game = createGame({
        players: s.seats.map(({ id, name, color }) => ({ id, name, color })),
        seed: seed ?? randomSeed(),
        rules: { vpTarget: s.settings.vpTarget, modules: s.settings.modules },
        board: s.settings.board,
      });
      // Versions keep counting up across games so stale clients are always caught.
      game.version = s.lobbyVersion + 1;
      s.seen = {};
      s.picked = 'catan'; // ending the game goes back to Catan's start page
      s.votes = {};
      if (store) store.clearSnapshots();
      setGame(game);
      return { ok: true };
    },

    backToLobby() {
      if (!s.game) return fail('NO_GAME', 'No game is running.');
      s.lobbyVersion = Math.max(s.lobbyVersion, s.game.version) + 1;
      s.game = null;
      for (const seat of s.seats) delete seat.waiting; // the waiting list joins the next game
      if (store) store.clearSnapshots();
      persist();
      return { ok: true };
    },

    resolvePrompt(playerId) { return this.adminGameOp(() => resolvePrompt(s.game, playerId)); },
    skipTurn() { return this.adminGameOp(() => skipTurn(s.game)); },

    kickPlayer(playerId) {
      const seat = seatById(playerId);
      if (!seat) return fail('NO_PLAYER', 'Unknown player.');
      if (!s.game || seat.waiting) {
        s.seats = s.seats.filter((p) => p.id !== playerId);
        delete s.votes[playerId];
        bumpLobby();
        persist();
        return { ok: true, revoked: playerId };
      }
      const res = this.adminGameOp(() => kickPlayer(s.game, playerId));
      if (res.error) return res;
      seat.token = null; // the token stops working
      persist();
      return { ...res, revoked: playerId };
    },

    adminGameOp(fn) {
      if (!s.game) return fail('NO_GAME', 'The game has not started.');
      const res = fn();
      if (res.error) return res;
      setGame(res.state);
      return { ok: true, events: res.events };
    },

    /** Snapshots available to load: [{ version, savedAt, phase, turn }]. */
    snapshots() { return store ? store.listSnapshots() : []; },

    /** Undo: drop the newest snapshot (the current state) and restore the one before it. */
    undo() {
      if (!s.game || !store) return fail('NO_GAME', 'Nothing to undo.');
      const files = store.listSnapshots();
      if (files.length < 2) return fail('NO_UNDO', 'Nothing older to go back to.');
      const latest = files[files.length - 1];
      const prev = files[files.length - 2];
      const game = store.loadSnapshot(prev.version);
      if (!game) return fail('NO_UNDO', 'That snapshot could not be read.');
      store.dropSnapshot(latest.version);
      return this.restore(game);
    },

    /** Load save: go back to any kept snapshot; newer snapshots are dropped. */
    loadSnapshot(version) {
      if (!s.game || !store) return fail('NO_GAME', 'No game to load into.');
      const game = store.loadSnapshot(version);
      if (!game) return fail('NO_SNAPSHOT', 'That save is gone.');
      for (const snap of store.listSnapshots()) if (snap.version > version) store.dropSnapshot(snap.version);
      return this.restore(game);
    },

    restore(game) {
      // Version keeps going up so every client's pending intent is stale.
      game.version = s.game.version + 1;
      s.seen = {};
      s.game = game;
      persist();
      return { ok: true };
    },

    resetGame() {
      return this.backToLobby();
    },
  };
}
