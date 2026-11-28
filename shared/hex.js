// Pointy-top axial hex geometry. Hex (q, r). Side directions match docs/RULES.md.
//
// Each vertex is owned by exactly one hex as its N or S corner, so a vertex id is
// "q,r,N" or "q,r,S". An edge id is its two vertex ids, sorted, joined by "|".

export const DIRS = {
  E: [1, 0], NE: [1, -1], NW: [0, -1], W: [-1, 0], SW: [-1, 1], SE: [0, 1],
};
export const SIDES = Object.keys(DIRS);
export const CORNERS = ['N', 'NE', 'SE', 'S', 'SW', 'NW'];

/** The two corners at the ends of each side. */
export const SIDE_CORNERS = {
  NE: ['N', 'NE'], E: ['NE', 'SE'], SE: ['SE', 'S'], SW: ['S', 'SW'], W: ['SW', 'NW'], NW: ['NW', 'N'],
};

export const hexId = (q, r) => `${q},${r}`;

export function neighbor(q, r, side) {
  const [dq, dr] = DIRS[side];
  return [q + dq, r + dr];
}

/** Vertex ids of a hex's six corners. */
export function cornerIds(q, r) {
  return {
    N: `${q},${r},N`,
    NE: `${q + 1},${r - 1},S`,
    SE: `${q},${r + 1},N`,
    S: `${q},${r},S`,
    SW: `${q - 1},${r + 1},N`,
    NW: `${q},${r - 1},S`,
  };
}

export function edgeId(a, b) {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

/** Edge id of one side of a hex. */
export function sideEdgeId(q, r, side) {
  const c = cornerIds(q, r);
  const [a, b] = SIDE_CORNERS[side];
  return edgeId(c[a], c[b]);
}
