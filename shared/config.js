// Base rules config. Every count, cost, and limit lives here (CLAUDE.md hard rule 5).
// Phase 1 only needs the player counts; Phase 2 fills in the rest from docs/RULES.md.
// Pure module: runs unchanged in Node and Safari (no node: or package imports).

export const baseConfig = {
  minPlayers: 3,
  maxPlayers: 4,
  maxNameLength: 16,
};
