// Layout maps: a fixed shape (from a photo of a family game), with terrain, numbers, and
// ports shuffled every game from the game seed, like Two Coasts. The terrain mix and the
// number tokens are the classic sets scaled to the map's size. Pure.
import { shuffle, assignNumbers, placePorts, landGroups, neighbours } from './generate.js';
import { hexId } from '../hex.js';

// Classic producing mix per 18 hexes, and the family's 18 tokens (2 and 12 share a hex).
const CLASSIC_TERRAIN = { wood: 4, sheep: 4, wheat: 4, brick: 3, ore: 3 };
const CLASSIC_TOKENS = { '2/12': 1, 3: 2, 4: 2, 5: 2, 6: 2, 8: 2, 9: 3, 10: 2, 11: 2 };
const RESOURCE_PORTS = ['wood', 'brick', 'sheep', 'wheat', 'ore'];

/** Split `total` in the proportions of `weights` (largest remainder), keeping key order. */
export function scaleCounts(weights, total) {
  const sum = Object.values(weights).reduce((a, b) => a + b, 0);
  const raw = Object.entries(weights).map(([k, w]) => [k, (w * total) / sum]);
  const out = Object.fromEntries(raw.map(([k, x]) => [k, Math.floor(x)]));
  let left = total - Object.values(out).reduce((a, b) => a + b, 0);
  for (const [k] of raw.slice().sort((a, b) => (b[1] % 1) - (a[1] % 1))) {
    if (left <= 0) break;
    out[k] += 1;
    left -= 1;
  }
  return out;
}

const bag = (counts) => Object.entries(counts).flatMap(([k, n]) => Array(n).fill(k));

/**
 * odd-r offset rows -> cells. '.' sea, 'L' land (shuffled terrain), 'D' a fixed desert.
 * Any other character is off the board.
 */
export function cellsFromRows(rows) {
  const out = [];
  rows.forEach((line, row) => {
    [...line].forEach((ch, col) => {
      if (!'.LD'.includes(ch)) return;
      out.push({ q: col - (row - (row & 1)) / 2, r: row, land: ch !== '.', desert: ch === 'D' });
    });
  });
  return out;
}

/**
 * A map definition whose board is made fresh each game.
 * opts: { id, name, description, cells, deserts (total, including fixed 'D' cells), ports,
 *         boats, beta }
 */
export function layoutMap({ id, name, description, cells, deserts = 1, ports, boats = false, beta = false }) {
  const land = cells.filter((c) => c.land);
  const fixedDeserts = land.filter((c) => c.desert).length;
  const producing = land.length - Math.max(deserts, fixedDeserts);
  const terrainCounts = scaleCounts(CLASSIC_TERRAIN, producing);
  const tokenCounts = scaleCounts(CLASSIC_TOKENS, producing);
  const portCount = ports ?? Math.min(13, Math.max(9, Math.round(land.length / 6)));
  const portTypes = [...RESOURCE_PORTS, ...Array(Math.max(0, portCount - RESOURCE_PORTS.length)).fill('3:1')].slice(0, portCount);

  // Shuffled deserts go only on islands of 8+ hexes and never next to another desert.
  const sizeOf = new Map();
  for (const g of landGroups(cells)) for (const hid of g) sizeOf.set(hid, g.length);

  function generate(rng) {
    const terrain = {};
    for (const c of land) if (c.desert) terrain[hexId(c.q, c.r)] = 'desert';
    const touchesDesert = (c) => neighbours(c.q, c.r).some((n) => terrain[n] === 'desert');
    const extra = Math.max(0, deserts - fixedDeserts);
    const roomy = land.filter((c) => !c.desert && sizeOf.get(hexId(c.q, c.r)) >= 8);
    for (const c of shuffle(rng, roomy.length ? roomy : land.filter((x) => !x.desert))) {
      if (Object.values(terrain).filter((t) => t === 'desert').length >= fixedDeserts + extra) break;
      if (!touchesDesert(c)) terrain[hexId(c.q, c.r)] = 'desert';
    }
    const free = land.filter((c) => !terrain[hexId(c.q, c.r)]);
    const terrains = shuffle(rng, bag(terrainCounts));
    free.forEach((c, i) => { terrain[hexId(c.q, c.r)] = terrains[i] || 'desert'; });

    const tokens = bag(tokenCounts).map((t) => (t === '2/12' ? [2, 12] : Number(t)));
    const { numbers, relaxed } = assignNumbers(rng, cells.map((c) => {
      const hid = hexId(c.q, c.r);
      return { id: hid, q: c.q, r: c.r, producing: c.land && terrain[hid] !== 'desert' };
    }), tokens);

    const groups = landGroups(cells);
    const groupOf = new Map();
    groups.forEach((g, k) => g.forEach((hid) => groupOf.set(hid, k)));
    const withGroups = cells.map((c) => ({ ...c, group: groupOf.get(hexId(c.q, c.r)) }));
    const big = groups.map((g, k) => [g.length, k]).filter(([n]) => n >= 8).map(([, k]) => k);
    const placed = placePorts(rng, withGroups, portTypes, { wantEach: big });

    const desertCells = land.filter((c) => terrain[hexId(c.q, c.r)] === 'desert');
    return {
      id,
      name,
      boats,
      relaxed,
      robberHex: desertCells.length ? hexId(desertCells[0].q, desertCells[0].r) : null,
      hexes: cells.map((c) => {
        const hid = hexId(c.q, c.r);
        if (!c.land) return { q: c.q, r: c.r, terrain: 'sea' };
        return { q: c.q, r: c.r, terrain: terrain[hid], number: terrain[hid] === 'desert' ? null : numbers[hid] };
      }),
      ports: placed,
    };
  }

  return { id, name, description, boats, beta, random: true, generate, landCount: land.length, deserts: Math.max(deserts, fixedDeserts), portCount };
}
