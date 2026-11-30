import { test } from 'node:test';
import assert from 'node:assert/strict';
import base from '../../shared/boards/base.js';
import { createBoardState, getGeometry, hexNeighbors, isLand, resourceOf, hexNumbers } from '../../shared/board.js';
import { cornerIds, sideEdgeId, SIDES } from '../../shared/hex.js';
import { RESOURCES } from '../../shared/cards.js';

const board = createBoardState(base);
const geo = getGeometry(board);
const byId = Object.fromEntries(board.hexes.map((h) => [h.id, h]));
const count = (arr, f) => arr.filter(f).length;

test('geometry: 19 hexes, 54 vertices, 72 edges', () => {
  assert.equal(board.hexes.length, 19);
  assert.equal(Object.keys(geo.vertices).length, 54);
  assert.equal(Object.keys(geo.edges).length, 72);
});

test('geometry: every hex has 6 distinct corners and each vertex touches 1-3 hexes', () => {
  for (const h of board.hexes) assert.equal(new Set(geo.hexVertices[h.id]).size, 6);
  for (const v of Object.values(geo.vertices)) {
    assert.ok(v.hexes.length >= 1 && v.hexes.length <= 3);
    assert.ok(v.adj.length === 2 || v.adj.length === 3);
    assert.equal(v.adj.length, v.edges.length);
  }
});

test('geometry: neighbouring hexes share exactly one edge and two vertices', () => {
  const shared = sideEdgeId(0, 0, 'E');
  assert.equal(shared, sideEdgeId(1, 0, 'W'));
  assert.deepEqual([...geo.edges[shared].hexes].sort(), ['0,0', '1,0']);
  const a = new Set(geo.hexVertices['0,0']);
  assert.equal(geo.hexVertices['1,0'].filter((v) => a.has(v)).length, 2);
});

test('geometry: ids are stable strings', () => {
  assert.equal(cornerIds(0, 0).N, '0,0,N');
  assert.equal(cornerIds(0, 0).NE, '1,-1,S');
  assert.equal(sideEdgeId(0, 0, 'NE'), '0,0,N|1,-1,S');
});

test('edge types: base board has 30 coast edges on the outside and 42 land edges', () => {
  const edges = Object.values(geo.edges);
  assert.equal(count(edges, (e) => e.type === 'coast'), 30);
  assert.equal(count(edges, (e) => e.type === 'land'), 42);
  assert.equal(count(edges, (e) => e.type === 'sea'), 0);
  for (const e of edges) assert.equal(e.type === 'coast', e.hexes.length === 1);
});

test('edge types: land, coast, and sea next to a sea hex', () => {
  const def = { id: 't', hexes: [
    { q: 0, r: 0, terrain: 'wood', number: 5 },
    { q: 1, r: 0, terrain: 'sea' },
    { q: 1, r: -1, terrain: 'sea' },
    { q: 0, r: 1, terrain: 'ore', number: 6 },
  ] };
  const g = getGeometry(createBoardState(def));
  assert.equal(g.edges[sideEdgeId(0, 0, 'E')].type, 'coast');   // land | sea
  assert.equal(g.edges[sideEdgeId(1, 0, 'NW')].type, 'sea');    // sea | sea
  assert.equal(g.edges[sideEdgeId(0, 0, 'SE')].type, 'land');    // land | land
  assert.equal(g.edges[sideEdgeId(1, 0, 'E')].type, 'sea');     // sea | off-board
  assert.equal(g.edges[sideEdgeId(0, 0, 'W')].type, 'coast');    // land | off-board
  assert.equal(g.vertices[cornerIds(1, 0).SW].land, true);       // sea hex corner touching wood and ore
  assert.equal(g.vertices[cornerIds(1, 0).SE].land, false);      // sea hex corner touching only sea/off-board
  assert.equal(g.vertices[cornerIds(1, -1).N].land, false);
});

test('base board matches the RULES.md table', () => {
  const t = (q, r) => byId[`${q},${r}`];
  assert.deepEqual([t(0, -2).terrain, t(0, -2).number], ['sheep', 11]);
  assert.deepEqual([t(-1, 2).terrain, t(-1, 2).number], ['ore', [2, 12]]);
  assert.deepEqual([t(-1, -1).terrain, t(-1, -1).number], ['brick', 9]);
  assert.deepEqual([t(0, 0).terrain, t(0, 0).number], ['desert', null]);
  assert.deepEqual([t(2, 0).terrain, t(2, 0).number], ['wood', 8]);
  assert.deepEqual([t(0, 2).terrain, t(0, 2).number], ['wood', 9]);
});

