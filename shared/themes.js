// The looks the admin can pick for everyone (docs/DECISIONS.md 2026-11-30 "Themes").
// Pure data: used by the server to check the choice and by the pages to list it.
export const THEMES = [
  { id: 'classic', name: 'Classic', description: 'Warm and simple: the original look.' },
  { id: 'retro', name: 'Retro Pixel', description: 'Chunky pixel board and bold panels, like an old handheld game.' },
  { id: 'sleek', name: 'Sleek', description: 'Dark, glassy, and minimal.' },
  { id: 'tabletop', name: 'Tabletop', description: 'Wooden table, parchment cards, like the real board game.' },
];
export const DEFAULT_THEME = 'classic';
