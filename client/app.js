// Lobby client. Plain ES module, no build step.
// Served at /app.js; shared/ is served at /shared/, so this relative import works in the browser.
import { baseConfig } from './shared/config.js';

const $ = (id) => document.getElementById(id);
const TOKEN_KEY = 'catan.token';

// localStorage can throw in private mode; the lobby still works without it.
function loadToken() { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } }
function saveToken(t) { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ } }

let ws = null;
let state = null;            // latest lobby view from the server
let token = loadToken();
let rejoining = false;       // true while a token-only join is in flight
let retryTimer = null;
let backoff = 500;
let actionCounter = 0;
let replaced = false;

function actionId() {
  actionCounter += 1;
  return `${Date.now().toString(36)}-${actionCounter}`;
}

function wsUrl() {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${location.host}/ws`;
}

// Every intent carries clientActionId and expectedVersion (validated by the server from Phase 3).
function sendIntent(type, fields = {}) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return false;
  ws.send(JSON.stringify({ type, ...fields, clientActionId: actionId(), expectedVersion: state ? state.version : 0 }));
  return true;
}

function connect() {
  clearTimeout(retryTimer);
  retryTimer = null;
  if (replaced) return;
  if (ws && (ws.readyState === WebSocket.CONNECTING || ws.readyState === WebSocket.OPEN)) return;

  const sock = new WebSocket(wsUrl());
  ws = sock;

  sock.addEventListener('open', () => {
    if (ws !== sock) return;
    backoff = 500;
    $('banner').hidden = true;
    if (token) {
      rejoining = true;
      sendIntent('join', { token });
    }
  });

  sock.addEventListener('message', (ev) => {
    if (ws !== sock) return;
    let msg;
    try { msg = JSON.parse(ev.data); } catch { return; }
    if (msg.type === 'state') {
      state = msg.state;
      render();
    } else if (msg.type === 'joined') {
      rejoining = false;
      token = msg.token;
      saveToken(token);
      $('joinError').textContent = '';
    } else if (msg.type === 'left') {
      token = null;
      saveToken(null);
    } else if (msg.type === 'error') {
      if (rejoining) {
        // Saved token no longer matches a seat (e.g. the server restarted): join fresh.
        rejoining = false;
        token = null;
        saveToken(null);
        render();
      } else {
        $('joinError').textContent = msg.message;
      }
    }
  });

  sock.addEventListener('close', (ev) => {
    if (ws !== sock) return;
    ws = null;
    if (ev.code === 4000) {
      replaced = true;
      $('banner').textContent = 'This game is open in another tab.';
      $('banner').hidden = false;
      return;
    }
    $('banner').textContent = 'Reconnecting...';
    $('banner').hidden = false;
    retryTimer = setTimeout(connect, backoff);
    backoff = Math.min(backoff * 2, 2000);
  });
}

function render() {
  if (!state) return;
  const me = state.players.find((p) => p.id === state.you);

  $('joinCard').hidden = Boolean(me) || rejoining;
  $('youCard').hidden = !me;
  if (me) $('youName').textContent = me.name;

  const full = state.players.length >= state.maxPlayers;
  $('joinBtn').disabled = full && !me;
  $('count').textContent = `${state.players.length} of ${state.maxPlayers}`;

  const list = $('players');
  list.textContent = '';
  if (!state.players.length) {
    const li = document.createElement('li');
    li.className = 'muted';
    li.textContent = 'No one yet.';
    list.append(li);
  }
  for (const p of state.players) {
    const li = document.createElement('li');
    if (!p.connected) li.className = 'away';
    const dot = document.createElement('span');
    dot.className = 'dot';
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = p.name;
    li.append(dot, name);
    const tagText = p.id === state.you ? 'you' : p.connected ? '' : 'away';
    if (tagText) {
      const tag = document.createElement('span');
      tag.className = 'tag';
      tag.textContent = tagText;
      li.append(tag);
    }
    list.append(li);
  }

  const need = state.minPlayers - state.players.length;
  $('status').textContent = full && !me
    ? 'The game is full.'
    : need > 0
      ? `Waiting for ${need} more player${need === 1 ? '' : 's'} (${state.minPlayers}-${state.maxPlayers} can play).`
      : 'Waiting for the host to start the game.';
}

function join() {
  const name = $('nameInput').value.trim();
  if (!name) { $('joinError').textContent = 'Pick a name first.'; return; }
  if (!sendIntent('join', { name })) $('joinError').textContent = 'Not connected yet. Try again in a moment.';
}

$('nameInput').maxLength = baseConfig.maxNameLength;
$('joinBtn').addEventListener('click', join);
$('nameInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });
$('leaveBtn').addEventListener('click', () => sendIntent('leave'));

// iOS suspends the page on lock or app switch; reconnect as soon as it's visible again.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { backoff = 500; connect(); }
});
window.addEventListener('pageshow', () => { backoff = 500; connect(); });

connect();
