// The map catalog. Each map is data (see the files here); the admin picks one per game.
// A test checks every fixed map against the board rules (tests/engine/maps.test.js).
import base from './base.js';
import lake from './lake.js';
import highlands from './highlands.js';
import islands from './islands.js';

export const BOARDS = {
  base,
  // Drawn from the game's seed when the game starts (see boards/random.js).
  random: { id: 'random', name: 'Random', description: 'Terrain, numbers, and ports shuffled: a new board every game.', random: true },
  lake,
  highlands,
  islands,
};

/** Name and description of every map, for menus. */
export function mapList() {
  return Object.entries(BOARDS).map(([id, b]) => ({ id, name: b.name || id, description: b.description || '', boats: Boolean(b.boats) }));
}
