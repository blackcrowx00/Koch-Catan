// Helpers for generated boards (random islands, template maps). Pure: all randomness
// comes from the game's rng, so a game's board is the same every time it's replayed.
import { randInt } from '../rng.js';
import { hexId, neighbor, SIDES, cornerIds, SIDE_CORNERS } from '../hex.js';

export const nums = (n) => (Array.isArray(n) ? n : n == null ? [] : [n]);
const isRed = (n) => nums(n).some((x) => x === 6 || x === 8);

export function shuffle(rng, items) {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(rng, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function neighbours(q, r) {
  return SIDES.map((s) => hexId(...neighbor(q, r, s)));
}

/** odd-r offset rows of '.' (sea) and 'L' (land) -> [{ q, r, land }] in axial coordinates. */
export function fromRows(rows) {
  const out = [];
  rows.forEach((line, row) => {
    [...line].forEach((ch, col) => {
      if (ch !== 'L' && ch !== '.') return;
      out.push({ q: col - (row - (row & 1)) / 2, r: row, land: ch === 'L' });
    });
  });
  return out;
}

/** Groups of touching land hexes. */
export function landGroups(cells) {
  const land = new Map(cells.filter((c) => c.land).map((c) => [hexId(c.q, c.r), c]));
  const seen = new Set();
  const groups = [];
  for (const [id] of land) {
    if (seen.has(id)) continue;
    const group = [];
    const stack = [id];
    seen.add(id);
    while (stack.length) {
      const cur = stack.pop();
      group.push(cur);
      const c = land.get(cur);
      for (const n of neighbours(c.q, c.r)) if (land.has(n) && !seen.has(n)) { seen.add(n); stack.push(n); }
    }
    groups.push(group);
  }
  return groups;
}

/**
 * Put number tokens on the producing hexes so that neighbours never share a number and
 * no two red numbers (6/8) touch. Backtracking with random restarts; if it keeps failing
 * it relaxes "no matching neighbours" first, then the red rule, and says so (never hangs).
 * cells: [{ id, q, r, producing }]. Returns { numbers: { id: token }, relaxed: [] }.
 */
export function assignNumbers(rng, cells, tokens, { restarts = 400 } = {}) {
  const producing = cells.filter((c) => c.producing);
  const byId = new Map(producing.map((c) => [c.id, c]));
  const near = new Map(producing.map((c) => [c.id, neighbours(c.q, c.r).filter((n) => byId.has(n))]));

  const attempt = ({ equal, red }) => {
    const order = shuffle(rng, producing.map((c) => c.id));
    const bag = shuffle(rng, tokens);
    const out = {};
    for (const id of order) {
      const options = bag.map((t, i) => [t, i]).filter(([t]) => near.get(id).every((n) => {
        const other = out[n];
        if (other === undefined) return true;
        if (equal && nums(t).some((x) => nums(other).includes(x))) return false;
        if (red && isRed(t) && isRed(other)) return false;
        return true;
      }));
      if (!options.length) return null;
      const [tok, i] = options[randInt(rng, options.length)];
      out[id] = tok;
      bag.splice(i, 1);
    }
    return out;
  };

  for (const [rules, relaxed] of [[{ equal: true, red: true }, []], [{ equal: false, red: true }, ['adjacentEqualNumbers']], [{ equal: false, red: false }, ['adjacentEqualNumbers', 'adjacentRedNumbers']]]) {
    for (let t = 0; t < restarts; t++) {
      const numbers = attempt(rules);
      if (numbers) return { numbers, relaxed };
    }
  }
  return { numbers: {}, relaxed: ['numbers'] }; // unreachable in practice
}

/**
 * Ports on land sides that face the sea or the board's edge, no two sharing a corner and
 * no two touching corners (spread out). quota(sideInfo) can require ports on some islands.
 */
export function placePorts(rng, cells, types, { tries = 400, wantEach = [] } = {}) {
  const land = new Set(cells.filter((c) => c.land).map((c) => hexId(c.q, c.r)));
  const sides = [];
  for (const c of cells.filter((x) => x.land)) {
    for (const side of SIDES) {
      if (land.has(hexId(...neighbor(c.q, c.r, side)))) continue;
      const corners = cornerIds(c.q, c.r);
      sides.push({ q: c.q, r: c.r, side, verts: SIDE_CORNERS[side].map((k) => corners[k]), group: c.group });
    }
  }
  // Corner adjacency, to keep ports apart: two corners are adjacent if they share a hex side.
  const adj = new Map();
  for (const c of cells) {
    const k = cornerIds(c.q, c.r);
    for (const side of SIDES) {
      const [a, b] = SIDE_CORNERS[side].map((x) => k[x]);
      if (!adj.has(a)) adj.set(a, new Set());
      if (!adj.has(b)) adj.set(b, new Set());
      adj.get(a).add(b);
      adj.get(b).add(a);
    }
  }
  let best = [];
  for (let t = 0; t < tries; t++) {
    const pick = [];
    const blocked = new Set();
    for (const s of shuffle(rng, sides)) {
      if (s.verts.some((v) => blocked.has(v))) continue;
      pick.push(s);
      for (const v of s.verts) { blocked.add(v); for (const n of adj.get(v) || []) blocked.add(n); }
      if (pick.length === types.length) break;
    }
    const covers = wantEach.every((g) => pick.some((p) => p.group === g));
    if (pick.length === types.length && covers) { best = pick; break; }
    if (pick.length > best.length) best = pick;
  }
  const order = shuffle(rng, types);
  return best.map((s, i) => ({ q: s.q, r: s.r, side: s.side, type: order[i] }));
}
