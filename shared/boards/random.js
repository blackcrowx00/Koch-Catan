// Random board (docs/RULES.md "Board rules"): the base board's layout, terrain, number
// tokens (including the shared 2/12 token), and port types, shuffled with the game's rng.
//  - Adjacent hexes may not share a number.
//  - No two red numbers (6 or 8) adjacent.
//  - Retry; if it keeps failing, relax a rule and flag it in `relaxed` (never hang).
import base from './base.js';
import { randInt } from '../rng.js';
import { hexId, neighbor, SIDES } from '../hex.js';

const nums = (n) => (Array.isArray(n) ? n : n == null ? [] : [n]);
const isRed = (n) => nums(n).some((x) => x === 6 || x === 8);

function shuffle(rng, items) {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(rng, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Pairs of neighbouring hex indexes, computed once from the layout. */
function neighbourPairs(hexes) {
  const index = new Map(hexes.map((h, i) => [hexId(h.q, h.r), i]));
  const pairs = [];
  hexes.forEach((h, i) => {
    for (const side of SIDES) {
      const j = index.get(hexId(...neighbor(h.q, h.r, side)));
      if (j !== undefined && j > i) pairs.push([i, j]);
    }
  });
  return pairs;
}

function breaks(numbers, pairs, { equal, red }) {
  for (const [i, j] of pairs) {
    const a = nums(numbers[i]), b = nums(numbers[j]);
    if (equal && a.some((x) => b.includes(x))) return true;
    if (red && isRed(numbers[i]) && isRed(numbers[j])) return true;
  }
  return false;
}

export function generateRandomBoard(rng, { maxTries = 2000, relaxedTries = 2000, template = base } = {}) {
  const layout = template.hexes.map(({ q, r }) => ({ q, r }));
  const terrains = shuffle(rng, template.hexes.map((h) => h.terrain));
  const tokens = template.hexes.map((h) => h.number).filter((n) => n != null);
  const pairs = neighbourPairs(layout);
  const landIdx = terrains.map((t, i) => (t === 'desert' || t === 'sea' ? -1 : i)).filter((i) => i >= 0);

  const deal = () => {
    const out = terrains.map(() => null);
    shuffle(rng, tokens).forEach((tok, k) => { out[landIdx[k]] = Array.isArray(tok) ? [...tok] : tok; });
    return out;
  };

  const relaxed = [];
  let numbers = null;
  for (let t = 0; t < maxTries && !numbers; t++) {
    const n = deal();
    if (!breaks(n, pairs, { equal: true, red: true })) numbers = n;
  }
  if (!numbers) {
    relaxed.push('adjacentEqualNumbers');
    for (let t = 0; t < relaxedTries && !numbers; t++) {
      const n = deal();
      if (!breaks(n, pairs, { equal: false, red: true })) numbers = n;
    }
  }
  if (!numbers) {
    relaxed.push('adjacentRedNumbers');
    numbers = deal();
  }

  const portTypes = shuffle(rng, template.ports.map((p) => p.type));
  return {
    id: 'random',
    name: 'Random board',
    hexes: layout.map((h, i) => ({ ...h, terrain: terrains[i], number: numbers[i] })),
    ports: template.ports.map((p, i) => ({ q: p.q, r: p.r, side: p.side, type: portTypes[i] })),
    relaxed,
  };
}
