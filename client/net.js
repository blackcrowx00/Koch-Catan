// Connection to the game server (docs/SPEC.md "Client").
// - ws or wss from location.protocol; relative URL
// - client heartbeat: ping every 10 s; no pong within 5 s -> close and reconnect
// - reconnect on close, on visibilitychange (visible), and on pageshow; backoff 0.5 s to 2 s
// - every intent carries clientActionId and expectedVersion
// - the server sends a full snapshot on every connect; callers replace state wholesale

const TOKEN_KEY = 'catan.token';
const PING_MS = 10000;
const PONG_WAIT_MS = 5000;

function load(key) { try { return localStorage.getItem(key); } catch { return null; } }
function store(key, value) {
  try { if (value) localStorage.setItem(key, value); else localStorage.removeItem(key); } catch { /* private mode */ }
}

function randomId() {
  // crypto.randomUUID needs HTTPS; getRandomValues works over plain HTTP.
  const b = new Uint8Array(8);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

export function createConnection(handlers, { player = true } = {}) {
  let ws = null;
  let version = 0;
  let backoff = 500;
  let retryTimer = null;
  let pingTimer = null;
  let pongTimer = null;
  let replaced = false;
  let token = load(TOKEN_KEY);
  // The admin page shares localStorage with player tabs in the same browser: never join as a player there.
  let autoJoin = player && Boolean(token);
  const session = randomId();
  let counter = 0;

  const status = (s) => handlers.onStatus && handlers.onStatus(s);

  function url() {
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const path = location.pathname.replace(/[^/]*$/, '');
    return `${proto}//${location.host}${path}ws`;
  }

  function stopTimers() {
    clearInterval(pingTimer);
    clearTimeout(pongTimer);
    pingTimer = pongTimer = null;
  }

  function scheduleRetry() {
    if (retryTimer || replaced) return;
    retryTimer = setTimeout(() => { retryTimer = null; connect(); }, backoff);
    backoff = Math.min(backoff * 2, 2000);
  }

  function dropSocket() {
    const s = ws;
    ws = null;
    stopTimers();
    if (s) { try { s.close(); } catch { /* ignore */ } }
    status('offline');
    scheduleRetry();
  }

  function ping() {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ type: 'ping', t: Date.now() }));
    clearTimeout(pongTimer);
    pongTimer = setTimeout(dropSocket, PONG_WAIT_MS);
  }

  function connect() {
    clearTimeout(retryTimer);
    retryTimer = null;
    if (replaced) return;
    if (ws && (ws.readyState === WebSocket.CONNECTING || ws.readyState === WebSocket.OPEN)) return;
    status('connecting');
    let sock;
    try { sock = new WebSocket(url()); } catch { scheduleRetry(); return; }
    ws = sock;

    sock.onopen = () => {
      if (ws !== sock) return;
      backoff = 500;
      status('online');
      pingTimer = setInterval(ping, PING_MS);
      if (handlers.onOpen) handlers.onOpen();
      if (autoJoin && token) raw({ type: 'join', token });
    };

    sock.onmessage = (ev) => {
      if (ws !== sock) return;
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      switch (msg.type) {
        case 'pong': clearTimeout(pongTimer); pongTimer = null; break;
        case 'state':
          version = msg.state.version;
          handlers.onState(msg.state);
          break;
        case 'joined':
          if (!player) break;
          token = msg.token;
          autoJoin = true;
          store(TOKEN_KEY, token);
          if (handlers.onJoined) handlers.onJoined(msg);
          break;
        case 'left':
          token = null;
          autoJoin = false;
          store(TOKEN_KEY, null);
          break;
        case 'kicked':
          token = null;
          autoJoin = false;
          store(TOKEN_KEY, null);
          if (handlers.onKicked) handlers.onKicked();
          break;
        case 'error':
          if (msg.code === 'BAD_TOKEN') { token = null; autoJoin = false; store(TOKEN_KEY, null); }
          if (handlers.onError) handlers.onError(msg);
          break;
        case 'event':
          if (handlers.onEvent) handlers.onEvent(msg.events);
          break;
        default:
          if (handlers.onMessage) handlers.onMessage(msg);
      }
    };

    sock.onclose = (ev) => {
      if (ws !== sock) return;
      ws = null;
      stopTimers();
      if (ev.code === 4000) {
        replaced = true;
        status('replaced');
        return;
      }
      status('offline');
      scheduleRetry();
    };
    sock.onerror = () => {};
  }

  function raw(msg) {
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify(msg));
    return true;
  }

  // iOS suspends Safari on lock or app switch; the socket may be dead without a close event.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    backoff = 500;
    if (ws && ws.readyState === WebSocket.OPEN) ping(); else connect();
  });
  window.addEventListener('pageshow', () => {
    backoff = 500;
    if (!ws || ws.readyState !== WebSocket.OPEN) connect();
  });

  return {
    connect,
    get hasToken() { return Boolean(token); },
    /** Send a game or lobby intent. Returns its clientActionId, or null if offline. */
    send(type, fields = {}) {
      const clientActionId = `${session}-${++counter}`;
      return raw({ type, ...fields, clientActionId, expectedVersion: version }) ? clientActionId : null;
    },
    raw,
    /** Take this tab back after another tab replaced it. */
    reclaimTab() {
      replaced = false;
      connect();
    },
    forgetToken() {
      token = null;
      autoJoin = false;
      store(TOKEN_KEY, null);
    },
  };
}
