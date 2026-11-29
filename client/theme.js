// Themes: the look of the game. Each phone picks its own (saved on that phone);
// ?theme=NAME in the address overrides it (handy for trying one out).
export const THEMES = [
  { id: 'classic', name: 'Classic', description: 'Warm and simple: the original look.' },
  { id: 'retro', name: 'Retro Pixel', description: 'Chunky pixel board and bold panels, like an old handheld game.' },
  { id: 'sleek', name: 'Sleek', description: 'Dark, glassy, and minimal.' },
  { id: 'neon', name: '80s Neon', description: 'Synthwave grid, glowing magenta and cyan.' },
  { id: 'tabletop', name: 'Tabletop', description: 'Wooden table, parchment cards, like the real board game.' },
];
const KEY = 'catan.theme';

export function currentTheme() {
  const fromUrl = new URLSearchParams(location.search).get('theme');
  if (fromUrl && THEMES.some((t) => t.id === fromUrl)) return fromUrl;
  try { return localStorage.getItem(KEY) || 'classic'; } catch { return 'classic'; }
}

export function applyTheme(id = currentTheme()) {
  document.documentElement.dataset.theme = id;
  return id;
}

export function saveTheme(id) {
  try { localStorage.setItem(KEY, id); } catch { /* private mode */ }
  applyTheme(id);
}
