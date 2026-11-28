// Longest Road (docs/RULES.md "Longest Road").
import { getGeometry } from './board.js';

/**
 * Longest trail along the player's roads: no edge twice, vertices may repeat (loops count).
 * An opponent's settlement or city on a vertex breaks the route there.
 */
export function longestRoadLength(board, playerId) {
  const geo = getGeometry(board);
  const mine = Object.keys(board.roads).filter((e) => board.roads[e] === playerId);
  if (!mine.length) return 0;
  const blocked = (vid) => {
    const b = board.buildings[vid];
    return b && b.owner !== playerId;
  };
  const used = new Set();
  let best = 0;

  function walk(vid, len) {
    if (len > best) best = len;
    if (len > 0 && blocked(vid)) return; // can end here, can't pass through
    for (const eid of geo.vertices[vid].edges) {
      if (used.has(eid) || board.roads[eid] !== playerId) continue;
      used.add(eid);
      const e = geo.edges[eid];
      walk(e.v[0] === vid ? e.v[1] : e.v[0], len + 1);
      used.delete(eid);
    }
  }

  const starts = new Set();
  for (const eid of mine) for (const v of geo.edges[eid].v) starts.add(v);
  for (const v of starts) walk(v, 0);
  return best;
}

/**
 * Award rule after any change:
 *  - holder still tied for longest (and at least min): keeps it
 *  - otherwise exactly one player longest with min+: takes it
 *  - otherwise no one holds it
 */
export function nextLongestRoadHolder(lengths, holder, min) {
  const max = Math.max(0, ...Object.values(lengths));
  if (holder && lengths[holder] >= min && lengths[holder] === max) return holder;
  if (max < min) return null;
  const top = Object.keys(lengths).filter((p) => lengths[p] === max);
  return top.length === 1 ? top[0] : null;
}
