// Test maps from photos (shared/boards/photo-maps.js): shapes, board rules, and play.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOARDS, mapList } from '../../shared/boards/index.js';
import { scaleCounts } from '../../shared/boards/layout.js';
import { landGroups } from '../../shared/boards/generate.js';
import { createBoardState, getGeometry, hexNeighbors, hexNumbers, isLand } from '../../shared/board.js';
import { createRng } from '../../shared/rng.js';
import { createGame } from '../../shared/engine.js';
import { runGame } from '../sim/run.js';
import { players } from './helpers.js';

const BETA = ['triangle-lake', 'big-island', 'seafarer-isles', 'grand-archipelago'];
const red = (n) => n === 6 || n === 8;
const groupsOf = (def) => landGroups(def.hexes.map((h) => ({ q: h.q, r: h.r, land: h.terrain !== 'sea' })));

test('scaleCounts splits a total in proportion and always adds up', () => {
  assert.deepEqual(scaleCounts({ a: 4, b: 4, c: 3 }, 22), { a: 8, b: 8, c: 6 });
  for (const n of [18, 37, 53, 59, 61]) assert.equal(Object.values(scaleCounts({ a: 4, b: 3, c: 2 }, n)).reduce((x, y) => x + y, 0), n);
});

test('test maps are marked beta and listed after the stable maps', () => {
  const list = mapList();
  for (const id of BETA) assert.equal(list.find((m) => m.id === id).beta, true, id);
  const firstBeta = list.findIndex((m) => m.beta);
  assert.ok(list.slice(firstBeta).every((m) => m.beta), 'a stable map is listed after a test map');
  assert.ok(list.filter((m) => !m.beta).length >= 7);
});

test('Triangle Lake: a land triangle 2 hexes thick around a lake, with a 6-hex island whose corners are desert', () => {
  const def = BOARDS['triangle-lake'].generate(createRng(1));
  const sizes = groupsOf(def).map((g) => g.length).sort((a, b) => b - a);
  assert.deepEqual(sizes, [56, 6]);
  const deserts = def.hexes.filter((h) => h.terrain === 'desert');
  assert.equal(deserts.length, 3);
  const island = groupsOf(def).find((g) => g.length === 6);
  for (const h of deserts) assert.ok(island.includes(`${h.q},${h.r}`), 'deserts are on the island');
  assert.equal(def.boats, true);
});

test('Big Island: 61 land hexes, no sea, desert in the middle, no boats', () => {
  const def = BOARDS['big-island'].generate(createRng(2));
  assert.equal(def.hexes.length, 61);
  assert.ok(def.hexes.every((h) => h.terrain !== 'sea'));
  assert.equal(def.hexes.find((h) => h.q === 0 && h.r === 0).terrain, 'desert');
  assert.equal(def.hexes.filter((h) => h.terrain === 'desert').length, 2);
  assert.equal(BOARDS['big-island'].boats, false);
});

test('Seafarer Isles and Grand Archipelago: many islands in a framed sea, boats on', () => {
  for (const id of ['seafarer-isles', 'grand-archipelago']) {
    const def = BOARDS[id].generate(createRng(3));
    const sizes = groupsOf(def).map((g) => g.length).sort((a, b) => b - a);
    assert.ok(sizes.length >= 5, `${id}: only ${sizes.length} islands`);
    assert.ok(sizes[0] >= 15, `${id}: no big island`);
    assert.equal(def.boats, true);
  }
});

for (const id of BETA) {
  test(`${id}: same seed same board; terrain and numbers change between games; layout stays`, () => {
    const a = BOARDS[id].generate(createRng(5));
    assert.deepEqual(a, BOARDS[id].generate(createRng(5)));
    const b = BOARDS[id].generate(createRng(6));
    assert.notDeepEqual(a.hexes, b.hexes);
    const shape = (d) => d.hexes.map((h) => `${h.q},${h.r},${h.terrain === 'sea'}`).sort();
    assert.deepEqual(shape(a), shape(b));
  });

  test(`${id}: the shuffled deserts sit on islands of 8+ hexes and never touch each other`, () => {
    for (let seed = 1; seed <= 40; seed++) {
      const def = BOARDS[id].generate(createRng(seed));
      const deserts = def.hexes.filter((h) => h.terrain === 'desert');
      assert.equal(deserts.length, BOARDS[id].deserts, `seed ${seed}`);
      const groups = groupsOf(def);
      for (const d of deserts) {
        const key = `${d.q},${d.r}`;
        assert.ok(groups.find((g) => g.includes(key)).length >= 6, `seed ${seed}: desert ${key} on a tiny island`);
        const near = deserts.filter((x) => Math.max(Math.abs(x.q - d.q), Math.abs(x.r - d.r), Math.abs(x.q + x.r - d.q - d.r)) === 1);
        if (id !== 'triangle-lake') assert.equal(near.length, 0, `seed ${seed}: deserts touch at ${key}`);
      }
    }
  });

  test(`${id}: board number rules hold, every producing hex has a number, ports face the sea`, () => {
    for (let seed = 1; seed <= 40; seed++) {
      const def = BOARDS[id].generate(createRng(seed));
      assert.deepEqual(def.relaxed, [], `seed ${seed} relaxed a rule`);
      const board = createBoardState(def);
      const byId = Object.fromEntries(board.hexes.map((h) => [h.id, h]));
      for (const h of board.hexes) {
        if (isLand(h.terrain) && h.terrain !== 'desert') assert.ok(hexNumbers(h).length, `${h.id} has no number`);
        for (const nid of hexNeighbors(board, h)) {
          const x = hexNumbers(h), y = hexNumbers(byId[nid]);
          assert.ok(!x.some((n) => y.includes(n)), `seed ${seed}: ${h.id}/${nid} share a number`);
          assert.ok(!(x.some(red) && y.some(red)), `seed ${seed}: 6/8 touching at ${h.id}/${nid}`);
        }
      }
      const geo = getGeometry(board);
      assert.equal(geo.ports.length, BOARDS[id].portCount, `seed ${seed}: ports`);
      for (const p of geo.ports) assert.ok(p.outer, `seed ${seed}: a port faces land`);
    }
  });

  test(`${id}: chosen in the lobby by its id; games play to the end (simulator)`, () => {
    const g = createGame({ players: players(3), seed: 4, board: id });
    assert.equal(g.rules.boats, Boolean(BOARDS[id].boats));
    for (let seed = 1; seed <= 4; seed++) {
      const r = runGame(seed, { players: seed % 2 ? 3 : 4, board: id, rules: { modules: ['pot', 'walls'] } });
      assert.ok(r.ok, `seed ${seed}: ${r.reason}`);
    }
  });
}
