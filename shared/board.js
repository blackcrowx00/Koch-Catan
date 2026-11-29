// Board state and derived geometry.
//
// state.board holds only what changes or defines the board:
//   { id, hexes: [{ id, q, r, terrain, number }], ports: [{ q, r, side, type }],
//     robberHex, buildings: { [vertexId]: { owner, type } }, roads: { [edgeId]: owner },
//     layoutKey }
//
// Vertices, edges, edge types, and port vertices are derived from the hexes once
// and cached (getGeometry). They are a pure function of the board layout, so the
// cache never changes results; it only keeps saves small and the engine fast.

import { SIDES, CORNERS, SIDE_CORNERS, cornerIds, edgeId, hexId, neighbor } from './hex.js';
import { RESOURCES } from './cards.js';

export const isLand = (terrain) => terrain !== 'sea';

/** A hex's numbers as a list: [] for none, [n], or [2, 12] for the shared 2/12 hex. */
export function hexNumbers(hex) {
  if (Array.isArray(hex.number)) return hex.number;
  return hex.number == null ? [] : [hex.number];
}
export const resourceOf = (terrain) => (RESOURCES.includes(terrain) ? terrain : null);

/** Build the initial board state from a board definition (see boards/). */
export function createBoardState(def) {
  const hexes = def.hexes.map((h) => ({
    id: hexId(h.q, h.r), q: h.q, r: h.r, terrain: h.terrain, number: Array.isArray(h.number) ? [...h.number] : h.number ?? null,
  }));
  const desert = hexes.find((h) => h.terrain === 'desert');
  const robberHex = def.robberHex ?? (desert ? desert.id : null);
  const board = {
    id: def.id || 'custom',
    hexes,
    ports: (def.ports || []).map((p) => ({ ...p })),
    robberHex,
    buildings: {},
    roads: {},
  };
  // Random boards: board rules that had to be relaxed to finish (normally none).
  if (def.relaxed && def.relaxed.length) board.relaxed = [...def.relaxed];
  // Fixed for the life of the game; lets getGeometry find its cache entry quickly.
  board.layoutKey = layoutKey(board);
  return board;
}

function layoutKey(board) {
  const hexes = board.hexes.map((h) => `${h.id}:${isLand(h.terrain) ? 'L' : 'S'}`).join(';');
  const ports = board.ports.map((p) => `${p.q},${p.r},${p.side},${p.type}`).join(';');
  return `${hexes}#${ports}`;
}

const cache = new Map();

/**
 * Derived geometry:
 *   hexVertices[hexId] -> [6 vertex ids, N..NW]
 *   vertices[vid] -> { id, hexes: [hexId], adj: [vid], edges: [eid], land, port }
 *   edges[eid] -> { id, v: [vidA, vidB], hexes: [hexId], type: 'land'|'coast'|'sea' }
 */
export function getGeometry(board) {
  const key = board.layoutKey || layoutKey(board);
  const hit = cache.get(key);
  if (hit) return hit;

  const hexById = {};
  for (const h of board.hexes) hexById[h.id] = h;
  const vertices = {};
  const edges = {};
  const hexVertices = {};

  for (const h of board.hexes) {
    const c = cornerIds(h.q, h.r);
    hexVertices[h.id] = CORNERS.map((k) => c[k]);
    for (const k of CORNERS) {
      const v = (vertices[c[k]] ??= { id: c[k], hexes: [], adj: [], edges: [], land: false, port: null });
      v.hexes.push(h.id);
    }
    for (const side of SIDES) {
      const [a, b] = SIDE_CORNERS[side].map((k) => c[k]);
      const id = edgeId(a, b);
      const e = (edges[id] ??= { id, v: a < b ? [a, b] : [b, a], hexes: [], type: null });
      e.hexes.push(h.id);
    }
  }

  for (const e of Object.values(edges)) {
    const land = e.hexes.filter((id) => isLand(hexById[id].terrain)).length;
    // Off the board counts as sea.
    e.type = land === 2 ? 'land' : land === 1 ? 'coast' : 'sea';
    const [a, b] = e.v;
    vertices[a].adj.push(b);
    vertices[a].edges.push(e.id);
    vertices[b].adj.push(a);
    vertices[b].edges.push(e.id);
  }
  for (const v of Object.values(vertices)) {
    v.land = v.hexes.some((id) => isLand(hexById[id].terrain));
  }

  const portList = [];
  for (const p of board.ports) {
    const c = cornerIds(p.q, p.r);
    const pv = SIDE_CORNERS[p.side].map((k) => c[k]);
    for (const vid of pv) if (vertices[vid]) vertices[vid].port = p.type;
    const facing = hexById[hexId(...neighbor(p.q, p.r, p.side))];
    portList.push({ ...p, vertices: pv, outer: !facing || !isLand(facing.terrain) }); // faces sea or the board edge
  }

  // Only layout-level data goes in the cache (no terrain or numbers): boards with the
  // same shape but different terrain share it. Read terrain from state.board.hexes.
  const geo = { hexVertices, vertices, edges, ports: portList };
  if (cache.size > 32) cache.clear();
  cache.set(key, geo);
  return geo;
}

/** Hexes that share a side with this hex and are on the board. */
export function hexNeighbors(board, hex) {
  const ids = new Set(board.hexes.map((h) => h.id));
  return SIDES.map((s) => hexId(...neighbor(hex.q, hex.r, s))).filter((id) => ids.has(id));
}