test('base board: terrain counts 4 wood, 4 sheep, 4 wheat, 3 brick, 3 ore, 1 desert', () => {
  const c = {};
  for (const h of board.hexes) c[h.terrain] = (c[h.terrain] || 0) + 1;
  assert.deepEqual(c, { wood: 4, sheep: 4, wheat: 4, brick: 3, ore: 3, desert: 1 });
});

test('base board: one shared 2/12 hex; 9 three times; 3-6, 8, 10, 11 twice; desert none', () => {
  const c = {};
  for (const h of board.hexes) for (const n of hexNumbers(h)) c[n] = (c[n] || 0) + 1;
  assert.deepEqual(c, { 2: 1, 3: 2, 4: 2, 5: 2, 6: 2, 8: 2, 9: 3, 10: 2, 11: 2, 12: 1 });
  const shared = board.hexes.filter((h) => hexNumbers(h).includes(2));
  assert.equal(shared.length, 1);
  assert.deepEqual(hexNumbers(shared[0]), [2, 12]);
  assert.equal(byId['0,0'].number, null);
  assert.equal(board.hexes.filter((h) => hexNumbers(h).length).length, 18);
});

test('base board: no adjacent equal numbers, no adjacent 6/8, no adjacent same terrain', () => {
  const red = (n) => n === 6 || n === 8;
  for (const h of board.hexes) {
    for (const nid of hexNeighbors(board, h)) {
      const n = byId[nid];
      const mine = hexNumbers(h), theirs = hexNumbers(n);
      for (const x of mine) assert.ok(!theirs.includes(x), `${h.id} and ${nid} share ${x}`);
      assert.ok(!(mine.some(red) && theirs.some(red)), `red numbers adjacent at ${h.id} and ${nid}`);
      assert.notEqual(h.terrain, n.terrain, `${h.id} and ${nid} are both ${h.terrain}`);
    }
  }
});

test('base board: 6s and 8s are on four different resources', () => {
  const res = board.hexes.filter((h) => h.number === 6 || h.number === 8).map((h) => h.terrain);
  assert.equal(res.length, 4);
  assert.equal(new Set(res).size, 4);
});

test('base board: robber starts on the desert', () => {
  assert.equal(board.robberHex, '0,0');
});

test('base board ports: four 3:1 and one 2:1 per resource', () => {
  const types = board.ports.map((p) => p.type);
  assert.equal(count(types, (t) => t === '3:1'), 4);
  for (const r of RESOURCES) assert.equal(count(types, (t) => t === r), 1, r);
  assert.equal(types.length, 9);
});

test('base board ports: on outer sides, two vertices each, no shared vertex', () => {
  const seen = new Set();
  for (const p of geo.ports) {
    assert.ok(p.outer, `port at ${p.q},${p.r} ${p.side} is not on the outside`);
    assert.equal(p.vertices.length, 2);
    for (const v of p.vertices) {
      assert.ok(!seen.has(v), `vertex ${v} has two ports`);
      seen.add(v);
      assert.equal(geo.vertices[v].port, p.type);
    }
  }
  assert.equal(count(Object.values(geo.vertices), (v) => v.port), 18);
});

test('terrain helpers', () => {
  assert.equal(resourceOf('wood'), 'wood');
  assert.equal(resourceOf('desert'), null);
  assert.equal(isLand('desert'), true);
  assert.equal(isLand('sea'), false);
  assert.equal(SIDES.length, 6);
});

test('geometry cache is shared only by layout; terrain always comes from the board state', async () => {
  const { createGame, applyAction } = await import('../../shared/engine.js');
  const swapped = { ...base, id: 'swapped', hexes: base.hexes.map((h) => (h.q === -1 && h.r === 0 ? { ...h, terrain: 'wood' } : h)) };
  const a = createBoardState(base), b = createBoardState(swapped);
  assert.equal(getGeometry(a), getGeometry(b)); // same shape, same cache entry
  assert.equal(getGeometry(a).hexById, undefined);
  // Second setup settlement on the changed hex pays the new terrain.
  let s = createGame({ players: [{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }, { id: 'p3', name: 'C' }], board: swapped });
  s.phase = 'setup'; s.turnOrder = ['p1', 'p2', 'p3'];
  s.setup = { order: ['p1', 'p2', 'p3', 'p3', 'p2', 'p1'], index: 3, step: 'settlement', lastSettlement: null };
  s.board.buildings[cornerIds(2, -2).N] = { owner: 'p3', type: 'settlement' }; // p3's first settlement
  s = applyAction(s, { type: 'placeSetup', playerId: 'p3', vertex: cornerIds(-1, 0).N }).state; // (-1,0) brick(-1,-1) wood(0,-1)
  assert.deepEqual(s.players[2].resources, { wood: 2, brick: 1, sheep: 0, wheat: 0, ore: 0 });
});
