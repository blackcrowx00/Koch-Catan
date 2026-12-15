// catan.local: the server answers multicast DNS (Bonjour) questions for its name, so phones
// can join at http://catan.local:3000 whatever IP address the hotspot gave the host.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import dgram from 'node:dgram';
import { encodeName, decodeName, parseQuestions, buildAnswer, pickAddress, startMdns, TYPE_A } from '../server/mdns.js';

/** A query for name/type, like an iPhone sends (or a one-shot "legacy" query with an id). */
function query(name, type = TYPE_A, { id = 0, unicast = false } = {}) {
  const header = Buffer.alloc(12);
  header.writeUInt16BE(id, 0);
  header.writeUInt16BE(1, 4); // one question
  const tail = Buffer.alloc(4);
  tail.writeUInt16BE(type, 0);
  tail.writeUInt16BE(unicast ? 0x8001 : 1, 2);
  return Buffer.concat([header, encodeName(name), tail]);
}

/** The A records in a response: [{ name, address, ttl }]. */
function answers(buf) {
  const count = buf.readUInt16BE(6);
  let off = 12;
  for (let q = buf.readUInt16BE(4); q > 0; q--) off = decodeName(buf, off).next + 4;
  const out = [];
  for (let i = 0; i < count; i++) {
    const { name, next } = decodeName(buf, off);
    const type = buf.readUInt16BE(next);
    const ttl = buf.readUInt32BE(next + 4);
    const len = buf.readUInt16BE(next + 8);
    if (type === TYPE_A) out.push({ name, ttl, address: [...buf.subarray(next + 10, next + 10 + len)].join('.') });
    off = next + 10 + len;
  }
  return out;
}

test('names encode and decode, including compression pointers', () => {
  const name = encodeName('catan.local');
  assert.deepEqual([...name], [5, ...Buffer.from('catan'), 5, ...Buffer.from('local'), 0]);
  assert.equal(decodeName(name, 0).name, 'catan.local');
  // "x" + pointer back to "local" at offset 6
  const buf = Buffer.concat([name, Buffer.from([1, 120, 0xc0, 6])]);
  assert.deepEqual(decodeName(buf, name.length), { name: 'x.local', next: name.length + 4 });
});

test('questions are read from queries only; the unicast-response bit is reported', () => {
  const qs = parseQuestions(query('Catan.Local', TYPE_A, { unicast: true }));
  assert.deepEqual(qs, [{ name: 'catan.local', type: TYPE_A, unicast: true }]);
  const response = buildAnswer({ name: 'catan.local', address: '10.0.0.5' });
  assert.deepEqual(parseQuestions(response), [], 'responses are not questions');
  assert.deepEqual(parseQuestions(Buffer.from([1, 2, 3])), [], 'garbage is ignored');
});

test('an answer carries one A record with the address and a 2-minute lifetime', () => {
  const buf = buildAnswer({ name: 'catan.local', address: '192.168.43.74' });
  assert.equal(buf.readUInt16BE(2) & 0x8400, 0x8400, 'response, authoritative');
  assert.deepEqual(answers(buf), [{ name: 'catan.local', ttl: 120, address: '192.168.43.74' }]);
});

test('the address offered is the one on the same network as the asking phone', () => {
  const addrs = [
    { address: '10.1.2.3', netmask: '255.255.255.0' },
    { address: '192.168.43.74', netmask: '255.255.255.0' },
  ];
  assert.equal(pickAddress(addrs, '192.168.43.20'), '192.168.43.74');
  assert.equal(pickAddress(addrs, '10.1.2.200'), '10.1.2.3');
  assert.equal(pickAddress(addrs, '172.16.0.1'), '10.1.2.3', 'otherwise the first address');
  assert.equal(pickAddress([], '1.2.3.4'), null);
});

async function withResponder(fn) {
  const addrs = [{ address: '192.168.43.74', netmask: '255.255.255.0' }];
  const mdns = startMdns({ name: 'catan', port: 0, bindAddress: '127.0.0.1', multicast: false, addresses: () => addrs, log: () => {} });
  const status = await mdns.ready;
  assert.equal(status.ok, true);
  const client = dgram.createSocket('udp4');
  await new Promise((r) => client.bind(0, '127.0.0.1', r));
  const ask = (buf, waitMs = 300) => new Promise((resolve) => {
    const timer = setTimeout(() => { client.removeAllListeners('message'); resolve(null); }, waitMs);
    client.once('message', (msg) => { clearTimeout(timer); resolve(msg); });
    client.send(buf, mdns.port, '127.0.0.1');
  });
  try { await fn({ ask, mdns, addrs }); } finally { client.close(); await mdns.close(); }
}

test('a phone asking for catan.local gets the host address; other names get nothing', async () => {
  await withResponder(async ({ ask, addrs }) => {
    const reply = await ask(query('catan.local', TYPE_A, { id: 4242 }));
    assert.ok(reply, 'no answer');
    assert.equal(reply.readUInt16BE(0), 4242, 'a one-shot query gets its id back');
    assert.deepEqual(answers(reply).map((a) => a.address), ['192.168.43.74']);
    assert.equal(await ask(query('other.local')), null);
    assert.equal(await ask(query('catan.local', 28 /* AAAA */)), null, 'no IPv6 address to offer');
    // The hotspot handed out a new address: the next answer follows it.
    addrs[0] = { address: '192.168.43.34', netmask: '255.255.255.0' };
    assert.deepEqual(answers(await ask(query('CATAN.local', 255 /* ANY */))).map((a) => a.address), ['192.168.43.34']);
  });
});

test('if the port is taken, the responder reports it instead of crashing', async () => {
  const holder = dgram.createSocket('udp4');
  await new Promise((r) => holder.bind(0, '127.0.0.1', r));
  const mdns = startMdns({ port: holder.address().port, bindAddress: '127.0.0.1', multicast: false, reuseAddr: false, log: () => {} });
  const status = await mdns.ready;
  assert.equal(status.ok, false);
  assert.match(status.error, /EADDRINUSE/);
  await mdns.close();
  holder.close();
});
