// The games people can pick in the main lobby (docs/DECISIONS.md 2026-12-22 "Main lobby").
// Pure data: the server checks picks against it and the pages list it.
// ready: false shows the game as "Coming soon": people can vote for it, the host can't open it.
export const GAMES = [
  { id: 'catan', name: 'Kocher Catan', icon: '🏝️', description: 'Settle, trade, and build. 3-4 players.', ready: true },
  { id: 'leadville', name: 'Leadville-opoly', icon: '🏔️', description: 'Buy the town, build cabins, bankrupt your family. 2-4 players.', ready: true },
];
export const gameById = (id) => GAMES.find((g) => g.id === id) || null;
