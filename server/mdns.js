// catan.local: a tiny multicast DNS (Bonjour) responder, so phones can join at
// http://catan.local:3000 whatever IP address the hotspot hands the host that day.
// iPhones look up ".local" names this way with no internet. It answers only A
// (IPv4 address) questions for its own name. Node's built-in UDP; no dependency.
// If the port can't be opened (Android may block it), the game runs as before on the IP address.
import dgram from 'node:dgram';
import os from 'node:os';

export const TYPE_A = 1;
const TYPE_ANY = 255;
const CLASS_IN = 1;
const CACHE_FLUSH = 0x8000;
const MDNS_PORT = 5353;
const MDNS_GROUP = '224.0.0.251';

/** "catan.local" -> DNS wire format (length-prefixed labels, ending in 0). */
export function encodeName(name) {
  const parts = name.split('.').filter(Boolean).map((label) => {
    const b = Buffer.from(label, 'utf8');
    return Buffer.concat([Buffer.from([b.length]), b]);
  });
  return Buffer.concat([...parts, Buffer.from([0])]);
}

/** Read a name at offset (following compression pointers). Returns { name, next } (lower case). */
export function decodeName(buf, offset) {
  const labels = [];
  let off = offset;
  let next = null;
  for (let hops = 0; hops < 32; hops++) {
    const len = buf[off];
    if (len === undefined) throw new Error('truncated name');
    if (len === 0) { off += 1; break; }
    if ((len & 0xc0) === 0xc0) {
      if (next === null) next = off + 2;
      off = ((len & 0x3f) << 8) | buf[off + 1];
      continue;
    }
    labels.push(buf.toString('utf8', off + 1, off + 1 + len).toLowerCase());
    off += 1 + len;
  }
  return { name: labels.join('.'), next: next === null ? off : next };
}

/** Questions in a query: [{ name, type, unicast }]. Responses and garbage give []. */
export function parseQuestions(buf) {
  try {
    if (buf.length < 12 || (buf.readUInt16BE(2) & 0x8000)) return [];
    const out = [];
    let off = 12;
    for (let i = buf.readUInt16BE(4); i > 0; i--) {
      const { name, next } = decodeName(buf, off);
      const type = buf.readUInt16BE(next);
      const qclass = buf.readUInt16BE(next + 2);
      out.push({ name, type, unicast: Boolean(qclass & 0x8000) });
      off = next + 4;
    }
    return out;
  } catch {
    return [];
  }
}

/**
 * A response with one A record. With `question` (a one-shot query from a port other than
 * 5353) it echoes the id and question, as such askers expect.
 */
export function buildAnswer({ name, address, ttl = 120, id = 0, question = false }) {
  const header = Buffer.alloc(12);
  header.writeUInt16BE(id, 0);
  header.writeUInt16BE(0x8400, 2); // response, authoritative
  header.writeUInt16BE(question ? 1 : 0, 4);
  header.writeUInt16BE(1, 6);
  const nm = encodeName(name);
  const q = question ? Buffer.concat([nm, Buffer.from([0, TYPE_A, 0, CLASS_IN])]) : Buffer.alloc(0);
  const rr = Buffer.alloc(14);
  rr.writeUInt16BE(TYPE_A, 0);
  rr.writeUInt16BE(CACHE_FLUSH | CLASS_IN, 2);
  rr.writeUInt32BE(ttl, 4);
  rr.writeUInt16BE(4, 8);
  address.split('.').forEach((n, i) => rr.writeUInt8(Number(n), 10 + i));
  return Buffer.concat([header, q, nm, rr]);
}

const toInt = (ip) => ip.split('.').reduce((n, x) => ((n << 8) | Number(x)) >>> 0, 0);

/** The host address on the same network as `remote`, else the first one, else null. */
export function pickAddress(addrs, remote) {
  if (!addrs.length) return null;
  const r = toInt(remote);
  const same = addrs.find((a) => {
    const m = toInt(a.netmask || '255.255.255.0');
    return ((toInt(a.address) & m) >>> 0) === ((r & m) >>> 0);
  });
  return (same || addrs[0]).address;
}

/** IPv4 addresses phones could reach, with netmasks. */
export function hostAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal) out.push({ address: a.address, netmask: a.netmask });
  }
  return out;
}

/**
 * Answer "<name>.local" questions. Returns { ready, close, hostname, port }; `ready` resolves to
 * { ok: true } or { ok: false, error } and never rejects.
 */
export function startMdns({
  name = 'catan',
  port = MDNS_PORT,
  bindAddress = '0.0.0.0',
  multicast = true,
  reuseAddr = true,
  addresses = hostAddresses,
  checkMs = 10_000,
  log = console.log,
} = {}) {
  const hostname = `${name.toLowerCase()}.local`;
  const socket = dgram.createSocket({ type: 'udp4', reuseAddr });
  const joined = new Set();
  let timer = null;
  let closed = false;
  const api = { hostname, port, ready: null, close };

  function send(buf, to, toPort) {
    if (!closed) socket.send(buf, toPort, to, () => {});
  }

  /** Join the multicast group on every address, and tell the network where we are. */
  function refresh(force = false) {
    if (!multicast || closed) return;
    const now = addresses();
    const key = now.map((a) => a.address).sort().join(',');
    if (!force && key === refresh.last) return;
    refresh.last = key;
    for (const a of now) {
      if (!joined.has(a.address)) {
        try { socket.addMembership(MDNS_GROUP, a.address); joined.add(a.address); } catch { /* not ready yet */ }
      }
      try {
        socket.setMulticastInterface(a.address);
        send(buildAnswer({ name: hostname, address: a.address }), MDNS_GROUP, MDNS_PORT);
      } catch { /* interface went away */ }
    }
  }

  socket.on('message', (msg, rinfo) => {
    const wanted = parseQuestions(msg).filter((q) => q.name === hostname && (q.type === TYPE_A || q.type === TYPE_ANY));
    if (!wanted.length) return;
    const address = pickAddress(addresses(), rinfo.address);
    if (!address) return;
    const oneShot = rinfo.port !== MDNS_PORT;
    if (oneShot || wanted.some((q) => q.unicast) || !multicast) {
      send(buildAnswer({ name: hostname, address, id: oneShot ? msg.readUInt16BE(0) : 0, question: oneShot }), rinfo.address, rinfo.port);
    } else {
      send(buildAnswer({ name: hostname, address }), MDNS_GROUP, MDNS_PORT);
    }
  });

  api.ready = new Promise((resolve) => {
    socket.once('error', (e) => {
      log(`catan.local is off (${e.code || e.message}); phones join by the IP address instead.`);
      closed = true;
      try { socket.close(); } catch { /* already closed */ }
      resolve({ ok: false, error: e.code || e.message });
    });
    socket.bind({ port, address: bindAddress }, () => {
      api.port = socket.address().port;
      socket.on('error', () => {}); // later send errors (network changes) are not fatal
      if (multicast) {
        try { socket.setMulticastTTL(255); socket.setMulticastLoopback(true); } catch { /* best effort */ }
        refresh(true);
        setTimeout(() => refresh(true), 1000); // announce twice, as the standard suggests
        timer = setInterval(() => refresh(), checkMs);
      }
      resolve({ ok: true });
    });
  });

  async function close() {
    clearInterval(timer);
    if (closed) return;
    closed = true;
    await new Promise((r) => socket.close(r));
  }

  return api;
}
