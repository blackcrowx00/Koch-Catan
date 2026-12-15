// Game-day shortcuts on the host phone (termux/): one-time setup, then Start and Stop.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// These check the Pixel's bash scripts (termux/), so they run on Linux and Android hosts,
// where the scripts are used, and are skipped on a Windows PC, which has no bash.
const HOST_ONLY = process.platform === 'win32' ? { skip: 'Pixel/Linux shell scripts; not used on Windows' } : {};

function setup(env = {}) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'catan-home-'));
  const res = spawnSync('bash', [path.join(root, 'termux/setup.sh')], { env: { ...process.env, HOME: home, ...env }, encoding: 'utf8', input: '' });
  return { home, res };
}

const freePort = () => new Promise((resolve) => {
  const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
});

async function waitFor(fn, ms = 8000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn()) return true;
    await new Promise((r) => setTimeout(r, 150));
  }
  return false;
}

const healthy = (port) => fetch(`http://127.0.0.1:${port}/health`).then((r) => r.ok, () => false);

test('setup installs Start Catan and Stop Catan shortcuts and remembers the folder and PIN', HOST_ONLY, () => {
  const { home, res } = setup({ CATAN_PIN: '4826' });
  assert.equal(res.status, 0, res.stderr);
  assert.equal(fs.readFileSync(path.join(home, '.catan/game-dir'), 'utf8').trim(), root);
  assert.equal(fs.readFileSync(path.join(home, '.catan/pin'), 'utf8').trim(), '4826');
  for (const f of ['.shortcuts/Start Catan', '.shortcuts/tasks/Stop Catan']) {
    const st = fs.statSync(path.join(home, f));
    assert.ok(st.mode & 0o100, `${f} is not executable`);
  }
  // Running it again keeps the PIN.
  const again = spawnSync('bash', [path.join(root, 'termux/setup.sh')], { env: { ...process.env, HOME: home }, encoding: 'utf8', input: '' });
  assert.equal(again.status, 0);
  assert.match(again.stdout, /Keeping your admin PIN \(4826\)/);
});

test('setup refuses a PIN that is not 4-8 digits', HOST_ONLY, () => {
  const { res } = setup({ CATAN_PIN: '12ab' });
  assert.notEqual(res.status, 0);
  assert.match(res.stdout, /4 to 8 digits/);
});

test('Start Catan starts the server once; Stop Catan stops it', HOST_ONLY, async () => {
  const { home } = setup({ CATAN_PIN: '4826' });
  const port = await freePort();
  const env = { ...process.env, HOME: home, PORT: String(port), MDNS_NAME: 'off', SAVE_DIR: path.join(home, 'saves') };
  const start = spawn('bash', [path.join(home, '.shortcuts/Start Catan')], { env, stdio: 'ignore' });
  try {
    assert.ok(await waitFor(() => healthy(port)), 'server did not start');
    assert.equal(fs.readFileSync(path.join(home, '.catan/server.pid'), 'utf8').trim(), String(start.pid));
    // A second tap doesn't start another server.
    const second = spawnSync('bash', [path.join(home, '.shortcuts/Start Catan')], { env, encoding: 'utf8' });
    assert.match(second.stdout, /already running/);
    const stop = spawnSync('bash', [path.join(home, '.shortcuts/tasks/Stop Catan')], { env, encoding: 'utf8' });
    assert.match(stop.stdout, /Catan stopped/);
    assert.ok(await waitFor(async () => !(await healthy(port))), 'server did not stop');
    assert.ok(!fs.existsSync(path.join(home, '.catan/server.pid')));
  } finally {
    start.kill();
  }
});

test('Start Catan opens the admin page only once the server answers (no stale offline copy)', HOST_ONLY, async () => {
  const { home } = setup({ CATAN_PIN: '4826' });
  const port = await freePort();
  // A stand-in for termux-open-url that records whether the server was up when it was called.
  const bin = path.join(home, 'bin');
  fs.mkdirSync(bin);
  const seen = path.join(home, 'opened.txt');
  fs.writeFileSync(path.join(bin, 'termux-open-url'), `#!/usr/bin/env bash
node -e "fetch('http://127.0.0.1:${port}/health').then((r) => require('fs').writeFileSync('${seen}', (r.ok ? 'up ' : 'down ') + process.argv[1]), () => require('fs').writeFileSync('${seen}', 'down'))" "$1"
`, { mode: 0o755 });
  const env = { ...process.env, HOME: home, PORT: String(port), MDNS_NAME: 'off', SAVE_DIR: path.join(home, 'saves'), PATH: `${bin}:${process.env.PATH}` };
  const start = spawn('bash', [path.join(home, '.shortcuts/Start Catan')], { env, stdio: 'ignore' });
  try {
    assert.ok(await waitFor(() => fs.existsSync(seen), 20000), 'admin page never opened');
    await waitFor(() => fs.readFileSync(seen, 'utf8').length > 4, 3000);
    assert.equal(fs.readFileSync(seen, 'utf8'), `up http://127.0.0.1:${port}/admin`);
  } finally {
    spawnSync('bash', [path.join(home, '.shortcuts/tasks/Stop Catan')], { env });
    start.kill();
  }
});
