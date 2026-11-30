// Themes: the look of the game. The admin picks one for everyone; each phone remembers the
// last one it was sent (pass and play uses it). ?theme=NAME in the address overrides it.
import { THEMES, DEFAULT_THEME } from './shared/themes.js';

export { THEMES };
const KEY = 'catan.theme';
const known = (id) => THEMES.some((t) => t.id === id);

function saved() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

/**
 * Show a theme. `fromServer` is the admin's choice (remembered on this phone); without it the
 * phone's last remembered theme is used. A ?theme= in the address always wins.
 */
export function applyTheme(fromServer) {
  if (known(fromServer) && fromServer !== saved()) {
    try { localStorage.setItem(KEY, fromServer); } catch { /* private mode */ }
  }
  const fromUrl = new URLSearchParams(location.search).get('theme');
  const id = known(fromUrl) ? fromUrl : known(fromServer) ? fromServer : known(saved()) ? saved() : DEFAULT_THEME;
  document.documentElement.dataset.theme = id;
  return id;
}
