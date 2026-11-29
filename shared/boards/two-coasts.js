// Two Coasts: the layout from the family's table (photo, 2026-11-30). A big northern
// coast (thicker on the west), a wide sea channel with a small island in the middle, and
// a big southern coast with a bump reaching up on the east. 64 land hexes. The layout is
// fixed; terrain, numbers, and ports are shuffled every game (from the game seed).
// Rows are odd-r offset: odd rows sit half a hex to the right.
import { shuffle, fromRows, assignNumbers, placePorts, landGroups } from './generate.js';
import { hexId } from '../hex.js';

export const TWO_COASTS_ROWS = [
  '..LLLLLLL.',
  '.LLLLLLLL.',
  'LLLLLLLL..',
  'LLL.......',
  '....LLL...',
  '...LL..LL.',
  'LLL...LLLL',
  'LLLLLLLLL.',
  'LLLLLLLLL.',
  '.LLLLLL...',
];

// 64 land hexes: 3 deserts and 61 producing (about 3.4x the classic mix).
const TERRAIN = { wood: 13, sheep: 13, wheat: 13, brick: 11, ore: 11, desert: 3 };
// 61 number tokens, the classic spread scaled up; 2 and 12 share a hex (three such hexes).
const TOKENS = { '2/12': 3, 3: 7, 4: 8, 5: 8, 6: 6, 8: 6, 9: 8, 10: 8, 11: 7 };
// More ports for the longer coastline: six 3:1 and one 2:1 per resource.
const PORTS = ['3:1', '3:1', '3:1', '3:1', '3:1', '3:1', 'wood', 'brick', 'sheep', 'wheat', 'ore'];

const bag = (counts) => Object.entries(counts).flatMap(([k, n]) => Array(n).fill(k));

export function generateTwoCoasts(rng) {
  const cells = fromRows(TWO_COASTS_ROWS);
  const land = cells.filter((c) => c.land);
  const terrains = shuffle(rng, bag(TERRAIN));
  const terrain = {};
  land.forEach((c, i) => { terrain[hexId(c.q, c.r)] = terrains[i]; });

  const tokens = bag(TOKENS).map((t) => (t === '2/12' ? [2, 12] : Number(t)));
  const { numbers, relaxed } = assignNumbers(rng, cells.map((c) => {
    const id = hexId(c.q, c.r);
    return { id, q: c.q, r: c.r, producing: c.land && terrain[id] !== 'desert' };
  }), tokens);

  const groups = landGroups(cells);
  const groupOf = new Map();
  groups.forEach((g, k) => g.forEach((id) => groupOf.set(id, k)));
  const withGroups = cells.map((c) => ({ ...c, group: groupOf.get(hexId(c.q, c.r)) }));
  const ports = placePorts(rng, withGroups, PORTS, { wantEach: groups.map((_, k) => k).filter((k) => groups[k].length >= 20) });

  const deserts = land.filter((c) => terrain[hexId(c.q, c.r)] === 'desert');
  return {
    id: 'two-coasts',
    name: 'Two Coasts',
    boats: true,
    relaxed,
    robberHex: deserts.length ? hexId(deserts[0].q, deserts[0].r) : null,
    hexes: cells.map((c) => {
      const id = hexId(c.q, c.r);
      if (!c.land) return { q: c.q, r: c.r, terrain: 'sea' };
      return { q: c.q, r: c.r, terrain: terrain[id], number: terrain[id] === 'desert' ? null : numbers[id] };
    }),
    ports,
  };
}
