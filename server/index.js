// One Node service: static files + WebSocket on the same port.
//   npm start      PORT (default 3000), ADMIN_PIN (random if unset), SAVE_DIR (default saves/),
//                  MDNS_NAME (default catan: phones join at http://catan.local:PORT; "off" to skip)
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { baseConfig } from '../shared/config.js';
import { mapList } from '../shared/boards/index.js';
import { MODULES } from '../shared/modules/index.js';
import { makeStaticHandler } from './static.js';
import { lanAddresses } from './net.js';
import { startMdns } from './mdns.js';
import { createChat, EVERYONE } from './chat.js';
import { createSession } from './session.js';
import { createStore } from './store.js';
import { botStep, BOT_NAMES } from './bots.js';
import { GAMES } from '../shared/games.js';
import { VERSION } from '../shared/version.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const BOT_DELAY_MS = 900;
const ADMIN_OPS = new Set([
  'setRules', 'setSeats', 'startGame', 'resolvePrompt', 'skipTurn', 'kickPlayer', 'undo',
  'approveReclaim', 'denyReclaim', 'loadSave', 'resetGame', 'addBot', 'setTheme', 'pickGame',
]);

export function startServer({
  port = Number(process.env.PORT) || 3000,
  host = '0.0.0.0',
  adminPin = process.env.ADMIN_PIN || String(crypto.randomInt(1000, 10000)),
  saveDir = process.env.SAVE_DIR || path.join(root, 'saves'),
  // Web phase: the tunnel address (e.g. https://xyz.trycloudflare.com) to show as the join URL.
  publicUrl = process.env.PUBLIC_URL || '',
  pingMs = 30_000,
  quiet = false,
  seed,
  // Pause between computer-player moves so people can follow along.
  botDelayMs = process.env.BOT_DELAY_MS !== undefined ? Number(process.env.BOT_DELAY_MS) : BOT_DELAY_MS,
  botOfferWaitMs = 8000,
  // catan.local: answer multicast DNS for this name (null = off; the command line turns it on).
  mdnsName = null,
  mdnsPort = undefined, // tests only; the standard port is 5353
} = {}) {
  const startedAt = Date.now();
  const store = saveDir ? createStore(saveDir) : null;
  const session = createSession({ store, ...(seed !== undefined ? { randomSeed: () => seed } : {}) });
  const clients = new Map(); // ws -> { playerId, admin, reclaimId }
  const chat = createChat();
  const log = (...a) => { if (!quiet) console.log(...a); };

  const serveStatic = makeStaticHandler({
    clientDir: path.join(root, 'client'),
    sharedDir: path.join(root, 'shared'),
    propertyDir: path.join(root, 'property-game'),
  });

  const server = http.createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost');
    if (pathname === '/health') {
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify({ ok: true, version: VERSION, uptimeSec: Math.round((Date.now() - startedAt) / 1000), localName: localUrl() }));
      return;
    }
    if (pathname === '/admin') return serveStatic(req, res, '/admin.html') || notFound(res);
    if (serveStatic(req, res, pathname)) return;
    notFound(res);
  });
  const notFound = (res) => { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('Not found'); return true; };

  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 64 * 1024 });

  function connectedIds() {
    const out = new Set();
    for (const c of clients.values()) if (c.playerId) out.add(c.playerId);
    for (const seat of session.state.seats) if (seat.bot) out.add(seat.id); // computer players are always here
    return out;
  }

  function seatsView() {
    const online = connectedIds();
    return session.state.seats.map((p, i) => ({ id: p.id, name: p.name, color: p.color, seat: i, connected: online.has(p.id), bot: Boolean(p.bot), waiting: Boolean(p.waiting) }));
  }

  // --- computer players ------------------------------------------------------
  const botMemos = {};
  let botTimer = null;
  function scheduleBots(delay = botDelayMs) {
    if (botTimer || !session.state.game || !session.state.seats.some((s) => s.bot)) return;
    botTimer = setTimeout(runBots, delay);
  }
  function runBots() {
    botTimer = null;
    let res;
    try {
      res = botStep(session, botMemos, { offerWaitMs: botOfferWaitMs });
    } catch (e) {
      console.error('computer player error', e);
      return;
    }
    if (res.acted) broadcast(res.events); // broadcast schedules the next move
    else if (res.waiting) scheduleBots(500); // a computer player is waiting for answers to its offer
  }

  function markBots(g) {
    const bots = new Set(session.state.seats.filter((x) => x.bot).map((x) => x.id));
    for (const p of g.players) p.bot = bots.has(p.id);
    return g;
  }

  /** Everything one socket may see. */
  function viewFor(c) {
    const st = session.state;
    const waitingSeat = Boolean(c.playerId && st.game && st.seats.find((p) => p.id === c.playerId)?.waiting);
    const online = connectedIds();
    const base = {
      version: session.version(),
      serverVersion: VERSION,
      mode: st.game ? 'game' : 'lobby',
      you: c.playerId ? { id: c.playerId, name: st.seats.find((p) => p.id === c.playerId)?.name } : null,
      // Main lobby: everyone meets here until the host picks a game. Votes are public.
      hub: { games: GAMES, picked: st.picked, votes: st.votes },
      reclaimPending: Boolean(c.reclaimId),
      lobby: {
        players: seatsView(),
        settings: st.settings,
        maps: mapList(),
        minPlayers: session.rules.minPlayers,
        colors: baseConfig.colors,
        maxPlayers: session.rules.maxPlayers,
      },
      // On the waiting list: the game shows counts only, like the admin page.
      waiting: waitingSeat,
      game: st.game ? markBots(session.rules.gameView(st.game, c.admin || waitingSeat ? null : c.playerId, online)) : null,
    };
    if (c.admin) {
      base.admin = {
        reclaims: st.reclaims.map((r) => ({ ...r, name: st.seats.find((p) => p.id === r.playerId)?.name })),
        snapshots: session.snapshots().reverse(),
        options: { boards: mapList(), modules: Object.keys(MODULES) },
        urls: joinUrls(),
        localUrl: localUrl(),
        publicUrl: publicUrl ? publicUrl.replace(/\/?$/, '/') : null,
      };
    }
    return base;
  }

  function send(ws, msg) {
    if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
  }

  function broadcast(events = []) {
    for (const [ws, c] of clients) {
      send(ws, { type: 'state', state: viewFor(c) });
      if (events.length) {
        const viewer = c.admin ? null : c.playerId;
        send(ws, { type: 'event', events: events.map((e) => session.rules.filterEvent(e, viewer)) });
      }
    }
    // Let the screens finish showing the move first. A shorter bot delay (tests) shortens this too.
    scheduleBots(botDelayMs + Math.min(1, botDelayMs / BOT_DELAY_MS) * (session.rules.showTime?.(events) || 0));
  }

  function closeRevoked(playerId) {
    for (const [ws, c] of clients) {
      if (c.playerId === playerId && !c.admin) {
        c.playerId = null;
        send(ws, { type: 'kicked' });
      }
    }
  }

  function bindPlayer(ws, playerId) {
    // One live socket per player: a new connection replaces the old one.
    for (const [other, c] of clients) {
      if (other !== ws && c.playerId === playerId) {
        c.playerId = null;
        other.close(4000, 'replaced');
      }
    }
    clients.get(ws).playerId = playerId;
    // Their private chat so far (sent and received), for a new or reconnected phone.
    send(ws, { type: 'chatHistory', messages: chat.historyFor(playerId) });
  }

  function handle(ws, msg) {
    const c = clients.get(ws);
    const reply = (res) => {
      if (res.error) send(ws, { type: 'error', ...res.error, clientActionId: msg.clientActionId });
      else send(ws, { type: 'ack', clientActionId: msg.clientActionId });
      return res;
    };

    switch (msg.type) {
      case 'ping':
        return send(ws, { type: 'pong', t: msg.t });

      case 'join': {
        const res = session.join({ name: msg.name, token: msg.token });
        if (res.error) return reply(res);
        bindPlayer(ws, res.playerId);
        c.reclaimId = null;
        send(ws, { type: 'joined', playerId: res.playerId, token: res.token, waiting: Boolean(res.waiting), clientActionId: msg.clientActionId });
        log(`join: ${res.playerId}${res.waiting ? ' (waiting)' : ''}`);
        // Tell everyone someone is waiting to play (only on a new join, not a reconnect).
        if (res.waiting && msg.name) return broadcast([{ type: 'waitingJoined', playerId: res.playerId, name: session.state.seats.find((p) => p.id === res.playerId)?.name }]);
        return broadcast();
      }

      case 'setColor': {
        if (!c.playerId) return reply({ error: { code: 'NOT_JOINED', message: 'Join first.' } });
        const res = session.setColor(c.playerId, msg.color);
        reply(res);
        if (!res.error) broadcast();
        return undefined;
      }

      case 'voteGame': {
        if (!c.playerId) return reply({ error: { code: 'NOT_JOINED', message: 'Join first.' } });
        const res = session.voteGame(c.playerId, msg.game ?? null);
        reply(res);
        if (!res.error) broadcast();
        return undefined;
      }

      case 'leave': {
        if (!c.playerId) return reply({ error: { code: 'NOT_JOINED', message: 'You have not joined.' } });
        const res = session.leave(c.playerId);
        if (res.error) return reply(res);
        c.playerId = null;
        send(ws, { type: 'left', clientActionId: msg.clientActionId });
        return broadcast();
      }

      case 'reclaimSeat': {
        const res = session.requestReclaim(msg.playerId);
        if (res.error) return reply(res);
        c.reclaimId = res.request.id;
        reply(res);
        return broadcast();
      }

      case 'chat': {
        // Private message to one player, or to everyone who has joined. Not a game move: no version check, no broadcast.
        if (!c.playerId) return reply({ error: { code: 'NOT_JOINED', message: 'Join first.' } });
        const res = chat.send({ from: c.playerId, to: msg.to, text: msg.text, seats: session.state.seats, clientActionId: msg.clientActionId });
        if (res.error) return reply(res);
        reply(res);
        if (res.duplicate) return undefined;
        for (const [other, oc] of clients) {
          if (!oc.admin && oc.playerId && (res.message.to === EVERYONE || oc.playerId === res.message.to || oc.playerId === res.message.from)) send(other, { type: 'chat', message: res.message });
        }
        return undefined;
      }

      case 'adminAuth': {
        const ok = typeof msg.pin === 'string' && msg.pin.length === adminPin.length
          && crypto.timingSafeEqual(Buffer.from(msg.pin), Buffer.from(adminPin));
        if (!ok) {
          c.badPins = (c.badPins || 0) + 1;
          if (c.badPins > 10) ws.close(4001, 'too many tries');
          return reply({ error: { code: 'BAD_PIN', message: 'Wrong PIN.' } });
        }
        c.admin = true;
        c.playerId = null;
        send(ws, { type: 'adminOk' });
        return send(ws, { type: 'state', state: viewFor(c) });
      }

      default:
        break;
    }

    if (ADMIN_OPS.has(msg.type)) {
      if (!c.admin) return reply({ error: { code: 'NOT_ADMIN', message: 'Admin only.' } });
      let res;
      switch (msg.type) {
        case 'setRules': res = session.setRules(msg); break;
        case 'setTheme': res = session.setTheme(msg.theme); break;
        case 'pickGame': res = session.pickGame(msg.game ?? null); break;
        case 'setSeats': res = session.setSeats(msg.order); break;
        case 'startGame': res = session.startGame(); break;
        case 'resolvePrompt': res = session.resolvePrompt(msg.playerId); break;
        case 'skipTurn': res = session.skipTurn(); break;
        case 'kickPlayer': res = session.kickPlayer(msg.playerId); break;
        case 'undo': res = session.undo(); break;
        case 'loadSave': res = session.loadSnapshot(msg.version); break;
        case 'resetGame': res = session.resetGame(); break;
        case 'addBot': res = session.addBot(BOT_NAMES); break;
        case 'denyReclaim': res = session.denyReclaim(msg.requestId); break;
        case 'approveReclaim': {
          res = session.approveReclaim(msg.requestId);
          if (!res.error) {
            for (const [other, oc] of clients) {
              if (oc.reclaimId === msg.requestId) {
                oc.reclaimId = null;
                bindPlayer(other, res.playerId); // closes any old socket for that seat
                send(other, { type: 'joined', playerId: res.playerId, token: res.token });
              }
            }
          }
          break;
        }
        default: break;
      }
      reply(res);
      if (res.revoked) closeRevoked(res.revoked);
      if (!res.error) log(`admin: ${msg.type}`);
      return broadcast(res.events || []);
    }

    // Game intents.
    if (!c.playerId) return reply({ error: { code: 'NOT_JOINED', message: 'Join the game first.' } });
    const res = session.intent(c.playerId, msg);
    reply(res);
    if (res.error) {
      // A stale client gets a fresh view so it can try again.
      if (res.error.code === 'STALE_VERSION') send(ws, { type: 'state', state: viewFor(c) });
      return undefined;
    }
    return broadcast(res.events || []);
  }

  wss.on('connection', (ws) => {
    ws.isAlive = true;
    ws.on('pong', () => { ws.isAlive = true; });
    clients.set(ws, { playerId: null, admin: false, reclaimId: null });
    // Full snapshot on every connect (the client replaces its state wholesale).
    send(ws, { type: 'state', state: viewFor(clients.get(ws)) });

    ws.on('message', (raw) => {
      ws.isAlive = true;
      let msg;
      try { msg = JSON.parse(raw); } catch { return send(ws, { type: 'error', code: 'BAD_JSON', message: 'Message was not JSON.' }); }
      if (!msg || typeof msg !== 'object' || Array.isArray(msg) || typeof msg.type !== 'string') {
        return send(ws, { type: 'error', code: 'BAD_MESSAGE', message: 'Bad message.' });
      }
      try {
        handle(ws, msg);
      } catch (e) {
        console.error('handler error', e);
        send(ws, { type: 'error', code: 'SERVER_ERROR', message: 'Something went wrong on the server.', clientActionId: msg.clientActionId });
      }
    });

    ws.on('close', () => {
      const c = clients.get(ws);
      clients.delete(ws);
      if (c && c.reclaimId) session.denyReclaim(c.reclaimId);
      if (c && (c.playerId || c.reclaimId)) broadcast();
    });
  });

  // Server heartbeat: ping every pingMs; terminate sockets that missed the last pong.
  // A disconnect is not a forfeit: the seat stays and the player shows as disconnected.
  const pingTimer = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.isAlive) { ws.terminate(); continue; }
      ws.isAlive = false;
      ws.ping();
    }
  }, pingMs);

  let boundPort = null;
  let mdns = null;
  let mdnsOk = false;
  /** http://catan.local:PORT/ while the name responder runs, else null. */
  function localUrl() {
    return mdns && mdnsOk ? `http://${mdns.hostname}:${boundPort}/` : null;
  }
  function joinUrls() {
    const p = boundPort;
    const pub = publicUrl ? [publicUrl.replace(/\/?$/, '/')] : [];
    const local = localUrl() ? [localUrl()] : [];
    return [...pub, ...local, ...lanAddresses().map((a) => `http://${a.address}:${p}/`), `http://localhost:${p}/`];
  }

  const ready = new Promise((resolve) => {
    server.listen(port, host, async () => {
      boundPort = server.address().port;
      if (mdnsName) {
        mdns = startMdns({ name: mdnsName, log, ...(mdnsPort !== undefined ? { port: mdnsPort } : {}) });
        mdnsOk = (await mdns.ready).ok;
      }
      log(`Server listening on ${host}:${boundPort} (Node ${process.version}), game version ${VERSION}`);
      log('Join URLs:');
      for (const u of joinUrls()) log(`  ${u}`);
      if (localUrl()) log(`Phones on the hotspot can bookmark ${localUrl()} (it stays the same when the IP address changes).`);
      log(`Admin page: http://localhost:${boundPort}/admin   PIN: ${adminPin}`);
      if (store) log(`Saves: ${store.dir}${session.state.game ? ' (resumed a game in progress)' : ''}`);
      resolve(boundPort);
    });
  });

  async function close() {
    if (mdns) await mdns.close();
    clearTimeout(botTimer);
    clearInterval(pingTimer);
    for (const ws of wss.clients) ws.terminate();
    await new Promise((r) => wss.close(r));
    await new Promise((r) => server.close(r));
  }

  return { server, ready, close, session, adminPin };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const name = process.env.MDNS_NAME === undefined ? 'catan' : process.env.MDNS_NAME;
  const { close } = startServer({ mdnsName: name && name !== 'off' ? name : null });
  const stop = () => close().then(() => process.exit(0));
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}
