// Map catalog: every fixed map obeys the board rules (docs/RULES.md "Board rules").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOARDS, mapList } from '../../shared/boards/index.js';
import base from '../../shared/boards/base.js';
import { createBoardState, getGeometry, hexNeighbors, hexNumbers, isLand } from '../../shared/board.js';
import { createGame } from '../../shared/engine.js';
import { RESOURCES } from '../../shared/cards.js';
import { runGame } from '../sim/run.js';

const red = (n) => n === 6 || n === 8;
const fixed = Object.entries(BOARDS).filter(([, def]) => !def.random);
const tokens = (hexes) => hexes.flatMap((h) => (Array.isArray(h.number) ? [h.number.join('/')] : h.number == null ? [] : [String(h.number)])).sort();

test('catalog: every map has a name, its own emoji, and a description', () => {
  assert.ok(mapList().length >= 4);
  for (const m of mapList()) {
    assert.ok(m.name, `${m.id} has no name`);
    assert.ok(m.description, `${m.id} has no description`);
  }
  const icons = mapList().map((m) => m.icon);
  assert.ok(icons.every(Boolean));
  assert.equal(new Set(icons).size, icons.length, 'two maps share an emoji');
});

for (const [id, def] of fixed) {
  test(`map ${id}: no matching numbers or 6/8 on neighbouring hexes`, () => {
    const board = createBoardState(def);
    const byId = Object.fromEntries(board.hexes.map((h) => [h.id, h]));
    for (const h of board.hexes) {
      for (const nid of hexNeighbors(board, h)) {
        const a = hexNumbers(h), b = hexNumbers(byId[nid]);
        for (const x of a) assert.ok(!b.includes(x), `${h.id} and ${nid} share ${x}`);
        assert.ok(!(a.some(red) && b.some(red)), `6/8 touching at ${h.id} and ${nid}`);
      }
    }
  });

  test(`map ${id}: one shared 2/12 token; every producing hex has a number, desert and sea none`, () => {
    const board = createBoardState(def);
    assert.equal(board.hexes.filter((h) => hexNumbers(h).includes(2)).length, 1);
    for (const h of board.hexes) {
      const producing = RESOURCES.includes(h.terrain);
      assert.equal(hexNumbers(h).length > 0, producing, `${h.id} (${h.terrain})`);
    }
  });

  test(`map ${id}: ports face the sea or the board edge, two vertices each, none shared`, () => {
    const board = createBoardState(def);
    const geo = getGeometry(board);
    const seen = new Set();
    for (const p of geo.ports) {
      const facing = board.hexes.find((h) => h.q === p.q + { E: 1, NE: 1, NW: 0, W: -1, SW: -1, SE: 0 }[p.side] && h.r === p.r + { E: 0, NE: -1, NW: -1, W: 0, SW: 1, SE: 1 }[p.side]);
      assert.ok(!facing || !isLand(facing.terrain), `port at ${p.q},${p.r} ${p.side} faces land`);
      assert.ok(isLand(board.hexes.find((h) => h.q === p.q && h.r === p.r).terrain), 'port hex is land');
      for (const v of p.vertices) { assert.ok(!seen.has(v), `vertex ${v} has two ports`); seen.add(v); }
    }
  });

  test(`map ${id}: robber starts on the desert, or off the board if there is none`, () => {
    const board = createBoardState(def);
    const desert = board.hexes.find((h) => h.terrain === 'desert');
    assert.equal(board.robberHex, desert ? desert.id : null);
  });

  test(`map ${id}: a game on it plays to the end (simulator)`, () => {
    for (let seed = 1; seed <= 6; seed++) {
      const r = runGame(seed, { players: seed % 2 ? 3 : 4, board: id, rules: { modules: ['pot', 'walls'] } });
      assert.ok(r.ok, `seed ${seed}: ${r.reason}`);
    }
  });
}

test('new land maps use the classic set of terrain and number tokens', () => {
  const landTerrains = (def) => def.hexes.map((h) => h.terrain).filter((t) => t !== 'sea' && t !== 'desert').sort();
  for (const id of ['lake', 'highlands']) {
    assert.deepEqual(landTerrains(BOARDS[id]), landTerrains(base), id);
    assert.deepEqual(tokens(BOARDS[id].hexes), tokens(base.hexes), id);
  }
});

test('lake: the middle is water with roads allowed along its shore; the robber can move anywhere on land', () => {
  const g = createGame({ players: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }], board: 'lake' });
  const geo = getGeometry(g.board);
  const shore = geo.hexVertices['0,0'];
  assert.ok(shore.every((v) => geo.vertices[v].land), 'every corner of the lake touches land');
  const lakeEdges = Object.values(geo.edges).filter((e) => e.hexes.includes('0,0'));
  assert.ok(lakeEdges.every((e) => e.type === 'coast'));
  assert.equal(g.board.robberHex, null);
});
