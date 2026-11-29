// Islands: boats on. A main island (12 hexes, with the desert) in the west and two small
// islands (4 and 3 hexes) across a channel to the east; sea all around.
// Same 19 land hexes and number tokens as the classic board, placed by search:
// no same terrains touching, no matching or 6/8 numbers touching, 6s and 8s on four
// resources, production 12-13 pips per resource; the north island has 14 pips, the
// south island 9, and each has a port. Setup settlements may go on any island.
export default {
  id: 'islands',
  name: 'Islands',
  description: 'A main island and two small islands across a channel. Build boats to reach them.',
  boats: true,
  hexes: [
    // Main island
    { q: 0, r: -2, terrain: 'wheat', number: 3 },
    { q: -1, r: -1, terrain: 'sheep', number: 6 },
    { q: 0, r: -1, terrain: 'ore', number: 4 },
    { q: -2, r: 0, terrain: 'wheat', number: 11 },
    { q: -1, r: 0, terrain: 'wood', number: 9 },
    { q: 0, r: 0, terrain: 'desert', number: null },
    { q: -2, r: 1, terrain: 'sheep', number: 3 },
    { q: -1, r: 1, terrain: 'brick', number: 10 },
    { q: 0, r: 1, terrain: 'wood', number: 9 },
    { q: -2, r: 2, terrain: 'wheat', number: 6 },
    { q: -1, r: 2, terrain: 'ore', number: 5 },
    { q: 0, r: 2, terrain: 'brick', number: 8 },
    // North island
    { q: 2, r: -3, terrain: 'wood', number: 10 },
    { q: 3, r: -3, terrain: 'wheat', number: 5 },
    { q: 2, r: -2, terrain: 'sheep', number: 4 },
    { q: 3, r: -2, terrain: 'brick', number: 9 },
    // South island
    { q: 2, r: 0, terrain: 'sheep', number: 11 },
    { q: 3, r: 0, terrain: 'wood', number: [2, 12] },
    { q: 2, r: 1, terrain: 'ore', number: 8 },
    // Sea
    { q: 0, r: -3, terrain: 'sea' }, { q: 1, r: -3, terrain: 'sea' },
    { q: -1, r: -2, terrain: 'sea' }, { q: 1, r: -2, terrain: 'sea' },
    { q: -2, r: -1, terrain: 'sea' }, { q: 1, r: -1, terrain: 'sea' }, { q: 2, r: -1, terrain: 'sea' }, { q: 3, r: -1, terrain: 'sea' },
    { q: -3, r: 0, terrain: 'sea' }, { q: 1, r: 0, terrain: 'sea' },
    { q: -3, r: 1, terrain: 'sea' }, { q: 1, r: 1, terrain: 'sea' },
    { q: -3, r: 2, terrain: 'sea' }, { q: 1, r: 2, terrain: 'sea' },
    { q: -3, r: 3, terrain: 'sea' }, { q: -2, r: 3, terrain: 'sea' }, { q: -1, r: 3, terrain: 'sea' }, { q: 0, r: 3, terrain: 'sea' },
  ],
  ports: [
    { q: 0, r: -2, side: 'NE', type: 'wheat' },
    { q: -1, r: -1, side: 'W', type: 'brick' },
    { q: -2, r: 0, side: 'W', type: '3:1' },
    { q: -2, r: 1, side: 'SW', type: '3:1' },
    { q: 0, r: 2, side: 'SW', type: '3:1' },
    { q: 0, r: 1, side: 'E', type: '3:1' },
    { q: 0, r: -1, side: 'E', type: 'sheep' },
    { q: 2, r: -3, side: 'NW', type: 'wood' },
    { q: 2, r: 1, side: 'SW', type: 'ore' },
  ],
};
