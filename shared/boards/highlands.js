// Highlands: the base board's shape with ore and wheat toward the middle (good for
// cities) and the desert on the edge.
// Found by search: no same terrains touching, no matching or 6/8 numbers touching,
// 6s and 8s on four different resources, production 12-13 pips per resource.
import base from './base.js';

export default {
  id: 'highlands',
  name: 'Highlands',
  description: 'Ore and wheat in the middle, the desert on the edge. A city-building map.',
  hexes: [
    { q: 0, r: -2, terrain: 'wood', number: [2, 12] },
    { q: 1, r: -2, terrain: 'sheep', number: 4 },
    { q: 2, r: -2, terrain: 'wood', number: 5 },

    { q: -1, r: -1, terrain: 'brick', number: 6 },
    { q: 0, r: -1, terrain: 'ore', number: 5 },
    { q: 1, r: -1, terrain: 'wheat', number: 8 },
    { q: 2, r: -1, terrain: 'sheep', number: 3 },

    { q: -2, r: 0, terrain: 'desert', number: null },
    { q: -1, r: 0, terrain: 'wood', number: 11 },
    { q: 0, r: 0, terrain: 'brick', number: 9 },
    { q: 1, r: 0, terrain: 'ore', number: 4 },
    { q: 2, r: 0, terrain: 'wheat', number: 9 },

    { q: -2, r: 1, terrain: 'brick', number: 10 },
    { q: -1, r: 1, terrain: 'ore', number: 6 },
    { q: 0, r: 1, terrain: 'wheat', number: 3 },
    { q: 1, r: 1, terrain: 'sheep', number: 10 },

    { q: -2, r: 2, terrain: 'wheat', number: 11 },
    { q: -1, r: 2, terrain: 'sheep', number: 9 },
    { q: 0, r: 2, terrain: 'wood', number: 8 },
  ],
  ports: base.ports.map((p) => ({ ...p })),
};
