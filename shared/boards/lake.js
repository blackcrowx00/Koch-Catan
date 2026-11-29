// Lake: the base board's shape with a lake in the middle and no desert.
// 18 land hexes; the robber starts off the board until the first 7.
// Found by search: no same terrains touching, no matching or 6/8 numbers touching,
// 6s and 8s on four different resources, production 12-13 pips per resource.
import base from './base.js';

export default {
  id: 'lake',
  name: 'Lake',
  description: 'A lake in the middle instead of the desert. The robber starts off the board.',
  hexes: [
    { q: 0, r: -2, terrain: 'wheat', number: 10 },
    { q: 1, r: -2, terrain: 'brick', number: 9 },
    { q: 2, r: -2, terrain: 'sheep', number: 5 },

    { q: -1, r: -1, terrain: 'sheep', number: 8 },
    { q: 0, r: -1, terrain: 'wood', number: 3 },
    { q: 1, r: -1, terrain: 'wheat', number: 8 },
    { q: 2, r: -1, terrain: 'wood', number: 4 },

    { q: -2, r: 0, terrain: 'ore', number: 9 },
    { q: -1, r: 0, terrain: 'brick', number: 10 },
    { q: 0, r: 0, terrain: 'sea' },
    { q: 1, r: 0, terrain: 'sheep', number: 3 },
    { q: 2, r: 0, terrain: 'wheat', number: 11 },

    { q: -2, r: 1, terrain: 'wood', number: 6 },
    { q: -1, r: 1, terrain: 'wheat', number: 11 },
    { q: 0, r: 1, terrain: 'wood', number: 4 },
    { q: 1, r: 1, terrain: 'brick', number: 6 },

    { q: -2, r: 2, terrain: 'ore', number: 5 },
    { q: -1, r: 2, terrain: 'sheep', number: [2, 12] },
    { q: 0, r: 2, terrain: 'ore', number: 9 },
  ],
  ports: base.ports.map((p) => ({ ...p })),
};
