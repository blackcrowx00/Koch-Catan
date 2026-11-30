// Generated island maps: Random Islands and Two Coasts (docs/RULES.md "Board rules", "Boats").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import base from '../../shared/boards/base.js';
import { generateRandomIslands } from '../../shared/boards/random-islands.js';
import { generateTwoCoasts, TWO_COASTS_ROWS } from '../../shared/boards/two-coasts.js';
import { landGroups, fromRows } from '../../shared/boards/generate.js';
import { createBoardState, getGeometry, hexNeighbors, hexNumbers, isLand } from '../../shared/board.js';
import { createRng } from '../../shared/rng.js';
import { createGame } from '../../shared/engine.js';
import { runGame } from '../sim/run.js';
import { players } from './helpers.js';

const red = (n) => n === 6 || n === 8;
const count = (xs) => xs.reduce((m, x) => ((m[x] = (m[x] || 0) + 1), m), {});
const tokenKey = (h) => hexNumbers(h).join('/');

function checkNumbers(def) {
  const board = createBoardState(def);
  const byId = Object.fromEntries(board.hexes.map((h) => [h.id, h]));
  for (const h of board.hexes) {
    for (const nid of hexNeighbors(board, h)) {
      const a = hexNumbers(h), b = hexNumbers(byId[nid]);
      assert.ok(!a.some((x) => b.includes(x)), `${def.id}: ${h.id} and ${nid} share a number`);
      assert.ok(!(a.some(red) && b.some(red)), `${def.id}: 6/8 touching at ${h.id} and ${nid}`);
    }
  }
}

function checkPorts(def, expected) {
  const board = createBoardState(def);
  const geo = getGeometry(board);
  assert.equal(geo.ports.length, expected);
  const seen = new Set();
  for (const p of geo.ports) {
    assert.ok(p.outer, `${def.id}: port ${p.q},${p.r} ${p.side} faces land`);
    assert.ok(isLand(board.hexes.find((h) => h.q === p.q && h.r === p.r).terrain));
    for (const v of p.vertices) { assert.ok(!seen.has(v), `${def.id}: two ports share ${v}`); seen.add(v); }
  }
}

const groupsOf = (def) => landGroups(def.hexes.map((h) => ({ q: h.q, r: h.r, land: h.terrain !== 'sea' })));

// --- Random Islands -------------------------------------------------------------------

test('random islands: a main island and 2-3 small islands that never touch', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const def = generateRandomIslands(createRng(seed));
    assert.equal(def.hexes.length, 37);
    const sizes = groupsOf(def).map((g) => g.length).sort((a, b) => b - a);
    assert.deepEqual(sizes, [...def.islandSizes].sort((a, b) => b - a), `seed ${seed}`);
    assert.ok(sizes.length >= 3 && sizes.length <= 4);
    assert.ok(sizes[0] >= 10, 'main island');
  }
});

test('random islands: the classic terrain and number tokens; the desert is on the main island', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const def = generateRandomIslands(createRng(seed));
    const land = def.hexes.filter((h) => h.terrain !== 'sea');
    assert.deepEqual(count(land.map((h) => h.terrain)), count(base.hexes.map((h) => h.terrain)));
    assert.deepEqual(count(land.filter((h) => h.number != null).map(tokenKey)), count(base.hexes.filter((h) => h.number != null).map(tokenKey)));
    const main = groupsOf(def).sort((a, b) => b.length - a.length)[0];
    const desert = land.find((h) => h.terrain === 'desert');
    assert.ok(main.includes(`${desert.q},${desert.r}`), `seed ${seed}: desert not on the main island`);
  }
});

test('random islands: board number rules hold (no matching or 6/8 neighbours)', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const def = generateRandomIslands(createRng(seed));
    assert.deepEqual(def.relaxed, [], `seed ${seed} relaxed a rule`);
    checkNumbers(def);
  }
});

test('random islands: 9 ports facing the sea, none sharing a corner, one on every small island', () => {
  let covered = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const def = generateRandomIslands(createRng(seed));
    checkPorts(def, 9);
    const groups = groupsOf(def).sort((a, b) => b.length - a.length).slice(1);
    if (groups.every((g) => def.ports.some((p) => g.includes(`${p.q},${p.r}`)))) covered++;
  }
  assert.ok(covered >= 95, `small islands had ports in only ${covered}/100 boards`);
});

test('random islands: same seed, same map; boats on; chosen with board "random-islands"', () => {
  assert.deepEqual(generateRandomIslands(createRng(5)), generateRandomIslands(createRng(5)));
  assert.notDeepEqual(generateRandomIslands(createRng(5)).hexes, generateRandomIslands(createRng(6)).hexes);
  const g = createGame({ players: players(3), seed: 9, board: 'random-islands' });
  assert.equal(g.rules.boats, true);
  assert.equal(g.board.hexes.filter((h) => h.terrain !== 'sea').length, 19);
});

// --- Two Coasts ---------------------------------------------------------------------

test('two coasts: the table layout: 64 land hexes in a north coast, a middle island, and a south coast', () => {
  const groups = landGroups(fromRows(TWO_COASTS_ROWS)).map((g) => g.length).sort((a, b) => a - b);
  assert.deepEqual(groups, [5, 26, 33]);
  const def = generateTwoCoasts(createRng(1));
  assert.equal(def.hexes.length, 100);
  assert.equal(def.hexes.filter((h) => h.terrain !== 'sea').length, 64);
});

test('two coasts: the layout stays; terrain and numbers change from game to game', () => {
  const a = generateTwoCoasts(createRng(1));
  const b = generateTwoCoasts(createRng(2));
  const shape = (d) => d.hexes.map((h) => `${h.q},${h.r},${h.terrain === 'sea'}`).sort();
  assert.deepEqual(shape(a), shape(b));
  assert.notDeepEqual(a.hexes, b.hexes);
  assert.deepEqual(generateTwoCoasts(createRng(3)), generateTwoCoasts(createRng(3)));
});

test('two coasts: terrain mix and number tokens scaled up from the classic set; 2/12 shared', () => {
  const def = generateTwoCoasts(createRng(4));
  const land = def.hexes.filter((h) => h.terrain !== 'sea');
  assert.deepEqual(count(land.map((h) => h.terrain)), { wood: 13, sheep: 13, wheat: 13, brick: 11, ore: 11, desert: 3 });
  const toks = count(land.filter((h) => h.number != null).map(tokenKey));
  assert.equal(toks['2/12'], 3);
  assert.equal(toks['2'], undefined);
  assert.equal(Object.values(toks).reduce((a, b) => a + b, 0), 61);
});

test('two coasts: board number rules hold on every generated board', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const def = generateTwoCoasts(createRng(seed));
    assert.deepEqual(def.relaxed, [], `seed ${seed} relaxed a rule`);
    checkNumbers(def);
  }
});

test('two coasts: 11 ports facing the sea, none sharing a corner; robber starts on a desert', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const def = generateTwoCoasts(createRng(seed));
    checkPorts(def, 11);
    const board = createBoardState(def);
    assert.equal(board.hexes.find((h) => h.id === board.robberHex).terrain, 'desert');
  }
});

// --- playing on them -----------------------------------------------------------------

for (const board of ['random-islands', 'two-coasts']) {
  test(`${board}: games play to the end (simulator)`, () => {
    for (let seed = 1; seed <= 6; seed++) {
      const r = runGame(seed, { players: seed % 2 ? 3 : 4, board, rules: { modules: ['pot', 'walls'] } });
      assert.ok(r.ok, `seed ${seed}: ${r.reason}`);
    }
  });
}
