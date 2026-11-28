// Phase 0 hello-world server: HTTP + WebSocket on one port.
// Purpose: prove the host phone (Pixel 2 in Termux, or the Pi) can serve
// 4+ iPhones over its hotspot with no internet. Not part of the game.
//
//   npm start                 (PORT defaults to 3000, listens on 0.0.0.0)
//   PORT=8080 npm start
//
// Pages: /  (phones)   /status  (host dashboard)   /health   /stats (JSON)

import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

const here = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(here, 'public');

const PAGES = {
  '/': 'index.html',
  '/index.html': 'index.html',
  '/status': 'status.html',
  '/status.html': 'status.html',
};

/** IPv4 addresses that phones could reach (skips loopback). */
export function lanAddresses() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family === 'IPv4' && !a.internal) out.push({ iface: name, address: a.address });
    }
  }
  return out;
}

export function startServer({
  port = Number(process.env.PORT) || 3000,
  host = '0.0.0.0',
  pingMs = 30_000,
  addressCheckMs = 15_000,
  logDir = path.join(here, 'logs'),
  quiet = false,
} = {}) {
  const startedAt = Date.now();
  fs.mkdirSync(logDir, { recursive: true });
  const logFile = path.join(logDir, `phase0-${new Date(startedAt).toISOString().replace(/[:.]/g, '-')}.log`);

  function log(line) {
    const stamped = `${new Date().toISOString()} ${line}`;
    fs.appendFileSync(logFile, stamped + '\n');
    if (!quiet) console.log(stamped);
  }

  // deviceId -> { name, connected, connects, disconnects, msgsIn, firstSeen, lastSeen, ws }
  const devices = new Map();
  const addressHistory = [];
  let lastAddrKey = '';

  function checkAddresses(reason) {
    const addrs = lanAddresses();
    const key = addrs.map((a) => `${a.iface}=${a.address}`).sort().join(',');
    if (key !== lastAddrKey) {
      lastAddrKey = key;
      addressHistory.push({ at: Date.now(), reason, addrs });
      log(`ADDRESSES (${reason}): ${key || 'none'}`);
      fs.appendFileSync(path.join(logDir, 'addresses.log'), `${new Date().toISOString()} ${reason} ${key || 'none'}\n`);
    }
  }

  function stats() {
    return {
      startedAt,
      uptimeSec: Math.round((Date.now() - startedAt) / 1000),
      node: process.version,
      platform: `${os.platform()} ${os.release()}`,
      port: server.address()?.port,
      urls: lanAddresses().map((a) => `http://${a.address}:${server.address()?.port}/`),
      addressHistory,
      devices: [...devices.entries()].map(([id, d]) => ({
        id: id.slice(0, 8),
        name: d.name,
        connected: d.connected,
        connects: d.connects,
        disconnects: d.disconnects,
        msgsIn: d.msgsIn,
        firstSeen: d.firstSeen,
        lastSeen: d.lastSeen,
      })),
    };
  }

  function roster() {
    return [...devices.values()].map((d) => ({ name: d.name, connected: d.connected }));
  }

  function broadcast(msg) {
    const text = JSON.stringify(msg);
    for (const d of devices.values()) {
      if (d.ws && d.ws.readyState === d.ws.OPEN) d.ws.send(text);
    }
  }

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/health') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, uptimeSec: Math.round((Date.now() - startedAt) / 1000) }));
      return;
    }
    if (url.pathname === '/stats') {
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify(stats()));
      return;
    }
    const page = PAGES[url.pathname];
    if (page) {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      res.end(fs.readFileSync(path.join(publicDir, page)));
      return;
    }
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found');
  });

  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    ws.isAlive = true;
    ws.on('pong', () => { ws.isAlive = true; });
    const ip = req.socket.remoteAddress;
    let deviceId = null;

    ws.on('message', (raw) => {
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }
      ws.isAlive = true;

      if (msg.type === 'hello') {
        deviceId = String(msg.deviceId || '').slice(0, 64) || `anon-${ip}`;
        const name = String(msg.name || 'Phone').slice(0, 24);
        let d = devices.get(deviceId);
        if (!d) {
          d = { name, connected: false, connects: 0, disconnects: 0, msgsIn: 0, firstSeen: Date.now(), lastSeen: Date.now(), ws: null };
          devices.set(deviceId, d);
        }
        // One live socket per device: a new connection replaces the old one.
        if (d.ws && d.ws !== ws) {
          d.ws.replaced = true;
          d.ws.close(4000, 'replaced');
        }
        d.ws = ws;
        d.name = name;
        d.connected = true;
        d.connects += 1;
        d.lastSeen = Date.now();
        log(`CONNECT ${name} (${deviceId.slice(0, 8)}) from ${ip}, connect #${d.connects}`);
        ws.send(JSON.stringify({ type: 'welcome', serverTime: Date.now(), startedAt, connects: d.connects }));
        broadcast({ type: 'roster', devices: roster() });
        return;
      }

      if (!deviceId) return; // must say hello first
      const d = devices.get(deviceId);
      d.msgsIn += 1;
      d.lastSeen = Date.now();

      if (msg.type === 'ping') {
        ws.send(JSON.stringify({ type: 'pong', t: msg.t, serverTime: Date.now() }));
      } else if (msg.type === 'tick') {
        broadcast({ type: 'tick', from: d.name, n: Number(msg.n) || 0, serverTime: Date.now() });
      } else if (msg.type === 'chat') {
        const text = String(msg.text || '').slice(0, 200);
        if (text) {
          log(`CHAT ${d.name}: ${text}`);
          broadcast({ type: 'chat', from: d.name, text, serverTime: Date.now() });
        }
      } else if (msg.type === 'report') {
        // Client-side view of its own connection quality, logged for the write-up.
        log(`REPORT ${d.name}: ${JSON.stringify(msg.data).slice(0, 500)}`);
      }
    });

    ws.on('close', (code) => {
      if (!deviceId) return;
      const d = devices.get(deviceId);
      if (d && d.ws === ws) {
        d.ws = null;
        d.connected = false;
        d.disconnects += 1;
        log(`DISCONNECT ${d.name} (code ${code})`);
        broadcast({ type: 'roster', devices: roster() });
      }
    });
  });

  // Server heartbeat: ping every pingMs; terminate sockets that missed the last pong.
  const pingTimer = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.isAlive) { ws.terminate(); continue; }
      ws.isAlive = false;
      ws.ping();
    }
  }, pingMs);

  const addrTimer = setInterval(() => checkAddresses('changed'), addressCheckMs);

  const ready = new Promise((resolve) => {
    server.listen(port, host, () => {
      const p = server.address().port;
      log(`Phase 0 server on ${host}:${p}, Node ${process.version}, log ${logFile}`);
      checkAddresses('startup');
      const addrs = lanAddresses();
      if (!quiet) {
        console.log('\nJoin from a phone on the hotspot:');
        for (const a of addrs) console.log(`  http://${a.address}:${p}/    (${a.iface})`);
        if (!addrs.length) console.log('  (no network address yet: is the hotspot on?)');
        console.log(`Host dashboard: http://localhost:${p}/status\n`);
      }
      resolve(p);
    });
  });

  async function close() {
    clearInterval(pingTimer);
    clearInterval(addrTimer);
    for (const ws of wss.clients) ws.terminate();
    await new Promise((r) => wss.close(r));
    await new Promise((r) => server.close(r));
  }

  return { server, ready, close, stats };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { close } = startServer();
  const stop = () => close().then(() => process.exit(0));
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}
