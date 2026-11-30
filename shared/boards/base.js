// Fixed base board, copied from docs/RULES.md ("Fixed base board"). Data, not code.
export default {
  id: 'base',
  name: 'Classic',
  description: 'The same board every game, from the rules: 2/12 on the bottom ore hex.',
  hexes: [
    { q: 0, r: -2, terrain: 'sheep', number: 11 },
    { q: 1, r: -2, terrain: 'ore', number: 9 },
    { q: 2, r: -2, terrain: 'wood', number: 4 },

    { q: -1, r: -1, terrain: 'brick', number: 9 },
    { q: 0, r: -1, terrain: 'wood', number: 3 },
    { q: 1, r: -1, terrain: 'sheep', number: 10 },
    { q: 2, r: -1, terrain: 'wheat', number: 5 },

    { q: -2, r: 0, terrain: 'wheat', number: 11 },
    { q: -1, r: 0, terrain: 'ore', number: 6 },
    { q: 0, r: 0, terrain: 'desert', number: null },
    { q: 1, r: 0, terrain: 'brick', number: 4 },
    { q: 2, r: 0, terrain: 'wood', number: 8 },

    { q: -2, r: 1, terrain: 'sheep', number: 10 },
    { q: -1, r: 1, terrain: 'wheat', number: 5 },
    { q: 0, r: 1, terrain: 'sheep', number: 8 },
    { q: 1, r: 1, terrain: 'wheat', number: 3 },

    { q: -2, r: 2, terrain: 'brick', number: 6 },
    { q: -1, r: 2, terrain: 'ore', number: [2, 12] }, // 2 and 12 share a hex (family rule)
    { q: 0, r: 2, terrain: 'wood', number: 9 },
  ],
  // type: '3:1' or the resource of a 2:1 port.
  ports: [
    { q: -2, r: 0, side: 'NW', type: '3:1' },
    { q: 0, r: -2, side: 'W', type: 'wheat' },
    { q: 1, r: -2, side: 'NE', type: '3:1' },
    { q: 2, r: -2, side: 'E', type: 'ore' },
    { q: 2, r: 0, side: 'NE', type: 'sheep' },
    { q: 1, r: 1, side: 'SE', type: '3:1' },
    { q: 0, r: 2, side: 'SW', type: 'brick' },
    { q: -2, r: 2, side: 'SE', type: 'wood' },
    { q: -2, r: 1, side: 'W', type: '3:1' },
  ],
};
