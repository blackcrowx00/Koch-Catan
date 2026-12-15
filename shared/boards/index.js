// The map catalog. Each map is data (see the files here); the admin picks one per game.
// A test checks every fixed map against the board rules (tests/engine/maps.test.js).
import base from './base.js';
import lake from './lake.js';
import highlands from './highlands.js';
import islands from './islands.js';
import { generateRandomIslands } from './random-islands.js';
import { generateTwoCoasts } from './two-coasts.js';
import { TRIANGLE_LAKE, BIG_ISLAND, SEAFARER_ISLES, GRAND_ARCHIPELAGO } from './photo-maps.js';

export const BOARDS = {
  base,
  // Drawn from the game's seed when the game starts (see boards/random.js).
  random: { id: 'random', name: 'Random', description: 'Terrain, numbers, and ports shuffled: a new board every game.', random: true },
  lake,
  highlands,
  islands,
  // Generated from the game's seed when the game starts.
  'random-islands': {
    id: 'random-islands', name: 'Random Islands', boats: true, random: true, generate: generateRandomIslands,
    description: 'A new archipelago every game: a main island and 2-3 small ones. Build boats to reach them.',
  },
  'two-coasts': {
    id: 'two-coasts', name: 'Two Coasts', boats: true, random: true, generate: generateTwoCoasts,
    description: 'From the family table: two big coasts, a sea channel, and a small island in the middle. Tiles shuffled every game.',
  },
  // Test maps (beta: true): from photos of family games, not yet played; listed last and
  // marked "test map" in every menu until they're promoted.
  'triangle-lake': TRIANGLE_LAKE,
  'big-island': BIG_ISLAND,
  'seafarer-isles': SEAFARER_ISLES,
  'grand-archipelago': GRAND_ARCHIPELAGO,
};

// One emoji per map, shown next to its name in the lobby and menus.
export const MAP_ICONS = {
  base: '🗺️', random: '🎲', lake: '💧', highlands: '⛰️', islands: '🏝️', 'random-islands': '🌊', 'two-coasts': '🏖️',
  'triangle-lake': '🔺', 'big-island': '🌄', 'seafarer-isles': '🧭', 'grand-archipelago': '🗾',
};

/** Name, emoji, and description of every map, for menus. */
export function mapList() {
  return Object.entries(BOARDS).map(([id, b]) => ({ id, name: b.name || id, icon: MAP_ICONS[id] || '🗺️', description: b.description || '', boats: Boolean(b.boats), beta: Boolean(b.beta) }));
}
