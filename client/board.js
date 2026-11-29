// SVG board. Pointy-top hexes in axial coordinates; geometry comes from the shared code.
// The board is drawn as SVG markup inside a <div>; the HTML parser puts it in the SVG
// namespace. Taps are found by data attributes (data-v vertex, data-e edge, data-h hex).
import { getGeometry, hexNumbers } from './shared/board.js';

const S = 10;               // hex radius in SVG units
const SQ3 = Math.sqrt(3);

export const TERRAIN = {
  wood: { fill: '#3f7d45', label: 'Wood' },
  brick: { fill: '#c0643a', label: 'Brick' },
  sheep: { fill: '#9fcf6a', label: 'Sheep' },
  wheat: { fill: '#e9c64e', label: 'Wheat' },
  ore: { fill: '#8f93a1', label: 'Ore' },
  desert: { fill: '#dcc896', label: 'Desert' },
  sea: { fill: '#4b8fc4', label: 'Sea' },
};

export const ICON = { wood: '🌲', brick: '🧱', sheep: '🐑', wheat: '🌾', ore: '🪨' };

// Okabe-Ito based: distinct with red-green color blindness. Older saves may use the
// first set of names, so those still map to something.
export const PLAYER_COLORS = {
  blue: '#0072b2', orange: '#e69f00', white: '#f4f1ea', black: '#2b2b2e', pink: '#cc79a7', sky: '#56b4e9',
  red: '#d55e00', green: '#009e73', brown: '#8a5a33',
};
const FALLBACK = ['#0072b2', '#e69f00', '#f4f1ea', '#2b2b2e', '#cc79a7', '#56b4e9'];

/** A player's color; an unknown name (e.g. from an older save) still gets a distinct color, never grey. */
export function playerColor(p, index = 0) {
  return PLAYER_COLORS[p.color] || FALLBACK[(p.seat ?? index) % FALLBACK.length];
}
export const COLOR_NAMES = { blue: 'Blue', orange: 'Orange', white: 'White', black: 'Black', pink: 'Pink', sky: 'Sky blue' };

/** Text color that reads on top of a player color. */
export function inkOn(colorName) {
  return ['black', 'blue', 'red', 'green', 'brown'].includes(colorName) ? '#fff' : '#1f1b16';
}

/** Short labels so players never depend on color alone: first letter, or two if needed. */
export function playerLabels(players) {
  const out = {};
  for (const p of players) {
    const name = p.name.trim();
    let len = 1;
    while (len < 3 && players.some((o) => o.id !== p.id && o.name.trim().slice(0, len).toUpperCase() === name.slice(0, len).toUpperCase())) len++;
    out[p.id] = name.slice(0, len).toUpperCase() || '?';
  }
  return out;
}

const PIPS = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 };

export function hexCenter(q, r) {
  return [S * SQ3 * (q + r / 2), S * 1.5 * r];
}

export function vertexPos(vid) {
  const [q, r, c] = vid.split(',');
  const [x, y] = hexCenter(Number(q), Number(r));
  return [x, y + (c === 'N' ? -S : S)];
}

function edgeEnds(geo, eid) {
  return geo.edges[eid].v.map(vertexPos);
}

const f = (n) => Math.round(n * 100) / 100;

