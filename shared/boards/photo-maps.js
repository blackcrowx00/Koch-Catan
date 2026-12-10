// Test maps from photos of family games (2026-12-10). Each keeps the photo's shape;
// terrain, numbers, and ports are shuffled every game. Marked beta until played.
import { layoutMap, cellsFromRows } from './layout.js';
import { neighbours } from './generate.js';
import { hexId } from '../hex.js';

/** Hex distance from each cell to the nearest hex that is not in the set (edge cells = 1). */
function depth(cells) {
  const inSet = new Map(cells.map((c) => [hexId(c.q, c.r), c]));
  const dist = new Map();
  let frontier = [];
  for (const c of cells) {
    const id = hexId(c.q, c.r);
    if (neighbours(c.q, c.r).some((n) => !inSet.has(n))) { dist.set(id, 1); frontier.push(c); }
  }
  for (let d = 2; frontier.length; d++) {
    const next = [];
    for (const c of frontier) {
      for (const n of neighbours(c.q, c.r)) {
        if (inSet.has(n) && !dist.has(n)) { dist.set(n, d); next.push(inSet.get(n)); }
      }
    }
    frontier = next;
  }
  return dist;
}

// --- Triangle Lake: an upside-down triangle of land, 2 hexes thick, around a lake with a
// small island in the middle whose three corners are desert (photo: the "V" board).
function triangleLakeCells() {
  const SIDE = 12;
  const rows = [];
  for (let r = 0; r <= SIDE - 2; r++) {
    const start = r % 2 ? (r - 1) / 2 : r / 2;
    rows.push(' '.repeat(start) + 'L'.repeat(SIDE - r));
  }
  const cells = cellsFromRows(rows);
  const d = depth(cells);
  const island = cells.filter((c) => d.get(hexId(c.q, c.r)) >= 4);
  const islandIds = new Set(island.map((c) => hexId(c.q, c.r)));
  return cells.map((c) => {
    const id = hexId(c.q, c.r);
    const k = d.get(id);
    if (k <= 2) return { ...c, land: true, desert: false };
    if (k === 3) return { ...c, land: false, desert: false };
    // island: its corners (fewest island neighbours) are desert
    const inner = neighbours(c.q, c.r).filter((n) => islandIds.has(n)).length;
    return { ...c, land: true, desert: inner <= 2 };
  });
}

// --- Big Island: one big land hexagon (61 hexes), no sea inside; the desert in the middle
// and one more somewhere (photo: the big land board).
function bigIslandCells() {
  const R = 4;
  const out = [];
  for (let q = -R; q <= R; q++) {
    for (let r = -R; r <= R; r++) {
      if (Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) <= R) out.push({ q, r, land: true, desert: q === 0 && r === 0 });
    }
  }
  return out;
}

// --- Seafarer Isles: a framed sea with a big north-west island, small islands in the
// middle and east, and two southern islands (photo: the framed island board).
export const SEAFARER_ISLES_ROWS = [
  '..........',
  '..LLL.....',
  '.LLLL..LL.',
  '.LLLL...L.',
  'LLLL..LL..',
  '.LLL..LLL.',
  '..........',
  '.L..LL....',
  'LL..LL.L..',
  '..........',
  '..LL..LLL.',
  'LLL..LLLL.',
  '.LL..LLL..',
  '.....LL...',
];

// --- Grand Archipelago: a strip of land across the north, a big central island with a bay,
// small islands west and east, and an island chain to the south (photo: the long table board).
export const GRAND_ARCHIPELAGO_ROWS = [
  '...LLLLL...',
  '...........',
  '..LLLLLLL..',
  'L.LLLLLLL.L',
  'LL.LLL.LLL.',
  '.L.LL..LLL.',
  '...LLLLLL.L',
  '.L........L',
  'LL..LLL....',
  '.L.LLLL.LL.',
  '...........',
  '...LLL.....',
];

export const TRIANGLE_LAKE = layoutMap({
  id: 'triangle-lake',
  name: 'Triangle Lake',
  description: 'An upside-down triangle of land around a big lake, with a desert-cornered island in the middle. Boats to reach it.',
  cells: triangleLakeCells(),
  deserts: 3,
  boats: true,
  beta: true,
});

export const BIG_ISLAND = layoutMap({
  id: 'big-island',
  name: 'Big Island',
  description: 'One huge land board (61 hexes) with no sea inside: long roads and lots of room.',
  cells: bigIslandCells(),
  deserts: 2,
  beta: true,
});

export const SEAFARER_ISLES = layoutMap({
  id: 'seafarer-isles',
  name: 'Seafarer Isles',
  description: 'A framed sea of islands: a big one in the north-west, small ones in the middle, two in the south.',
  cells: cellsFromRows(SEAFARER_ISLES_ROWS),
  deserts: 3,
  boats: true,
  beta: true,
});

export const GRAND_ARCHIPELAGO = layoutMap({
  id: 'grand-archipelago',
  name: 'Grand Archipelago',
  description: 'A northern strip, a big central island with a bay, and island chains around it.',
  cells: cellsFromRows(GRAND_ARCHIPELAGO_ROWS),
  deserts: 3,
  boats: true,
  beta: true,
});
