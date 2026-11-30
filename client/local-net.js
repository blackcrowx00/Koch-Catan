// Pass-and-play "connection": the same interface as net.js, but the game runs on this
// device with the shared rules engine. No server is needed after the page has loaded.
// Whenever the next move belongs to a different person, the view carries `pass`, and the
// page covers everything until that person taps "I'm ...".
import { createLocalGame, whoActs, applyLocal, undoLocal, botMove, isBot } from './shared/passplay.js';
import { gameView, filterEvent } from './shared/views.js';
import { mapList } from './shared/boards/index.js';
import { baseConfig } from './shared/config.js';
import { VERSION } from './shared/version.js';

const KEY = 'catan.passplay';
const BOT_DELAY_MS = 900;

function load() {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; }
}
function store(data) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* full or private mode */ }
}
function randomSeed() {
  const b = new Uint32Array(1);
  crypto.getRandomValues(b);
  return b[0];
}

export function createLocalConnection(handlers) {
  const saved = load() || {};
  let local = saved.local || null;
  let seats = saved.seats || null;     // last setup, for "Play again"
  let shown = null;                    // whose screen is unlocked (always covered after a reload)
  let botTimer = null;
  const memos = {};
  let counter = 0;

  const save = () => store({ local, seats, setup: saved.setup });

  function lobby() {
    const players = (seats || []).map((s, i) => ({ id: s.id, name: s.name, color: s.color, seat: i, connected: true, bot: Boolean(s.bot) }));
    return {
      players,
      maps: mapList(),
      minPlayers: baseConfig.minPlayers,
      maxPlayers: baseConfig.maxPlayers,
      colors: baseConfig.colors,
    };
  }

  function view() {
    if (!local) {
      return { version: 0, serverVersion: VERSION, mode: 'local-setup', local: true, you: null, lobby: lobby(), lastSetup: saved.setup || null, seats };
    }
    const acting = whoActs(local.game);
    const person = acting && !isBot(local, acting.id);
    const pass = person && acting.id !== shown ? { to: acting.id, reason: acting.reason } : null;
    const viewer = shown || (person ? acting.id : local.game.players.find((p) => !isBot(local, p.id)).id);
    const everyone = new Set(local.game.players.map((p) => p.id));
    const g = gameView(local.game, viewer, everyone);
    for (const p of g.players) p.bot = isBot(local, p.id);
    return {
      version: local.game.version,
      serverVersion: VERSION,
      mode: 'game',
      local: true,
      pass,
      canUndo: local.history.length > 0,
      you: { id: viewer, name: g.players.find((p) => p.id === viewer)?.name },
      lobby: lobby(),
      game: g,
    };
  }

  function emit(events = []) {
    handlers.onState(view());
    if (events.length && handlers.onEvent) handlers.onEvent(events.map((e) => filterEvent(e, shown)));
  }

  /** Computer players move on their own, one move at a time. */
  function runBots() {
    clearTimeout(botTimer);
    if (!local) return;
    const acting = whoActs(local.game);
    if (!acting || !isBot(local, acting.id)) return;
    botTimer = setTimeout(() => {
      const res = botMove(local, acting.id, (memos[acting.id] ||= {}), Date.now());
      if (res.error) { fail(res.error.code, res.error.message); return; }
      local = res.local;
      save();
      emit(res.events);
      runBots();
    }, BOT_DELAY_MS);
  }

  function start({ seats: chosen, board, modules, vpTarget }) {
    seats = chosen.map((s, i) => ({ id: `p${i + 1}`, name: s.name, color: s.color, bot: Boolean(s.bot) }));
    local = createLocalGame({ seats, seed: randomSeed(), rules: { modules, vpTarget }, board });
    shown = null;
    Object.keys(memos).forEach((k) => delete memos[k]);
    saved.setup = { board, modules, vpTarget };
    store({ local, seats, setup: saved.setup });
    emit();
    runBots();
  }

  function fail(code, message) {
    if (handlers.onError) handlers.onError({ type: 'error', code, message });
  }

  return {
    connect() {
      if (handlers.onStatus) handlers.onStatus('online');
      emit();
      runBots();
    },
    get hasToken() { return true; },
    send(type, fields = {}) {
      counter += 1;
      switch (type) {
        case 'localStart': start(fields); return counter;
        case 'localPass': {
          const acting = local && whoActs(local.game);
          if (acting) shown = acting.id;
          emit();
          return counter;
        }
        case 'localUndo': {
          const res = local && undoLocal(local);
          if (!res || res.error) { fail('NO_UNDO', 'Nothing to undo.'); return counter; }
          local = res.local;
          save();
          emit();
          runBots();
          return counter;
        }
        case 'localQuit':
        case 'playAgain':
          clearTimeout(botTimer);
          local = null;
          shown = null;
          store({ local: null, seats, setup: saved.setup });
          emit();
          return counter;
        default: break;
      }
      if (!local) { fail('NO_GAME', 'Start a game first.'); return counter; }
      const acting = whoActs(local.game);
      if (!acting || acting.id !== shown) { fail('PASS_FIRST', 'Pass the phone first.'); return counter; }
      const res = applyLocal(local, shown, { type, ...fields });
      if (res.error) { fail(res.error.code, res.error.message); return counter; }
      local = res.local;
      save();
      emit(res.events);
      runBots();
      return counter;
    },
    raw() { return true; },
    reclaimTab() {},
    forgetToken() {},
  };
}