function hexPoints(q, r, scale = 1) {
  const [cx, cy] = hexCenter(q, r);
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 180) * (60 * i - 90);
    pts.push(`${f(cx + S * scale * Math.cos(a))},${f(cy + S * scale * Math.sin(a))}`);
  }
  return pts.join(' ');
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Pixel textures for the Retro theme (themes.css picks them with fill: url(#px-...)).
// Each is a tiny tile: a base colour with a few darker and lighter "pixels".
const PIXEL_TILES = {
  wood: ['#2f6a35', '#24552a', '#3f8546'],
  brick: ['#b4552f', '#8e3f22', '#d0704a'],
  sheep: ['#8fc45c', '#76a947', '#b0dc80'],
  wheat: ['#e3b93c', '#c99a26', '#f4d76c'],
  ore: ['#868a99', '#6b6f7d', '#a7abb9'],
  desert: ['#d6bf86', '#bea56b', '#e9d6a4'],
  sea: ['#2f63a8', '#28568f', '#4a82c6'],
};
function pixelPatterns() {
  const p = 0.8; // one "pixel" in board units
  const tiles = Object.entries(PIXEL_TILES).map(([name, [base, dark, light]]) =>
    `<pattern id="px-${name}" width="${p * 6}" height="${p * 6}" patternUnits="userSpaceOnUse">`
    + `<rect width="${p * 6}" height="${p * 6}" fill="${base}"/>`
    + `<rect x="${p}" y="${p}" width="${p}" height="${p}" fill="${dark}"/>`
    + `<rect x="${p * 4}" y="${p * 2}" width="${p}" height="${p}" fill="${light}"/>`
    + `<rect x="${p * 2}" y="${p * 4}" width="${p * 2}" height="${p}" fill="${dark}"/>`
    + `<rect x="${p * 5}" y="${p * 5}" width="${p}" height="${p}" fill="${light}"/>`
    + '</pattern>').join('');
  return `<defs>${tiles}</defs>`;
}

/** Bounds of the whole board in SVG units, with room for ports. */
export function boardBounds(board) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const h of board.hexes) {
    const [x, y] = hexCenter(h.q, h.r);
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  const m = S * 1.9;
  return { x: minX - m, y: minY - m, w: maxX - minX + 2 * m, h: maxY - minY + 2 * m };
}

function house(x, y, color, city, label, ink, dark) {
  return houseShape(x, y, color, city, dark) +
    `<text class="piece-label${city ? ' city' : ''}" x="${f(x + (city ? 0.3 : 0))}" y="${f(y + (city ? 0.7 : 0.55))}" fill="${ink}">${esc(label)}</text>`;
}

function houseShape(x, y, color, city, dark) {
  const cls = dark ? 'piece dark' : 'piece';
  const k = city ? 1.3 : 1.05;
  const w = 3.2 * k, h = 2.6 * k, roof = 2 * k;
  if (!city) {
    const pts = [[x - w / 2, y + h / 2], [x - w / 2, y - h / 2 + 0.3], [x, y - h / 2 - roof + 0.6], [x + w / 2, y - h / 2 + 0.3], [x + w / 2, y + h / 2]];
    return `<polygon class="${cls}" points="${pts.map((p) => p.map(f).join(',')).join(' ')}" fill="${color}"/>`;
  }
  const pts = [[x - w / 2 - 0.8, y + h / 2], [x - w / 2 - 0.8, y - h / 2 + 0.2], [x - 0.6, y - h / 2 + 0.2], [x - 0.6, y - h / 2 - 1.2], [x + 0.6, y - h / 2 - 2.4],
    [x + w / 2 + 0.6, y - h / 2 - 1.2], [x + w / 2 + 0.6, y + h / 2]];
  return `<polygon class="${cls}" points="${pts.map((p) => p.map(f).join(',')).join(' ')}" fill="${color}"/>`;
}

/**
 * SVG markup for the board.
 * hl: { vertices: [vid], edges: [eid], hexes: [hexId], selected: id }
 */
export function renderBoard(game, hl = {}) {
  const board = game.board;
  const geo = getGeometry(board);
  const colorOf = {};
  const labels = playerLabels(game.players);
  const nameOfColor = {};
  game.players.forEach((p, i) => { colorOf[p.id] = playerColor(p, i); nameOfColor[p.id] = p.color; });
  const out = [];

  // Sea backdrop
  const b = boardBounds(board);
  out.push(pixelPatterns());
  out.push(`<rect x="${f(b.x)}" y="${f(b.y)}" width="${f(b.w)}" height="${f(b.h)}" rx="6" class="sea"/>`);

  // Hexes
  const hexHL = new Set(hl.hexes || []);
  const rolled = new Set(hl.rolled || []);
  for (const h of board.hexes) {
    const t = TERRAIN[h.terrain] || TERRAIN.desert;
    out.push(`<polygon class="hex t-${h.terrain}" points="${hexPoints(h.q, h.r, 0.97)}" fill="${t.fill}"/>`);
    if (rolled.has(h.id)) out.push(`<polygon class="rolled-hex" points="${hexPoints(h.q, h.r, 0.86)}"/>`);
    if (hl.flash === h.id) out.push(`<polygon class="flash-hex" points="${hexPoints(h.q, h.r, 0.92)}"/>`);
    const [cx, cy] = hexCenter(h.q, h.r);
    if (h.terrain !== 'desert' && ICON[h.terrain]) {
      out.push(`<text class="hex-icon" x="${f(cx)}" y="${f(cy - 4.6)}">${ICON[h.terrain]}</text>`);
    }
    const nums = hexNumbers(h);
    if (nums.length) {
      const red = nums.some((n) => n === 6 || n === 8);
      out.push(`<circle class="token${red ? ' red' : ''}" cx="${f(cx)}" cy="${f(cy + 1)}" r="3.6"/>`);
      const label = nums.join('/');
      out.push(`<text class="num${red ? ' red' : ''}${nums.length > 1 ? ' multi' : ''}" x="${f(cx)}" y="${f(cy + 1.2)}">${label}</text>`);
      const pips = nums.reduce((n, x) => n + (PIPS[x] || 0), 0);
      for (let i = 0; i < pips; i++) {
        out.push(`<circle class="pip${red ? ' red' : ''}" cx="${f(cx + (i - (pips - 1) / 2) * 0.9)}" cy="${f(cy + 3.4)}" r="0.32"/>`);
      }
    }
  }

  // Ports: a small badge just outside the side, with lines to its two corners.
  for (const p of geo.ports) {
    const [a, c] = p.vertices.map(vertexPos);
    const [hx, hy] = hexCenter(p.q, p.r);
    const mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2;
    const dx = mx - hx, dy = my - hy, len = Math.hypot(dx, dy);
    const px = mx + (dx / len) * 5.2, py = my + (dy / len) * 5.2;
    out.push(`<line class="port-line" x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(px)}" y2="${f(py)}"/>`);
    out.push(`<line class="port-line" x1="${f(c[0])}" y1="${f(c[1])}" x2="${f(px)}" y2="${f(py)}"/>`);
    out.push(`<circle class="port" cx="${f(px)}" cy="${f(py)}" r="3.4"/>`);
    if (p.type === '3:1') {
      out.push(`<text class="port-text" x="${f(px)}" y="${f(py + 0.2)}">3:1</text>`);
    } else {
      out.push(`<text class="port-icon" x="${f(px)}" y="${f(py - 0.7)}">${ICON[p.type] || '?'}</text>`);
      out.push(`<text class="port-small" x="${f(px)}" y="${f(py + 2.1)}">2:1</text>`);
    }
  }

  // Robber
  const rh = board.hexes.find((h) => h.id === board.robberHex);
  if (rh) {
    const [cx, cy] = hexCenter(rh.q, rh.r);
    const x = cx + 4.4, y = cy + 0.5;
    out.push(`<g class="robber"><ellipse cx="${f(x)}" cy="${f(y + 2.6)}" rx="2" ry="0.8"/><path d="M${f(x - 1.6)},${f(y + 2.6)} Q${f(x - 1.4)},${f(y - 1)} ${f(x)},${f(y - 1)} Q${f(x + 1.4)},${f(y - 1)} ${f(x + 1.6)},${f(y + 2.6)} Z"/><circle cx="${f(x)}" cy="${f(y - 2)}" r="1.3"/></g>`);
  }

  // Boats: a small sailboat on the middle of the edge, in the owner's color.
  for (const [eid, owner] of Object.entries(board.boats || {})) {
    const [[x1, y1], [x2, y2]] = edgeEnds(geo, eid);
    const x = (x1 + x2) / 2, y = (y1 + y2) / 2;
    const ink = nameOfColor[owner] === 'black' ? '#f4f1ea' : '#1f1b16';
    out.push(`<g class="boat" transform="translate(${f(x)} ${f(y)})">`
      + `<path d="M-2.4,0.4 L2.4,0.4 L1.5,1.7 L-1.5,1.7 Z" fill="${colorOf[owner]}" stroke="${ink}" stroke-width=".35" stroke-linejoin="round"/>`
      + `<path d="M-0.1,0.3 L-0.1,-2.6 L1.9,0 Z" fill="${colorOf[owner]}" stroke="${ink}" stroke-width=".3" stroke-linejoin="round"/>`
      + '</g>');
  }

  // Roads
  for (const [eid, owner] of Object.entries(board.roads)) {
    const [[x1, y1], [x2, y2]] = edgeEnds(geo, eid);
    const sx = x1 + (x2 - x1) * 0.14, sy = y1 + (y2 - y1) * 0.14, ex = x2 - (x2 - x1) * 0.14, ey = y2 - (y2 - y1) * 0.14;
    const darkRoad = nameOfColor[owner] === 'black';
    out.push(`<line class="road-outline${darkRoad ? ' dark' : ''}" x1="${f(sx)}" y1="${f(sy)}" x2="${f(ex)}" y2="${f(ey)}"/>`);
    out.push(`<line class="road" stroke="${colorOf[owner]}" x1="${f(sx)}" y1="${f(sy)}" x2="${f(ex)}" y2="${f(ey)}"/>`);
  }

  // City walls: a stone base under the city, edged in the owner's color.
  for (const [vid, owner] of Object.entries(board.walls || {})) {
    const [x, y] = vertexPos(vid);
    // Base wall plus a tower on each side of the city, so it shows around the city.
    const tower = (tx) => `<path class="wall" d="M${f(tx)},${f(y + 3.2)} v-5 h.55 v.6 h.55 v-.6 h.55 v.6 h.55 v-.6 h.55 v5 z" stroke="${colorOf[owner]}"/>`;
    out.push(`<rect class="wall" x="${f(x - 4.6)}" y="${f(y + 0.5)}" width="9.2" height="2.7" rx=".4" stroke="${colorOf[owner]}"/>`);
    out.push(tower(x - 5.2), tower(x + 2.45));
  }

  // Buildings
  for (const [vid, bld] of Object.entries(board.buildings)) {
    const [x, y] = vertexPos(vid);
    out.push(house(x, y, colorOf[bld.owner], bld.type === 'city', labels[bld.owner], inkOn(nameOfColor[bld.owner]), nameOfColor[bld.owner] === 'black'));
  }

  // Highlights and tap targets (drawn last so they sit on top).
  for (const id of hexHL) {
    const h = board.hexes.find((x) => x.id === id);
    if (!h) continue;
    const sel = hl.selected === id ? ' selected' : '';
    out.push(`<polygon class="hl-hex${sel}" data-h="${esc(id)}" points="${hexPoints(h.q, h.r, 0.9)}"/>`);
  }
  for (const eid of hl.edges || []) {
    const [[x1, y1], [x2, y2]] = edgeEnds(geo, eid);
    const sel = hl.selected === eid ? ' selected' : '';
    // Dark underlay + bright top line: visible on every terrain color.
    out.push(`<line class="hl-edge-under${sel}" x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}"/>`);
    out.push(`<line class="hl-edge${sel}" x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}"/>`);
    out.push(`<line class="hit-edge" data-e="${esc(eid)}" x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}"/>`);
  }
  for (const vid of hl.vertices || []) {
    const [x, y] = vertexPos(vid);
    const sel = hl.selected === vid ? ' selected' : '';
    out.push(`<circle class="hl-vertex-ring${sel}" cx="${f(x)}" cy="${f(y)}" r="${sel ? 3.3 : 2.7}"/>`);
    out.push(`<circle class="hl-vertex${sel}" cx="${f(x)}" cy="${f(y)}" r="${sel ? 2.3 : 1.8}"/>`);
    out.push(`<circle class="hit-vertex" data-v="${esc(vid)}" cx="${f(x)}" cy="${f(y)}" r="${S / 2}"/>`);
  }
  return out.join('');
}

/**
 * Board view controller: zoom buttons, one-finger drag to pan, taps on highlighted spots.
 * container: element that receives the SVG. onTap({ v | e | h }).
 */
export function createBoardView(container, onTap) {
  let zoom = 1;
  let center = null;      // [x, y] in SVG units
  let bounds = null;
  let drag = null;

  function viewBox() {
    const rect = container.getBoundingClientRect();
    const aspect = rect.width && rect.height ? rect.width / rect.height : 1;
    // Fit the whole board at zoom 1, keeping the container's aspect ratio.
    let w = bounds.w, h = bounds.h;
    if (w / h > aspect) h = w / aspect; else w = h * aspect;
    w /= zoom; h /= zoom;
    return { x: center[0] - w / 2, y: center[1] - h / 2, w, h };
  }

  function apply() {
    const svg = container.querySelector('svg');
    if (!svg || !bounds) return;
    const vb = viewBox();
    svg.setAttribute('viewBox', `${f(vb.x)} ${f(vb.y)} ${f(vb.w)} ${f(vb.h)}`);
  }

  function clampCenter() {
    const cx = bounds.x + bounds.w / 2, cy = bounds.y + bounds.h / 2;
    const maxDx = (bounds.w / 2) * (1 - 1 / zoom), maxDy = (bounds.h / 2) * (1 - 1 / zoom);
    center[0] = Math.min(cx + maxDx, Math.max(cx - maxDx, center[0]));
    center[1] = Math.min(cy + maxDy, Math.max(cy - maxDy, center[1]));
  }

  container.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY, moved: false, start: center.slice(), id: e.pointerId };
  });
  container.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 8) return;
    drag.moved = true;
    if (zoom === 1) return;
    const rect = container.getBoundingClientRect();
    const vb = viewBox();
    center = [drag.start[0] - (dx * vb.w) / rect.width, drag.start[1] - (dy * vb.h) / rect.height];
    clampCenter();
    apply();
  });
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const wasTap = !drag.moved;
    drag = null;
    if (!wasTap || e.type === 'pointercancel') return;
    const target = document.elementFromPoint(e.clientX, e.clientY);
    const hit = target && target.closest('[data-v],[data-e],[data-h]');
    if (!hit || !container.contains(hit)) return;
    onTap({ v: hit.dataset.v, e: hit.dataset.e, h: hit.dataset.h });
  };
  container.addEventListener('pointerup', end);
  container.addEventListener('pointercancel', end);

  return {
    render(game, hl) {
      const nb = boardBounds(game.board);
      if (!bounds || nb.w !== bounds.w || nb.h !== bounds.h) {
        bounds = nb;
        center = [nb.x + nb.w / 2, nb.y + nb.h / 2];
        zoom = 1;
      }
      container.innerHTML = `<svg preserveAspectRatio="xMidYMid meet" role="img" aria-label="Game board">${renderBoard(game, hl)}</svg>`;
      apply();
    },
    zoomBy(factor) {
      if (!bounds) return;
      zoom = Math.min(3, Math.max(1, zoom * factor));
      clampCenter();
      apply();
    },
    fit() {
      if (!bounds) return;
      zoom = 1;
      center = [bounds.x + bounds.w / 2, bounds.y + bounds.h / 2];
      apply();
    },
    get zoom() { return zoom; },
    resize: apply,
  };
}
