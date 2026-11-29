// Random Islands: a new archipelago every game. A hexagonal sea (37 hexes) holding a main
// island and two or three small islands that never touch, made from the classic 19 land
// hexes (the desert stays on the main island) and number tokens. Numbers follow the board
// rules; 9 ports spread around the coasts with at least one on every small island.
// If a layout can't be made (very unlikely), it falls back to the fixed Islands map.
import base from './base.js';
import islands from './islands.js';
import { randInt } from '../rng.js';
import { hexId } from '../hex.js';
import { shuffle, neighbours, landGroups, assignNumbers, placePorts } from './generate.js';

const RADIUS = 3;
const PLANS = [[12, 4, 3], [11, 4, 4], [11, 5, 3], [10, 5, 4], [10, 3, 3, 3]];

function allCells() {
  const out = [];
  for (let q = -RADIUS; q <= RADIUS; q++) {
    for (let r = -RADIUS; r <= RADIUS; r++) {
      if (Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) <= RADIUS) out.push({ q, r, id: hexId(q, r) });
    }
  }
  return out;
}

/** Grow islands of the given sizes; no two islands touch. Returns { id: islandIndex } or null. */
function growIslands(rng, cells, sizes) {
  const ids = new Set(cells.map((c) => c.id));
  const byId = new Map(cells.map((c) => [c.id, c]));
  const owner = new Map();
  const nbrs = (id) => neighbours(byId.get(id).q, byId.get(id).r).filter((n) => ids.has(n));
  // A hex may join island k if it's free and doesn't touch any other island.
  const free = (id, k) => !owner.has(id) && nbrs(id).every((n) => !owner.has(n) || owner.get(n) === k);

  for (let k = 0; k < sizes.length; k++) {
    // The main island starts near the middle; small islands anywhere.
    const starts = cells.filter((c) => free(c.id, k) && (k > 0 || Math.max(Math.abs(c.q), Math.abs(c.r), Math.abs(c.q + c.r)) <= 1));
    if (!starts.length) return null;
    let island = [starts[randInt(rng, starts.length)].id];
    owner.set(island[0], k);
    while (island.length < sizes[k]) {
      const frontier = [...new Set(island.flatMap(nbrs))].filter((id) => free(id, k));
      if (!frontier.length) return null;
      // Grow compact islands: a spot touching more of the island is much more likely.
      const weight = (id) => {
        const touching = nbrs(id).filter((n) => owner.get(n) === k).length;
        return touching * touching * touching;
      };
      const total = frontier.reduce((n, id) => n + weight(id), 0);
      let roll = randInt(rng, total);
      let next = frontier[frontier.length - 1];
      for (const id of frontier) { roll -= weight(id); if (roll < 0) { next = id; break; } }
      owner.set(next, k);
      island.push(next);
    }
  }
  return owner;
}

export function generateRandomIslands(rng, { tries = 200 } = {}) {
  const cells = allCells();
  for (let t = 0; t < tries; t++) {
    const plan = PLANS[randInt(rng, PLANS.length)];
    const owner = growIslands(rng, cells, plan);
    if (!owner) continue;
    const landIds = cells.filter((c) => owner.has(c.id)).map((c) => c.id);
    const mainIds = landIds.filter((id) => owner.get(id) === 0);

    // Terrain: the classic 19, with the desert on the main island.
    const terrains = shuffle(rng, base.hexes.map((h) => h.terrain).filter((x) => x !== 'desert'));
    const desertAt = mainIds[randInt(rng, mainIds.length)];
    const terrain = {};
    let i = 0;
    for (const id of landIds) terrain[id] = id === desertAt ? 'desert' : terrains[i++];

    const tokens = base.hexes.map((h) => h.number).filter((n) => n != null);
    const { numbers, relaxed } = assignNumbers(rng, cells.map((c) => ({ ...c, producing: owner.has(c.id) && terrain[c.id] !== 'desert' })), tokens);

    const full = cells.map((c) => ({ q: c.q, r: c.r, land: owner.has(c.id), group: owner.get(c.id) }));
    const ports = placePorts(rng, full, base.ports.map((p) => p.type), { wantEach: plan.slice(1).map((_, k) => k + 1) });

    return {
      id: 'random-islands',
      name: 'Random Islands',
      boats: true,
      relaxed,
      islandSizes: plan,
      hexes: cells.map((c) => (owner.has(c.id)
        ? { q: c.q, r: c.r, terrain: terrain[c.id], number: terrain[c.id] === 'desert' ? null : numbers[c.id] }
        : { q: c.q, r: c.r, terrain: 'sea' })),
      ports,
    };
  }
  return { ...islands, id: 'random-islands', relaxed: ['fellBackToIslands'] };
}

export { landGroups };
