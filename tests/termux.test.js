// Game-day shortcuts on the host phone (termux/): one-time setup, then Start and Stop.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { wsClient } from './helpers.js';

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

test('setup installs the Start, Stop and Update Catan shortcuts and remembers the folder and PIN', HOST_ONLY, () => {
  const { home, res } = setup({ CATAN_PIN: '4826' });
  assert.equal(res.status, 0, res.stderr);
  assert.equal(fs.readFileSync(path.join(home, '.catan/game-dir'), 'utf8').trim(), root);
  assert.equal(fs.readFileSync(path.join(home, '.catan/pin'), 'utf8').trim(), '4826');
  for (const f of ['.shortcuts/Start Catan', '.shortcuts/Update Catan', '.shortcuts/tasks/Stop Catan']) {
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

// --- Update Catan -----------------------------------------------------------
// A phone with this build installed, and a stand-in for GitHub that serves a build with another version.
const VERSION_FILE = 'shared/version.js';
const PARTS = ['server', 'shared', 'client', 'property-game', 'termux', 'package.json', 'package-lock.json'];
function build(dir, version) {
  fs.mkdirSync(dir, { recursive: true });
  for (const f of PARTS) fs.cpSync(path.join(root, f), path.join(dir, f), { recursive: true });
  fs.writeFileSync(path.join(dir, VERSION_FILE), `export const VERSION = '${version}';\n`);
}
async function phone(newVersion, change = () => {}) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'catan-home-'));
  const old = path.join(home, 'Koch-Catan-main');
  build(old, '2026-01-01.1');
  fs.symlinkSync(path.join(root, 'node_modules'), path.join(old, 'node_modules'));
  fs.mkdirSync(path.join(old, 'saves/snapshots'), { recursive: true });
  fs.writeFileSync(path.join(old, 'saves/note.json'), '"our game"');
  spawnSync('bash', [path.join(old, 'termux/setup.sh')], { env: { ...process.env, HOME: home, CATAN_PIN: '4826' } });
  const src = path.join(home, 'src');
  build(path.join(src, 'Koch-Catan-main'), newVersion);
  change(path.join(src, 'Koch-Catan-main'));
  const tar = spawnSync('tar', ['-cz', '-C', src, 'Koch-Catan-main'], { maxBuffer: 1 << 28 }).stdout;
  fs.rmSync(src, { recursive: true });
  const site = http.createServer((req, res) => { if (req.url === '/main') res.end(tar); else { res.statusCode = 404; res.end(); } });
  await new Promise((r) => site.listen(0, '127.0.0.1', r));
  // npm needs the internet; this one uses the packages already here.
  const bin = path.join(home, 'bin');
  fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, 'npm'), `#!/usr/bin/env bash\nln -s '${path.join(root, 'node_modules')}' node_modules\n`, { mode: 0o755 });
  const env = {
    ...process.env, HOME: home, PATH: `${bin}:${process.env.PATH}`, MDNS_NAME: 'off',
    CATAN_URL: `http://127.0.0.1:${site.address().port}/main`, CATAN_TEST_PORT: String(await freePort()),
  };
  delete env.SAVE_DIR;
  const update = (extra = {}) => new Promise((resolve) => {
    const p = spawn('bash', [path.join(home, '.shortcuts/Update Catan')], { env: { ...env, ...extra } });
    let out = '';
    for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { out += d; });
    p.stdin.end('\n');
    p.on('close', (code) => resolve({ code, out }));
  });
  const conf = (f) => fs.readFileSync(path.join(home, '.catan', f), 'utf8').trim();
  return { home, old, env, update, conf, done: () => { site.close(); fs.rmSync(home, { recursive: true, force: true }); } };
}

test('Update Catan installs the newest build, stops the running game, and keeps the PIN and saves', HOST_ONLY, async () => {
  const p = await phone('2026-02-02.1');
  const port = await freePort();
  const start = spawn('bash', [path.join(p.home, '.shortcuts/Start Catan')], { env: { ...p.env, PORT: String(port) }, stdio: 'ignore' });
  try {
    // Left by two earlier updates, and by hand: only the older update goes.
    for (const [d, marked] of [['Catan-2025-01-01.1', true], ['Catan-by-hand', false]]) {
      fs.mkdirSync(path.join(p.home, d));
      if (marked) fs.writeFileSync(path.join(p.home, d, '.installed-by-update'), '');
    }
    assert.ok(await waitFor(() => healthy(port)), 'server did not start');
    const c = wsClient(`ws://127.0.0.1:${port}/ws`);
    await c.opened;
    c.send('join', { name: 'Ann' });
    await c.until((x) => x.you?.name === 'Ann');
    const { code, out } = await p.update();
    assert.equal(code, 0, out);
    assert.match(out, /Your version: 2026-01-01\.1[^]*Updated to 2026-02-02\.1/);
    assert.equal(await healthy(port), false);
    const dir = path.join(p.home, 'Catan-2026-02-02.1');
    assert.equal(p.conf('game-dir'), dir);
    assert.equal(p.conf('pin'), '4826');
    assert.equal(fs.readFileSync(path.join(dir, 'saves/note.json'), 'utf8'), '"our game"');
    assert.ok(fs.existsSync(path.join(dir, 'saves/state.json')), 'the running game was saved and copied');
    assert.ok(fs.existsSync(path.join(p.old, 'server/index.js')), 'the last version is kept');
    assert.ok(!fs.existsSync(path.join(p.home, 'Catan-2025-01-01.1')));
    assert.ok(fs.existsSync(path.join(p.home, 'Catan-by-hand')));
    assert.ok(!fs.existsSync(path.join(p.home, '.catan/update')));
    // A second tap has nothing to do.
    assert.match((await p.update()).out, /already have the newest version \(2026-02-02\.1\)/);
    assert.equal(p.conf('game-dir'), dir);
  } finally {
    start.kill();
    p.done();
  }
});

test('Update Catan changes nothing when the update fails, and the game keeps running', HOST_ONLY, async () => {
  const p = await phone('2026-02-02.1', (dir) => fs.writeFileSync(path.join(dir, 'server/index.js'), 'throw new Error("broken build");'));
  const port = await freePort();
  const start = spawn('bash', [path.join(p.home, '.shortcuts/Start Catan')], { env: { ...p.env, PORT: String(port) }, stdio: 'ignore' });
  try {
    assert.ok(await waitFor(() => healthy(port)), 'server did not start');
    const noNpm = path.join(p.home, 'no-npm');
    fs.mkdirSync(noNpm);
    fs.writeFileSync(path.join(noNpm, 'npm'), '#!/usr/bin/env bash\nexit 1\n', { mode: 0o755 });
    for (const [extra, why] of [
      [{ CATAN_URL: 'http://127.0.0.1:1/main' }, /couldn't reach GitHub/],
      [{ CATAN_URL: p.env.CATAN_URL.replace('main', 'gone') }, /couldn't reach GitHub/],
      [{ PATH: `${noNpm}:${process.env.PATH}` }, /install didn't finish/],
      [{}, /new version didn't start/],
    ]) {
      const { code, out } = await p.update(extra);
      assert.equal(code, 1, out);
      assert.match(out, why);
      assert.match(out, /You still have version 2026-01-01\.1/);
      assert.equal(p.conf('game-dir'), p.old);
      assert.ok(await healthy(port), 'the game was stopped');
      assert.ok(!fs.existsSync(path.join(p.home, 'Catan-2026-02-02.1')));
    }
  } finally {
    start.kill();
    p.done();
  }
});
