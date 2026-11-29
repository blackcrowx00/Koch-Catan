// Random boards (docs/RULES.md "Board rules").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import base from '../../shared/boards/base.js';
import { generateRandomBoard } from '../../shared/boards/random.js';
import { createBoardState, getGeometry, hexNeighbors, hexNumbers } from '../../shared/board.js';
import { createRng } from '../../shared/rng.js';
import { createGame } from '../../shared/engine.js';
import { players } from './helpers.js';

const red = (n) => n === 6 || n === 8;
const sorted = (xs) => [...xs].sort((a, b) => String(a).localeCompare(String(b)));
const tokenKey = (h) => hexNumbers(h).join('/');

function check(def) {
  const board = createBoardState(def);
  const byId = Object.fromEntries(board.hexes.map((h) => [h.id, h]));
  let equal = 0;
  let reds = 0;
  for (const h of board.hexes) {
    for (const nid of hexNeighbors(board, h)) {
      const a = hexNumbers(h), b = hexNumbers(byId[nid]);
      if (a.some((x) => b.includes(x))) equal++;
      if (a.some(red) && b.some(red)) reds++;
    }
  }
  return { board, equal, reds };
}

test('random board: same layout, terrain, number tokens, and port types as the base board', () => {
  const def = generateRandomBoard(createRng(1));
  assert.deepEqual(sorted(def.hexes.map((h) => `${h.q},${h.r}`)), sorted(base.hexes.map((h) => `${h.q},${h.r}`)));
  assert.deepEqual(sorted(def.hexes.map((h) => h.terrain)), sorted(base.hexes.map((h) => h.terrain)));
  assert.deepEqual(sorted(def.hexes.map(tokenKey)), sorted(base.hexes.map(tokenKey)));
  assert.deepEqual(sorted(def.ports.map((p) => p.type)), sorted(base.ports.map((p) => p.type)));
  assert.deepEqual(sorted(def.ports.map((p) => `${p.q},${p.r},${p.side}`)), sorted(base.ports.map((p) => `${p.q},${p.r},${p.side}`)));
});

test('random board: the desert has no number and holds the robber', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const board = createBoardState(generateRandomBoard(createRng(seed)));
    const desert = board.hexes.find((h) => h.terrain === 'desert');
    assert.equal(desert.number, null);
    assert.equal(board.robberHex, desert.id);
    assert.equal(board.hexes.filter((h) => hexNumbers(h).length).length, 18);
  }
});

test('random board: adjacent hexes never share a number and no two red numbers (6/8) touch', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const def = generateRandomBoard(createRng(seed));
    const { equal, reds } = check(def);
    assert.equal(def.relaxed.length, 0, `seed ${seed} needed the fallback`);
    assert.equal(equal, 0, `seed ${seed}: adjacent equal numbers`);
    assert.equal(reds, 0, `seed ${seed}: adjacent 6/8`);
  }
});

test('random board: 2 and 12 share one hex (family rule)', () => {
  const board = createBoardState(generateRandomBoard(createRng(7)));
  const shared = board.hexes.filter((h) => hexNumbers(h).includes(2));
  assert.equal(shared.length, 1);
  assert.deepEqual(hexNumbers(shared[0]), [2, 12]);
});

test('random board: ports never share a vertex', () => {
  const geo = getGeometry(createBoardState(generateRandomBoard(createRng(3))));
  const seen = new Set();
  for (const p of geo.ports) for (const v of p.vertices) { assert.ok(!seen.has(v)); seen.add(v); }
});

test('random board: the same seed gives the same board; different seeds differ', () => {
  const a = generateRandomBoard(createRng(42));
  const b = generateRandomBoard(createRng(42));
  const c = generateRandomBoard(createRng(43));
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.hexes, c.hexes);
});

test('random board: if the rules keep failing, it relaxes one and flags it (never hangs)', () => {
  const def = generateRandomBoard(createRng(5), { maxTries: 0 });
  assert.ok(def.relaxed.length >= 1);
  assert.equal(def.hexes.length, 19);
  const relaxedOnce = generateRandomBoard(createRng(5), { maxTries: 0, relaxedTries: 500 });
  assert.deepEqual(relaxedOnce.relaxed, ['adjacentEqualNumbers']);
  assert.equal(check(relaxedOnce).reds, 0, 'the red-number rule is the last to go');
});

test('random board: chosen with board "random"; the game seed decides it', () => {
  const g1 = createGame({ players: players(3), seed: 9, board: 'random' });
  const g2 = createGame({ players: players(3), seed: 9, board: 'random' });
  const g3 = createGame({ players: players(3), seed: 10, board: 'random' });
  assert.equal(g1.board.id, 'random');
  assert.deepEqual(g1.board.hexes, g2.board.hexes);
  assert.notDeepEqual(g1.board.hexes, g3.board.hexes);
  assert.deepEqual(g1, g2);
});
