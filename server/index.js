// One Node service: static files + WebSocket on the same port.
//   npm start            PORT defaults to 3000, listens on 0.0.0.0
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { baseConfig } from '../shared/config.js';
import { makeStaticHandler } from './static.js';
import { lanAddresses } from './net.js';
import { createLobby, joinLobby, leaveLobby, setConnected, lobbyView } from './lobby.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function startServer({
  port = Number(process.env.PORT) || 3000,
  host = '0.0.0.0',
  quiet = false,
} = {}) {
  const startedAt = Date.now();
  const lobby = createLobby(baseConfig);
  const sockets = new Map(); // ws -> playerId | null
  const serveStatic = makeStaticHandler({
    clientDir: path.join(root, 'client'),
    sharedDir: path.join(root, 'shared'),
  });

  const server = http.createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost');
    if (pathname === '/health') {
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify({ ok: true, uptimeSec: Math.round((Date.now() - startedAt) / 1000) }));
      return;
    }
    if (serveStatic(req, res, pathname)) return;
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('Not found');
  });

  const wss = new WebSocketServer({ server, path: '/ws' });

  function send(ws, msg) {
    if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
  }
  function broadcastState() {
    for (const [ws, playerId] of sockets) send(ws, { type: 'state', state: lobbyView(lobby, playerId) });
  }
  function sendError(ws, code, message, clientActionId) {
    send(ws, { type: 'error', code, message, clientActionId });
  }

  wss.on('connection', (ws) => {
    sockets.set(ws, null);
    send(ws, { type: 'state', state: lobbyView(lobby, null) });

    ws.on('message', (raw) => {
      let msg;
      try { msg = JSON.parse(raw); } catch { return sendError(ws, 'BAD_JSON', 'Message was not JSON.'); }
      if (!msg || typeof msg !== 'object') return sendError(ws, 'BAD_MESSAGE', 'Bad message.');

      switch (msg.type) {
        case 'ping':
          return send(ws, { type: 'pong', t: msg.t });

        case 'join': {
          const result = joinLobby(lobby, { name: msg.name, token: msg.token });
          if (result.error) return sendError(ws, result.error.code, result.error.message, msg.clientActionId);
          const { player } = result;
          // One live socket per player: a new connection replaces the old one.
          for (const [other, id] of sockets) {
            if (other !== ws && id === player.id) {
              sockets.set(other, null);
              other.close(4000, 'replaced');
            }
          }
          sockets.set(ws, player.id);
          send(ws, { type: 'joined', playerId: player.id, token: player.token, clientActionId: msg.clientActionId });
          if (!quiet) console.log(`join: ${player.name} (${player.id})`);
          return broadcastState();
        }

        case 'leave': {
          const id = sockets.get(ws);
          if (!id) return sendError(ws, 'NOT_JOINED', 'You have not joined.', msg.clientActionId);
          leaveLobby(lobby, id);
          sockets.set(ws, null);
          send(ws, { type: 'left', clientActionId: msg.clientActionId });
          return broadcastState();
        }

        default:
          return sendError(ws, 'UNKNOWN_TYPE', `Unknown message type: ${msg.type}`, msg.clientActionId);
      }
    });

    ws.on('close', () => {
      const id = sockets.get(ws);
      sockets.delete(ws);
      if (id) {
        setConnected(lobby, id, false);
        broadcastState();
      }
    });
  });

  const ready = new Promise((resolve) => {
    server.listen(port, host, () => {
      const p = server.address().port;
      if (!quiet) {
        console.log(`Server listening on ${host}:${p} (Node ${process.version})`);
        console.log('Join URLs:');
        console.log(`  http://localhost:${p}/`);
        for (const a of lanAddresses()) console.log(`  http://${a.address}:${p}/   (${a.iface})`);
      }
      resolve(p);
    });
  });

  async function close() {
    for (const ws of wss.clients) ws.terminate();
    await new Promise((r) => wss.close(r));
    await new Promise((r) => server.close(r));
  }

  return { server, ready, close, lobby };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { close } = startServer();
  const stop = () => close().then(() => process.exit(0));
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}
