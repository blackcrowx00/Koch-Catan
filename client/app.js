// Player client: lobby, reclaim, and the game screen. Plain ES module, no build step.
// The server is authoritative; this page only sends intents and draws the view it gets.
import { createConnection } from './net.js';
import { applyTheme } from './theme.js';
import { createLocalConnection } from './local-net.js';
import { BOT_NAMES } from './shared/bots.js';
import { hexNumbers } from './shared/board.js';
import { VERSION } from './shared/version.js';
import { createBoardView, ICON, PLAYER_COLORS, COLOR_NAMES, inkOn, playerLabels, playerColor } from './board.js';
import { describe, cardsText, DIE } from './format.js';
import { renderOffers, openTradeSheet } from './trade.js';
import { createLeadvilleScreen } from './leadville.js';

applyTheme();

const $ = (id) => document.getElementById(id);
// Pass and play: open the page with ?pass and the whole game runs on this phone.
const LOCAL = new URLSearchParams(location.search).has('pass');
const RES = ['wood', 'brick', 'sheep', 'wheat', 'ore'];
const PIECE_LABEL = { road: 'Road', settlement: 'Settlement', city: 'City', wall: 'Wall', boat: 'Boat' };
// Costs and limits come from the game's rules config (CLAUDE.md hard rule 5).
const costOf = (piece) => (game() && game().rules.costs[piece]) || {};
const hasModule = (g, name) => (g.rules.modules || []).includes(name);

let view = null;     // latest state from the server (replaced wholesale)
let kicked = false;
let netStatus = 'connecting';
let pendingJoin = false;

// Local UI state, never sent anywhere.
const ui = {
  piece: null,        // build mode: 'road' | 'settlement' | 'city'
  selected: null,     // selected vertex / edge / hex id
  victim: null,
  promptKey: '',      // resets selection when the prompt changes
  discard: {},
  logCount: 0,
};

// ---------------------------------------------------------------------------
// Helpers

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'onclick') node.addEventListener('click', v);
    else if (k === 'disabled') node.disabled = Boolean(v);
    else if (k === 'style') node.setAttribute('style', v);
    else node.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c != null && c !== false) node.append(c.nodeType ? c : document.createTextNode(String(c)));
  return node;
}

// Pop-up messages stack so several at once (robber, steal, cards) are all readable.
function toast(text, ms = 2600) {
  const box = $('toast');
  const item = el('div', { class: 'toast-item' }, text);
  box.append(item);
  box.hidden = false;
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => { item.remove(); if (!box.children.length) box.hidden = true; }, ms);
}

// ---------------------------------------------------------------------------
// Turn alert: a 1-second pop-up and a short chime (switch on each phone).
// iPhones don't let websites vibrate, and the chime is silent with the ringer switch off.

const SOUND_KEY = 'catan.sound';
let soundOn = (() => { try { return localStorage.getItem(SOUND_KEY) !== 'off'; } catch { return true; } })();
let audio = null;

function unlockAudio() {
  // Safari only allows sound after a tap; create and resume the context on the first one.
  try {
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
  } catch { audio = null; }
}
document.addEventListener('pointerdown', unlockAudio, { capture: true });

function chime() {
  if (!soundOn || !audio || audio.state !== 'running') return;
  const now = audio.currentTime;
  for (const [i, freq] of [[0, 660], [1, 880]]) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const t = now + i * 0.16;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + 0.32);
  }
}

// Dice rattle: a few short filtered-noise clicks.
function rattle() {
  if (!soundOn || !audio || audio.state !== 'running') return;
  const now = audio.currentTime;
  for (let i = 0; i < 5; i++) {
    const len = Math.floor(audio.sampleRate * 0.04);
    const buf = audio.createBuffer(1, len, audio.sampleRate);
    const data = buf.getChannelData(0);
    for (let k = 0; k < len; k++) data[k] = (Math.random() * 2 - 1) * (1 - k / len);
    const src = audio.createBufferSource();
    src.buffer = buf;
    const band = audio.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1800 + Math.random() * 1400;
    const gain = audio.createGain();
    gain.gain.value = 0.4;
    src.connect(band).connect(gain).connect(audio.destination);
    src.start(now + i * 0.12 + Math.random() * 0.04);
  }
}

// ---------------------------------------------------------------------------
// Dice roll animation: the dice tumble for ROLL_MS on every screen, then land.
// Results that depend on the roll (rolled-hex glow, "You got" pop-ups) wait for it.

const ROLL_MS = 700;
const reduceMotion = () => Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

function drawTumble() {
  const face = () => 1 + Math.floor(Math.random() * 6);
  const d = $('dice');
  d.textContent = `${DIE[face()]}${DIE[face()]}`;
  d.hidden = false;
  d.classList.add('rolling');
}

/** Animate a roll. keepMs: how long to keep showing the result afterwards (pot / turn-order rolls). */
function startRoll(final, { keepMs = 0 } = {}) {
  const settle = () => {
    ui.rolling = null;
    if (keepMs) {
      ui.tempDice = { dice: final, until: Date.now() + keepMs };
      setTimeout(() => { if (game()) renderGame(); }, keepMs + 50);
    }
    if (game()) renderGame();
  };
  if (reduceMotion()) { settle(); return; }
  ui.rolling = { final, until: Date.now() + ROLL_MS };
  rattle();
  clearInterval(startRoll.timer);
  drawTumble();
  startRoll.timer = setInterval(() => {
    if (!ui.rolling || Date.now() >= ui.rolling.until) { clearInterval(startRoll.timer); settle(); } else drawTumble();
  }, 80);
}

/** Milliseconds until the dice land (0 if not rolling). */
const rollDelay = () => (ui.rolling ? Math.max(0, ui.rolling.until - Date.now()) : 0);

function renderSoundButton() {
  const b = $('soundBtn');
  b.textContent = soundOn ? '🔔' : '🔕';
  b.setAttribute('aria-label', soundOn ? 'Turn chime off' : 'Turn chime on');
  b.setAttribute('aria-pressed', String(soundOn));
}

function turnAlert(text) {
  const a = $('turnAlert');
  a.textContent = text;
  a.hidden = false;
  a.classList.remove('show');
  void a.offsetWidth; // restart the animation
  a.classList.add('show');
  clearTimeout(turnAlert.timer);
  turnAlert.timer = setTimeout(() => { a.hidden = true; }, 1000);
  chime();
}

// Prompts that mean "you need to act now".
const ACT_NOW = { orderRoll: 'Roll for turn order!', setupSettlement: 'Your turn to place!', roll: 'Your turn!', discard: 'Discard cards!' };

const game = () => view && view.game;
const youId = () => view && view.you && view.you.id;
const me = () => game() && game().players.find((p) => p.id === youId());
const nameOf = (id) => ((game() && game().players.find((p) => p.id === id)) || view.lobby.players.find((p) => p.id === id))?.name || '?';
/** In the main lobby: no game running and the host hasn't picked one (never in pass and play). */
const inHub = () => Boolean(view && view.hub && view.mode === 'lobby' && !view.hub.picked);
/** Leadville-opoly is the picked (or running) game; it has its own screen (leadville.js). */
const isLeadville = () => Boolean(view && view.hub && view.hub.picked === 'leadville');
const pickedGame = () => view && view.hub && view.hub.games.find((g) => g.id === view.hub.picked);
/** On the waiting list while a game runs (sees the lobby, can chat, plays next game). */
const isWaiting = () => Boolean(view && view.waiting);

/** Color square with the player's initial, so color is never the only clue. */
function swatch(p, all) {
  const label = playerLabels(all)[p.id] || '?';
  return el('span', { class: 'swatch', style: `background:${playerColor(p, all.indexOf(p))};color:${inkOn(p.color)}`, 'aria-hidden': 'true' }, label);
}

function send(type, fields) {
  if (!net.send(type, fields)) toast('Not connected. Trying again...');
}

// ---------------------------------------------------------------------------
// Connection

const net = (LOCAL ? createLocalConnection : createConnection)({
  onState(state) {
    // Pass and play: a short chime when the phone has to go to someone else.
    if (state.pass && (!view || !view.pass || view.pass.to !== state.pass.to)) chime();
    const wasCatan = view && !isLeadville();
    const before = wasCatan && view.game && view.you && view.game.prompt ? view.game.prompt.kind : null;
    const prevTurn = wasCatan && view.game && view.game.turn;
    view = state;
    // The admin's theme for everyone; pass and play keeps this phone's last one.
    applyTheme(state.lobby && state.lobby.settings ? state.lobby.settings.theme : undefined);
    // A new regular roll: tumble the dice before showing the result.
    const t = !isLeadville() && state.game && state.game.turn;
    if (prevTurn && t && t.dice && (!prevTurn.dice || prevTurn.number !== t.number)) startRoll(t.dice);
    const after = state.game && state.you && state.game.prompt ? state.game.prompt.kind : null;
    if (!state.local && before !== null && after && ACT_NOW[after] && !ACT_NOW[before]) turnAlert(ACT_NOW[after]);
    if (state.you) kicked = false;
    render();
  },
  onJoined() { pendingJoin = false; $('joinError').textContent = ''; },
  onKicked() { kicked = true; render(); },
  onStatus(s) { netStatus = s; renderBanner(); },
  onError(msg) {
    pendingJoin = false;
    if (msg.code === 'STALE_VERSION') { toast('The game just changed. Check and try again.'); return; }
    if (msg.code === 'DUPLICATE') return;
    if (['NAME_REQUIRED', 'NAME_TAKEN', 'LOBBY_FULL', 'GAME_STARTED'].includes(msg.code)) $('joinError').textContent = msg.message;
    else if (msg.code === 'BAD_TOKEN') render();
    else toast(msg.message);
  },
  onMessage(msg) {
    if (msg.type === 'chatHistory') { chat.messages = msg.messages || []; return; }
    if (msg.type === 'chat') onChatMessage(msg.message);
  },
  onEvent(events) {
    if (isLeadville()) { leadville.onEvents(events); showEvents(events.filter((e) => e.type === 'waitingJoined')); return; }
    // Pot and turn-order rolls aren't in the turn's dice, so they animate from the event.
    for (const e of events) {
      if (e.type === 'potRolled') startRoll(e.dice, { keepMs: 2500 });
      if (e.type === 'orderRolled') startRoll(e.dice, { keepMs: 2000 });
    }
    // Pop-ups about the roll wait until the dice land.
    const delay = rollDelay();
    if (delay) setTimeout(() => showEvents(events), delay); else showEvents(events);
  },
});

function showEvents(events) {
    for (const e of events) {
      const you = youId();
      if (e.type === 'produced') {
        const mine = e.gains[you];
        if (mine) toast(`You got ${cardsText(mine)}`);
      } else if (e.type === 'robberMoved') {
        const stole = events.find((x) => x.type === 'stole');
        const where = hexLabel(e.to);
        const who = e.playerId === you ? 'You' : nameOf(e.playerId);
        let text = `🦹 ${who} moved the robber to ${where}`;
        if (stole) {
          const victim = stole.victim === you ? 'you' : nameOf(stole.victim);
          text += stole.private ? ` and stole ${ICON[stole.private.card]} from ${victim}` : ` and stole a card from ${victim}`;
        }
        toast(text, 4000);
        flashHex(e.to);
      } else if (e.type === 'potRolled') {
        const who = e.playerId === you ? 'You' : nameOf(e.playerId);
        const card = e.private ? ` ${ICON[e.private.card]}` : ' the card';
        toast(e.kept ? `🎲 ${who} rolled ${e.sum} (even): kept${card}` : `🎲 ${who} rolled ${e.sum} (odd):${card} went into the pot (${e.pot})`, 4000);
      } else if (e.type === 'potPaid') {
        const who = e.playerId === you ? 'You' : nameOf(e.playerId);
        toast(`🎉 Snake eyes! ${who} took the pot: ${e.private ? cardsText(e.private.cards) : `${e.count} cards`}`, 4500);
      } else if (e.type === 'traded' && (e.with === you || e.from === you)) {
        toast('🤝 Trade done');
      } else if (e.type === 'waitingJoined' && e.playerId !== you) {
        toast(`🙋 ${e.name} wants to play. Tap their name to chat; the host can end this game and start a new one.`, 6000);
        chime();
      } else if (e.type === 'tradeDeclined' && e.from === you) {
        toast(e.closed ? 'Everyone declined your offer' : `${nameOf(e.playerId)} declined your offer`);
      }
    }
}

function renderBanner() {
  const b = $('banner');
  b.replaceChildren();
  $('versionLine').textContent = `Game version ${VERSION}`;
  $('versionLine2').textContent = `Game version ${VERSION}`;
  $('versionLine3').textContent = `Game version ${VERSION}`;
  if (view && view.serverVersion && view.serverVersion !== VERSION) {
    // This page is older (or newer) than the server: everything must reload.
    b.append(`This page is out of date (${VERSION}, server ${view.serverVersion}). `,
      el('button', { type: 'button', class: 'small', onclick: () => location.reload() }, 'Reload'));
    b.hidden = false;
    return;
  }
  if (netStatus === 'replaced') {
    b.append('This game is open in another tab. ', el('button', { type: 'button', class: 'small', onclick: () => net.reclaimTab() }, 'Use this tab'));
    b.hidden = false;
  } else if (netStatus === 'offline' || (netStatus === 'connecting' && view)) {
    b.textContent = 'Reconnecting...';
    b.hidden = false;
  } else {
    b.hidden = true;
  }
}

// ---------------------------------------------------------------------------
// Lobby

function renderLobby() {
  $('lobbyScreen').hidden = false;
  $('gameScreen').hidden = true;
  $('winScreen').hidden = true;
  const lobby = view.lobby;
  const meSeat = view.you && lobby.players.find((p) => p.id === view.you.id);
  const inGame = view.mode === 'game';
  const hub = inHub();

  $('lobbyTitle').textContent = hub ? 'Main lobby' : isLeadville() ? pickedGame().name : 'Family Catan';
  $('colorBox').hidden = hub;
  renderHub(Boolean(meSeat));

  $('joinCard').hidden = Boolean(meSeat) || (net.hasToken && !kicked);
  $('joinBtn').textContent = inGame ? 'Join the waiting list' : 'Join';
  $('youCard').hidden = !meSeat || inGame;
  $('reclaimCard').hidden = !inGame || Boolean(view.you);
  if (meSeat) {
    $('youName').textContent = meSeat.name;
    const picker = $('colorPicker');
    picker.replaceChildren(...(lobby.colors || []).map((c) => {
      const owner = lobby.players.find((p) => p.color === c && p.id !== meSeat.id);
      return el('button', {
        type: 'button', style: `background:${PLAYER_COLORS[c]};color:${inkOn(c)}`,
        'aria-pressed': String(meSeat.color === c), disabled: Boolean(owner),
        'aria-label': `${COLOR_NAMES[c] || c}${owner ? `, taken by ${owner.name}` : ''}`,
        onclick: () => send('setColor', { color: c }),
      }, meSeat.color === c ? `✓ ${COLOR_NAMES[c] || c}` : owner ? `${COLOR_NAMES[c] || c} (${owner.name})` : COLOR_NAMES[c] || c);
    }));
  }

  const full = lobby.players.length >= lobby.maxPlayers;
  $('joinBtn').disabled = (full && !meSeat) || pendingJoin;
  $('count').textContent = `${lobby.players.length} of ${lobby.maxPlayers}`;

  const list = $('players');
  list.replaceChildren();
  if (!lobby.players.length) list.append(el('li', { class: 'muted' }, 'No one yet.'));
  for (const p of lobby.players) {
    // Tap a name to chat (before the game, and from the waiting list during one).
    const canChat = Boolean(meSeat) && !view.local && p.id !== youId() && !p.bot;
    const unread = chat.unread[p.id] || 0;
    list.append(el('li', canChat ? { class: `${p.connected ? '' : 'away'} chatty`, role: 'button', tabindex: '0', 'aria-label': `Chat with ${p.name}${unread ? `, ${unread} new` : ''}`, onclick: () => openChat(p.id) } : { class: p.connected ? '' : 'away' },
      el('span', { class: 'dot' }), swatch(p, lobby.players), el('span', { class: 'name' }, `${p.bot ? '🤖 ' : ''}${p.name}`, canChat ? el('span', { class: 'chat-icon', 'aria-hidden': 'true' }, ' 💬') : null),
      unread ? el('span', { class: 'chat-badge inline', 'aria-hidden': 'true' }, String(unread)) : null,
      p.id === youId() ? el('span', { class: 'tag' }, 'you') : p.waiting ? el('span', { class: 'tag' }, 'waiting') : !p.connected ? el('span', { class: 'tag' }, 'away') : null));
  }

  const need = lobby.minPlayers - lobby.players.length;
  $('status').textContent = kicked
    ? 'You were removed from the game by the host.'
    : inGame && isWaiting() ? "A game is in progress. You're on the waiting list: tap a name to chat. The host can end this game and start a new one with you."
    : inGame ? 'A game is in progress. New here? Join the waiting list to chat with the players and play the next game.'
      : full && !meSeat ? (hub ? 'The lobby is full.' : 'The game is full.')
        : hub ? 'Tap a name to send a private message.'
        : need > 0 ? `Waiting for ${need} more player${need === 1 ? '' : 's'} (${lobby.minPlayers}-${lobby.maxPlayers} can play).`
          : 'Waiting for the host to start the game.';
  // The chosen map, in bold with its emoji (asked for in the 2026-11-30 test notes).
  const map = (lobby.maps || []).find((m) => m.id === lobby.settings.board);
  $('mapLine').hidden = inGame || hub || isLeadville() || !lobby.settings.board;
  $('mapLine').replaceChildren('Map: ', el('b', {}, `${map?.icon || '🗺️'} ${map?.name || lobby.settings.board}${map?.boats ? ' ⛵' : ''}`), ...(map?.beta ? [el('span', { class: 'beta-tag' }, 'Test map')] : []));

  if (inGame && !view.you) {
    const box = $('reclaimList');
    box.replaceChildren();
    if (view.reclaimPending) {
      $('reclaimText').textContent = 'Asked the host. Waiting for them to approve on their phone...';
    } else {
      $('reclaimText').textContent = 'If you were playing, tap your name. The host approves it on their phone.';
      for (const p of game().players.filter((x) => !x.kicked && !x.bot)) {
        box.append(el('button', { type: 'button', class: 'secondary wide', onclick: () => send('reclaimSeat', { playerId: p.id }) }, `I'm ${p.name}`));
      }
    }
  }
}

/** The main lobby's two cards: the games to vote for, and the group chat. */
function renderHub(joined) {
  const hub = inHub();
  $('hubGamesCard').hidden = !hub;
  $('hubChatCard').hidden = !hub || !joined;
  if (!hub) return;
  const { games, votes } = view.hub;
  const mine = votes[youId()];
  $('hubHint').textContent = joined ? 'Tap the game you want. The host makes the final pick.' : 'Join to vote and chat.';
  $('hubGames').replaceChildren(...games.map((g) => {
    const voters = view.lobby.players.filter((p) => votes[p.id] === g.id);
    return el('button', {
      type: 'button', class: `map-choice ${mine === g.id ? '' : 'secondary'}`, 'aria-pressed': String(mine === g.id), disabled: !joined,
      onclick: () => send('voteGame', { game: mine === g.id ? null : g.id }),
    }, el('b', {}, `${mine === g.id ? '✓ ' : ''}${g.icon} ${g.name}`, g.ready ? null : el('span', { class: 'beta-tag' }, 'Coming soon')),
    el('small', {}, g.description),
    voters.length ? el('small', {}, `👍 ${voters.map((p) => p.name).join(', ')}`) : null);
  }));
  renderHubChat();
}

function renderHubChat() {
  const log = $('hubChatLog');
  const list = chat.messages.filter((m) => m.to === 'all').slice(-60);
  // Redraw only when something is new, so reading back isn't interrupted.
  const key = `${youId()}:${list.length ? list[list.length - 1].id : 0}`;
  if (log.dataset.key === key) return;
  log.dataset.key = key;
  log.replaceChildren(...(list.length
    ? list.map((m) => el('li', { class: `bubble ${m.from === youId() ? 'mine' : 'theirs'}` }, m.from === youId() ? null : el('b', { class: 'bubble-name' }, m.name), el('span', {}, m.text)))
    : [el('li', { class: 'muted' }, 'No messages yet. Say hi!')]));
  log.scrollTop = log.scrollHeight;
}

function sendHubChat() {
  const input = $('hubChatInput');
  const text = input.value.trim();
  if (!text) return;
  if (net.send('chat', { to: 'all', text })) input.value = '';
  else toast('Not connected. Trying again...');
}
$('hubChatBtn').addEventListener('click', sendHubChat);
$('hubChatInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') sendHubChat(); });

function join() {
  const name = $('nameInput').value.trim();
  if (!name) { $('joinError').textContent = 'Pick a name first.'; return; }
  pendingJoin = true;
  send('join', { name });
  renderLobby();
}

$('joinBtn').addEventListener('click', join);
$('nameInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });
$('leaveBtn').addEventListener('click', () => send('leave'));

// ---------------------------------------------------------------------------
// Game screen

const boardView = createBoardView($('board'), onBoardTap);
$('soundBtn').addEventListener('click', () => {
  soundOn = !soundOn;
  try { localStorage.setItem(SOUND_KEY, soundOn ? 'on' : 'off'); } catch { /* ignore */ }
  renderSoundButton();
  if (soundOn) { unlockAudio(); chime(); }
});
renderSoundButton();

function hexLabel(hexId) {
  const h = game() && game().board.hexes.find((x) => x.id === hexId);
  if (!h) return 'a hex';
  return h.terrain === 'desert' ? 'the desert' : `${ICON[h.terrain] || ''}${hexNumbers(h).join('/')}`;
}

// The hex the robber just moved to flashes for a few seconds on every phone.
function flashHex(hexId) {
  ui.flash = hexId;
  if (game()) renderGame();
  clearTimeout(flashHex.timer);
  flashHex.timer = setTimeout(() => { ui.flash = null; if (game()) renderGame(); }, 3500);
}
$('zoomIn').addEventListener('click', () => boardView.zoomBy(1.5));
$('zoomOut').addEventListener('click', () => boardView.zoomBy(1 / 1.5));
$('zoomFit').addEventListener('click', () => boardView.fit());
window.addEventListener('resize', () => boardView.resize());

// Full-screen board. iPhone Safari can't make a page truly full screen, so the board
// expands to fill the window; where the browser allows it (iPad, Mac) it also goes full screen.
function setFull(on) {
  document.body.classList.toggle('board-full', on);
  $('fullBtn').textContent = on ? '✕ Close' : '⛶ Full screen';
  const root = document.documentElement;
  try {
    if (on && root.requestFullscreen && !document.fullscreenElement) root.requestFullscreen().catch(() => {});
    if (!on && document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  } catch { /* not supported */ }
  requestAnimationFrame(() => boardView.resize());
}
$('fullBtn').addEventListener('click', () => setFull(!document.body.classList.contains('board-full')));
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && document.body.classList.contains('board-full')) setFull(false);
});

function promptKey(g) {
  const p = g.prompt;
  return `${g.phase}|${p.kind}|${g.turn ? g.turn.number : ''}|${g.setup ? `${g.setup.index}${g.setup.step}` : ''}`;
}

function highlights(g) {
  const p = g.prompt;
  const hl = { selected: ui.selected, flash: ui.flash };
  // Hexes that produced this turn glow until the turn ends.
  const d = g.turn && g.turn.dice;
  if (!ui.rolling && d && d[0] + d[1] !== 7) hl.rolled = g.board.hexes.filter((h) => hexNumbers(h).includes(d[0] + d[1])).map((h) => h.id);
  if (p.kind === 'setupSettlement') hl.vertices = p.vertices;
  else if (p.kind === 'setupRoad') hl.edges = [...new Set([...p.edges, ...(p.boatEdges || [])])];
  else if (p.kind === 'robber') hl.hexes = p.hexes.map((h) => h.hex);
  else if (p.kind === 'main' && ui.piece === 'moveBoat') {
    // Two steps: pick one of your movable boats, then where it goes.
    const moves = p.boatMoves || [];
    hl.edges = ui.boatFrom ? (moves.find((m) => m.from === ui.boatFrom)?.to || []) : moves.map((m) => m.from);
  } else if (p.kind === 'main' && ui.piece) {
    const spots = p.builds.filter((b) => b.piece === ui.piece).map((b) => b.at);
    if (ui.piece === 'road' || ui.piece === 'boat') hl.edges = spots; else hl.vertices = spots; // settlement, city, wall
  }
  return hl;
}

function onBoardTap(hit) {
  const id = hit.v || hit.e || hit.h;
  if (!id) return;
  if (ui.piece === 'moveBoat' && !ui.boatFrom) {
    ui.boatFrom = id;
    ui.selected = null;
    renderGame();
    return;
  }
  ui.selected = ui.selected === id ? null : id;
  ui.victim = null;
  renderGame();
}

function renderGame() {
  // Pass and play: nothing of the game draws while the phone is covered (timers from the
  // dice animation or the robber flash call this directly).
  if (view.pass || view.mode !== 'game' || !view.you || isWaiting() || isLeadville()) return;
  const g = game();
  $('lobbyScreen').hidden = true;
  $('gameScreen').hidden = false;

  const key = promptKey(g);
  if (key !== ui.promptKey) {
    ui.promptKey = key;
    ui.selected = null;
    ui.victim = null;
    if (g.prompt.kind !== 'main') { ui.piece = null; ui.boatFrom = null; }
    if (g.prompt.kind !== 'discard') ui.discard = {};
  }

  renderStrip(g);
  $('statusLine').textContent = statusText(g);
  boardView.render(g, highlights(g));
  renderDice(g);
  renderControls(g);
  renderHand(g);
  renderOffers(g, tradeCtx());
  renderLog(g);
  renderWin(g);
  if (g.prompt.kind === 'discard') openDiscardSheet(g); else closeSheetIf('discard');
}

function renderStrip(g) {
  const strip = $('playerStrip');
  strip.replaceChildren();
  const order = g.turnOrder || g.players.map((p) => p.id);
  const active = g.turn ? g.turn.activePlayerId : g.setup ? g.setup.order[g.setup.index] : null;
  for (const id of order.concat(g.players.filter((p) => p.kicked).map((p) => p.id))) {
    const p = g.players.find((x) => x.id === id);
    if (!p) continue;
    // Tap another person's name to chat with them (online games only).
    const canChat = !view.local && id !== youId() && !p.bot && !p.kicked;
    const unread = chat.unread[id] || 0;
    const cls = ['chip', id === active ? 'active' : '', p.connected ? '' : 'away', p.kicked ? 'kicked' : '', canChat ? 'chatty' : ''].join(' ');
    strip.append(el('div', canChat ? { class: cls, role: 'button', tabindex: '0', 'aria-label': `Chat with ${p.name}${unread ? `, ${unread} new` : ''}`, onclick: () => openChat(id) } : { class: cls },
      swatch(p, g.players),
      el('span', { class: 'chip-name' }, `${p.bot ? '🤖 ' : ''}${id === youId() ? `${p.name} (you)` : p.name}`, canChat ? el('span', { class: 'chat-icon', 'aria-hidden': 'true' }, ' 💬') : null),
      unread ? el('span', { class: 'chat-badge', 'aria-hidden': 'true' }, String(unread)) : null,
      el('span', { class: 'chip-stats' },
        el('b', {}, `${p.vp}`), ' VP · ', `${p.handCount} 🂠`,
        g.awards.longestRoad === id ? ' · 🛣️' : '',
        !p.connected && !p.kicked ? ' · offline' : '')));
  }
  // People on the waiting list (joined during this game): tap to chat with them.
  for (const w of (view.lobby.players || []).filter((x) => x.waiting)) {
    const unread = chat.unread[w.id] || 0;
    strip.append(el('div', { class: 'chip chatty waiting-chip', role: 'button', tabindex: '0', 'aria-label': `${w.name} is waiting to play. Chat`, onclick: () => openChat(w.id) },
      el('span', { class: 'pot-icon' }, '🙋'),
      el('span', { class: 'chip-name' }, w.name, el('span', { class: 'chat-icon', 'aria-hidden': 'true' }, ' 💬')),
      el('span', { class: 'chip-stats' }, 'waiting'),
      unread ? el('span', { class: 'chat-badge', 'aria-hidden': 'true' }, String(unread)) : null));
  }
  // Pot rule: everyone sees how many cards are in the pot (never which).
  if (g.pot != null) {
    strip.append(el('div', { class: 'chip pot-chip', 'aria-label': `Pot: ${g.pot} cards` },
      el('span', { class: 'pot-icon' }, '🍯'),
      el('span', { class: 'chip-name' }, 'Pot'),
      el('span', { class: 'chip-stats' }, `${g.pot} 🂠`)));
  }
}

function statusText(g) {
  const p = g.prompt;
  const active = g.turn ? g.turn.activePlayerId : null;
  switch (p.kind) {
    case 'orderRoll': return 'Roll to see who goes first.';
    case 'setupSettlement': return 'Place a settlement: tap a glowing corner.';
    case 'setupRoad': return 'Place a road next to it: tap a glowing edge.';
    case 'roll': return 'Your turn: roll the dice.';
    case 'discard': return `Too many cards: discard ${p.count}.`;
    case 'robber': return 'Move the robber: tap a glowing hex.';
    case 'potRoll': return 'Pot roll: even keeps the card, odd puts it in the pot. Then your turn ends.';
    case 'main':
      if (ui.piece === 'moveBoat') return ui.boatFrom ? 'Tap where the boat goes.' : 'Move a boat: tap one of your glowing boats.';
      return ui.piece ? `Tap a glowing spot for your ${ui.piece}.` : 'Trade, build, or end your turn.';
    case 'kicked': return 'You were removed from this game.';
    case 'ended': return `${nameOf(g.winner)} won the game.`;
    default: break;
  }
  if (g.phase === 'orderRoll') return `Waiting for ${g.orderRoll.pending.map(nameOf).join(', ')} to roll.`;
  if (g.phase === 'setup') return `${nameOf(g.setup.order[g.setup.index])} is placing a ${g.setup.step}.`;
  if (g.turn.step === 'discard') {
    return `Waiting for ${Object.keys(g.turn.pendingDiscards).map(nameOf).join(', ')} to discard.`;
  }
  if (g.turn.step === 'roll') return `Waiting for ${nameOf(active)} to roll.`;
  if (g.turn.step === 'robber') return `${nameOf(active)} is moving the robber.`;
  if (g.turn.step === 'potRoll') return `${nameOf(active)} is making the pot roll.`;
  return `${nameOf(active)}'s turn.`;
}

function renderDice(g) {
  if (ui.rolling) { drawTumble(); return; }
  $('dice').classList.remove('rolling');
  const temp = ui.tempDice && Date.now() < ui.tempDice.until ? ui.tempDice.dice : null;
  const d = temp || (g.turn && g.turn.dice);
  $('dice').textContent = d ? `${DIE[d[0]]}${DIE[d[1]]}` : '';
  $('dice').hidden = !d;
}

function tradeCtx() {
  return { youId: youId(), nameOf, me: me(), send, openSheet, closeSheet };
}

function canAfford(piece) {
  const hand = me()?.resources || {};
  return Object.entries(costOf(piece)).every(([r, n]) => (hand[r] || 0) >= n);
}

function piecesLeftOf(g, piece) {
  if (piece !== 'wall') return me().piecesLeft[piece];
  const built = Object.values(g.board.walls || {}).filter((o) => o === youId()).length;
  return (g.rules.pieces.wall || 0) - built;
}

function renderControls(g) {
  const box = $('controls');
  box.replaceChildren();
  const p = g.prompt;

  if (p.kind === 'orderRoll') {
    box.append(el('button', { type: 'button', class: 'big', onclick: () => send('rollForOrder') }, '🎲 Roll for turn order'));
    return;
  }
  if (g.phase === 'orderRoll') {
    const rolls = Object.entries(g.orderRoll.rolls).map(([id, n]) => `${nameOf(id)} ${n}`).join(' · ');
    if (rolls) box.append(el('p', { class: 'muted center' }, rolls));
    return;
  }
  if (p.kind === 'setupRoad' && (p.boatEdges || []).length) {
    // Boat maps: the setup road may be a boat instead.
    const canRoad = ui.selected && p.edges.includes(ui.selected);
    const canBoat = ui.selected && p.boatEdges.includes(ui.selected);
    if (!ui.selected) {
      box.append(el('button', { type: 'button', class: 'big', disabled: true }, 'Tap an edge for your road or boat'));
      return;
    }
    const row = el('div', { class: 'row' });
    if (canRoad) row.append(el('button', { type: 'button', class: 'big grow', onclick: () => send('placeSetup', { edge: ui.selected }) }, 'Place road'));
    if (canBoat) row.append(el('button', { type: 'button', class: 'big grow', onclick: () => send('placeSetup', { edge: ui.selected, piece: 'boat' }) }, '⛵ Place boat'));
    box.append(row);
    return;
  }
  if (p.kind === 'setupSettlement' || p.kind === 'setupRoad') {
    const isRoad = p.kind === 'setupRoad';
    box.append(el('button', {
      type: 'button', class: 'big', disabled: !ui.selected,
      onclick: () => send('placeSetup', isRoad ? { edge: ui.selected } : { vertex: ui.selected }),
    }, ui.selected ? `Place ${isRoad ? 'road' : 'settlement'} here` : `Tap a spot for your ${isRoad ? 'road' : 'settlement'}`));
    return;
  }
  if (p.kind === 'potRoll') {
    box.append(el('button', { type: 'button', class: 'big', onclick: () => send('potRoll') }, '🎲 Pot roll'));
    box.append(el('p', { class: 'muted center' }, 'Even: you keep the card. Odd: it goes into the pot.'));
    return;
  }
  if (p.kind === 'roll') {
    box.append(el('button', { type: 'button', class: 'big', onclick: () => send('rollDice') }, '🎲 Roll dice'));
    return;
  }
  if (p.kind === 'robber') {
    const choice = ui.selected && p.hexes.find((h) => h.hex === ui.selected);
    if (!choice) {
      box.append(el('p', { class: 'muted center' }, 'Tap a glowing hex for the robber.'));
      return;
    }
    if (choice.victims.length) {
      const row = el('div', { class: 'row wrap' });
      for (const v of choice.victims) {
        row.append(el('button', { type: 'button', class: 'big', onclick: () => send('moveRobber', { hex: choice.hex, victimId: v }) },
          `Steal from ${nameOf(v)}`));
      }
      box.append(row);
    } else {
      box.append(el('button', { type: 'button', class: 'big', onclick: () => send('moveRobber', { hex: choice.hex, victimId: null }) }, 'Move the robber here'));
    }
    return;
  }
  if (p.kind === 'main') {
    if (ui.piece === 'moveBoat') {
      const row = el('div', { class: 'row' });
      row.append(el('button', { type: 'button', class: 'secondary', onclick: () => { ui.piece = null; ui.boatFrom = null; ui.selected = null; renderGame(); } }, 'Cancel'));
      row.append(el('button', {
        type: 'button', class: 'grow', disabled: !ui.boatFrom || !ui.selected,
        onclick: () => { send('moveBoat', { from: ui.boatFrom, to: ui.selected }); ui.piece = null; ui.boatFrom = null; ui.selected = null; },
      }, !ui.boatFrom ? 'Tap the boat to move' : ui.selected ? 'Move the boat here' : 'Tap where it goes'));
      box.append(row);
      return;
    }
    if (ui.piece) {
      const row = el('div', { class: 'row' });
      row.append(el('button', { type: 'button', class: 'secondary', onclick: () => { ui.piece = null; ui.selected = null; renderGame(); } }, 'Cancel'));
      row.append(el('button', {
        type: 'button', class: 'grow', disabled: !ui.selected,
        onclick: () => {
          if (ui.piece === 'wall') send('buildWall', { vertex: ui.selected });
          else send('build', { piece: ui.piece, at: ui.selected });
          ui.piece = null; ui.selected = null;
        },
      }, ui.selected ? `Build ${ui.piece} here` : ui.piece === 'wall' ? 'Tap one of your cities' : `Tap a spot for your ${ui.piece}`));
      box.append(row);
      return;
    }
    const buildRow = el('div', { class: 'row wrap build-row' });
    const pieces = ['road', 'settlement', 'city'].concat(g.rules.boats ? ['boat'] : [], hasModule(g, 'walls') ? ['wall'] : []);
    for (const piece of pieces) {
      const spots = p.builds.filter((b) => b.piece === piece).length;
      const left = piecesLeftOf(g, piece);
      buildRow.append(el('button', {
        type: 'button', class: 'build', disabled: !spots,
        title: !canAfford(piece) ? 'Not enough cards' : !left ? 'None left' : !spots ? 'No legal spot' : '',
        onclick: () => { ui.piece = piece; ui.selected = null; renderGame(); },
      }, el('span', {}, PIECE_LABEL[piece]), el('small', {}, cardsText(costOf(piece)))));
    }
    box.append(buildRow);
    box.append(el('div', { class: 'row' },
      el('button', { type: 'button', class: 'secondary grow', onclick: () => openTradeSheet(g, tradeCtx()) }, '🤝 Trade'),
      (p.boatMoves || []).length ? el('button', { type: 'button', class: 'secondary grow', onclick: () => { ui.piece = 'moveBoat'; ui.boatFrom = null; ui.selected = null; renderGame(); } }, '⛵ Move boat') : null,
      el('button', { type: 'button', class: 'grow', onclick: () => send('endTurn') }, 'End turn')));
  }
}

function renderHand(g) {
  const box = $('hand');
  box.replaceChildren();
  const mine = me();
  if (!mine || !mine.resources) return;
  for (const r of RES) {
    box.append(el('div', { class: `card res-${r}${mine.resources[r] ? '' : ' zero'}` },
      el('span', { class: 'card-icon' }, ICON[r]), el('b', {}, mine.resources[r])));
  }
  // Pieces left: a small button that opens a pop-up, to save space (2026-11-30 test notes).
  box.append(el('button', { type: 'button', class: 'card pieces', 'aria-label': 'Pieces left', onclick: () => openPiecesSheet(g) },
    el('span', { class: 'card-icon' }, '🏠'), el('small', {}, 'Pieces')));
}

function openPiecesSheet(g) {
  const mine = me();
  const rows = [['road', '🛣️'], ['settlement', '🏠'], ['city', '🏰']]
    .concat(hasModule(g, 'walls') ? [['wall', '🧱']] : [], g.rules.boats ? [['boat', '⛵']] : []);
  openSheet('pieces', () => [
    el('h2', {}, 'Your pieces left'),
    el('ul', { class: 'pieces-list' }, rows.map(([piece, icon]) => el('li', {},
      el('span', {}, `${icon} ${PIECE_LABEL[piece]}`),
      el('small', { class: 'muted' }, cardsText(costOf(piece))),
      el('b', {}, piece === 'wall' ? piecesLeftOf(g, 'wall') : mine.piecesLeft[piece])))),
    el('button', { type: 'button', class: 'secondary wide', onclick: closeSheet }, 'Close'),
  ]);
}

function renderLog(g) {
  const ol = $('log');
  const lines = g.log.map((e) => describe(e, nameOf, youId())).filter(Boolean);
  ol.replaceChildren(...lines.slice(-40).reverse().map((t) => el('li', {}, t)));
  const last = lines.at(-1);
  $('logBox').querySelector('summary').textContent = last ? `Log: ${last}` : 'Game log';
}

// ---------------------------------------------------------------------------
// Chat: tap a player's name to send them a private message; they get a pop-up and a dot.

const chat = { messages: [], unread: {}, open: null, drafts: {} };
const QUICK = ['👍', 'Trade?', 'Nice!', '😂', 'Hurry up 😄'];

function chatWith(id) {
  const me = youId();
  return chat.messages.filter((m) => (m.from === me && m.to === id) || (m.from === id && m.to === me));
}

function chatBubble(m) {
  const mine = m.from === youId();
  return el('li', { class: `bubble ${mine ? 'mine' : 'theirs'}` }, el('span', {}, m.text));
}

/** Redraw whichever screen is showing (game or lobby), keeping an open chat. */
function refreshScreen() {
  if (!view) return;
  if (!$('leadvilleScreen').hidden) renderLeadville(); else if ($('gameScreen').hidden) renderLobby(); else if (game()) renderGame();
}

function onChatMessage(m) {
  if (chat.messages.some((x) => x.id === m.id)) return;
  chat.messages.push(m);
  if (m.to === 'all') { if (inHub()) renderHubChat(); return; }
  const other = m.from === youId() ? m.to : m.from;
  if (chat.open === other && sheetKind === 'chat') {
    const log = $('chatLog');
    if (log) { log.append(chatBubble(m)); log.scrollTop = log.scrollHeight; }
    return;
  }
  if (m.from !== youId()) {
    chat.unread[m.from] = (chat.unread[m.from] || 0) + 1;
    toast(`💬 ${nameOf(m.from)}: ${m.text}`, 4500);
    chime();
    refreshScreen();
  }
}

function openChat(id) {
  chat.open = id;
  chat.unread[id] = 0;
  const sendText = (text) => {
    const t = text.trim();
    if (!t) return;
    send('chat', { to: id, text: t });
    chat.drafts[id] = '';
    const input = $('chatInput');
    if (input) input.value = '';
  };
  const input = el('input', { id: 'chatInput', maxlength: '200', placeholder: `Message ${nameOf(id)}`, enterkeyhint: 'send', autocomplete: 'off', 'aria-label': `Message to ${nameOf(id)}` });
  input.value = chat.drafts[id] || '';
  input.addEventListener('input', () => { chat.drafts[id] = input.value; });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') sendText(input.value); });
  openSheet('chat', () => [
    el('h2', {}, `💬 ${nameOf(id)}`),
    el('p', { class: 'muted' }, 'Only the two of you see these.'),
    el('ul', { id: 'chatLog', class: 'chat-log' }, chatWith(id).slice(-40).map(chatBubble)),
    el('div', { class: 'quick-row' }, QUICK.map((q) => el('button', { type: 'button', class: 'secondary quick', onclick: () => sendText(q) }, q))),
    el('div', { class: 'row chat-send' }, input, el('button', { type: 'button', onclick: () => sendText(input.value) }, 'Send')),
    el('button', { type: 'button', class: 'secondary wide', onclick: () => { chat.open = null; closeSheet(); } }, 'Close'),
  ]);
  const log = $('chatLog');
  if (log) log.scrollTop = log.scrollHeight;
  refreshScreen();
}

// ---------------------------------------------------------------------------
// End-of-game recap (all public numbers: roll totals, production, counts).

const sumHand = (h) => (h ? Object.values(h).reduce((a, b) => a + b, 0) : 0);

function recap(g) {
  const st = g.stats;
  const players = g.players.filter((p) => !p.kicked);
  const n = (table, id) => (table && table[id]) || 0;

  // Dice chart
  const totals = Object.values(st.rolls).reduce((a, b) => a + b, 0);
  const max = Math.max(1, ...Object.values(st.rolls));
  const bars = [];
  for (let k = 2; k <= 12; k++) {
    const c = st.rolls[k] || 0;
    bars.push(el('div', { class: `bar${k === 7 ? ' seven' : ''}` },
      el('small', {}, c),
      el('div', { class: 'bar-fill', style: `height:${Math.max(2, Math.round((c / max) * 96))}px` }),
      el('b', {}, k)));
  }
  const chart = el('div', {
    class: 'dice-chart', role: 'img',
    'aria-label': `Rolls: ${Object.entries(st.rolls).map(([k, c]) => `${k} rolled ${c} times`).join(', ')}`,
  }, bars);

  // Highlights
  const best = (label, icon, score) => {
    const scored = players.map((p) => [p, score(p)]).filter(([, v]) => v > 0);
    if (!scored.length) return null;
    const top = Math.max(...scored.map(([, v]) => v));
    const who = scored.filter(([, v]) => v === top).map(([p]) => p.name).join(' & ');
    return el('li', {}, el('span', {}, `${icon} ${label}`), el('b', {}, `${who} (${top})`));
  };
  const highlights = el('ul', { class: 'highlights' }, [
    best('Most cards from rolls', '🎲', (p) => sumHand(st.produced[p.id])),
    best('Biggest thief', '🦹', (p) => n(st.stole, p.id)),
    best('Robbed the most', '😩', (p) => n(st.robbed, p.id)),
    best('Top trader', '🤝', (p) => n(st.trades, p.id) + n(st.bankTrades, p.id)),
    best('Longest road', '🛣️', (p) => p.roadLength),
    g.pot != null || Object.keys(st.potWon || {}).length ? best('Won the pot', '🍯', (p) => n(st.potWon, p.id)) : null,
  ]);

  // Per player
  const head = el('tr', {}, ['', '🎲', '🦹', '😩', '🤝', '🛣️'].map((h, i) => el('th', { title: ['', 'Cards from rolls', 'Steals', 'Robbed', 'Trades (players + bank)', 'Longest road'][i] }, h)));
  const rows = players.map((p) => el('tr', {},
    el('td', {}, swatch(p, g.players), ` ${p.name}`),
    el('td', {}, sumHand(st.produced[p.id])),
    el('td', {}, n(st.stole, p.id)),
    el('td', {}, n(st.robbed, p.id)),
    el('td', {}, n(st.trades, p.id) + n(st.bankTrades, p.id)),
    el('td', {}, p.roadLength)));

  return el('div', { class: 'recap' },
    el('h3', {}, `The dice (${totals} rolls)`), chart,
    el('h3', {}, 'Highlights'), highlights,
    el('h3', {}, 'By player'), el('table', { class: 'recap-table' }, el('thead', {}, head), el('tbody', {}, rows)),
    el('p', { class: 'muted legend' }, '🎲 cards from rolls · 🦹 steals · 😩 robbed · 🤝 trades (players + bank) · 🛣️ longest road'));
}

function renderWin(g) {
  const box = $('winScreen');
  if (g.phase !== 'ended' || ui.winDismissed === g.version) { box.hidden = true; return; }
  box.replaceChildren();
  const ranked = g.players.filter((p) => !p.kicked).sort((a, b) => b.vp - a.vp);
  box.append(el('div', { class: 'win-card' },
    el('div', { class: 'trophy' }, '🏆'),
    el('h2', {}, g.winner === youId() ? 'You win!' : `${nameOf(g.winner)} wins!`),
    el('ol', { class: 'scores' }, ranked.map((p) => el('li', {},
      swatch(p, g.players), ` ${p.name}`, el('b', {}, `${p.vp} VP`)))),
    view.you ? el('button', { type: 'button', class: 'big', onclick: () => send('playAgain') }, 'Play again') : null,
    el('button', { type: 'button', class: 'secondary', onclick: () => { ui.winDismissed = g.version; box.hidden = true; } }, 'Look at the board'),
    g.stats ? recap(g) : null));
  box.hidden = false;
  $('toast').hidden = true; // nothing pops up over the win screen
}

// ---------------------------------------------------------------------------
// Bottom sheet

let sheetKind = null;

function openSheet(kind, build) {
  sheetKind = kind;
  const sheet = $('sheet');
  sheet.replaceChildren(...build().flat().filter((c) => c != null && c !== false));
  sheet.hidden = false;
  $('sheetBack').hidden = false;
}

function closeSheet() {
  sheetKind = null;
  $('sheet').hidden = true;
  $('sheetBack').hidden = true;
}

function closeSheetIf(kind) { if (sheetKind === kind) closeSheet(); }
$('sheetBack').addEventListener('click', () => { if (sheetKind !== 'discard') closeSheet(); });

function openDiscardSheet(g) {
  const need = g.prompt.count;
  const hand = me().resources;
  const chosen = ui.discard;
  const total = RES.reduce((n, r) => n + (chosen[r] || 0), 0);
  const step = (r, d) => {
    chosen[r] = Math.max(0, Math.min(hand[r], (chosen[r] || 0) + d));
    openDiscardSheet(g);
  };
  openSheet('discard', () => [
    el('h2', {}, `Discard ${need} card${need === 1 ? '' : 's'}`),
    el('p', { class: 'muted' }, `You have more than your hand limit. Picked ${total} of ${need}.`),
    el('div', { class: 'pickers' }, RES.filter((r) => hand[r] > 0).map((r) => el('div', { class: 'picker' },
      el('span', { class: 'picker-label' }, `${ICON[r]} ${hand[r]}`),
      el('button', { type: 'button', class: 'secondary', 'aria-label': `less ${r}`, onclick: () => step(r, -1) }, '−'),
      el('b', { class: 'picker-n' }, chosen[r] || 0),
      el('button', { type: 'button', class: 'secondary', 'aria-label': `more ${r}`, disabled: total >= need, onclick: () => step(r, 1) }, '+')))),
    el('button', {
      type: 'button', class: 'big', disabled: total !== need,
      onclick: () => send('discard', { cards: Object.fromEntries(RES.filter((r) => chosen[r]).map((r) => [r, chosen[r]])) }),
    }, `Discard ${total}/${need}`),
  ]);
}

// ---------------------------------------------------------------------------

function render() {
  renderBanner();
  if (!view) return;
  $('passScreen').hidden = !view.pass;
  $('localScreen').hidden = view.mode !== 'local-setup';
  $('menuBtn').hidden = !view.local;
  const screen = view.mode === 'local-setup' ? 'local' : view.pass ? 'pass' : inHub() ? 'hub' : view.mode;
  if (screen !== render.screen) { render.screen = screen; window.scrollTo(0, 0); }
  if (view.mode === 'local-setup') { leaveGame(); $('lobbyScreen').hidden = true; renderLocalSetup(); return; }
  if (view.pass) { leaveGame(); $('lobbyScreen').hidden = true; renderPass(); return; }
  const playing = view.mode === 'game' && view.you && game() && !isWaiting();
  if (playing && isLeadville()) renderLeadville();
  else if (playing) renderGame();
  else { leaveGame(); renderLobby(); }
}

function leaveGame() {
  if (sheetKind !== 'chat') closeSheet(); // a chat stays open in the lobby
  else if (!view.you) { chat.open = null; closeSheet(); }
  if (document.body.classList.contains('board-full')) setFull(false);
  $('gameScreen').hidden = true;
  $('winScreen').hidden = true;
  $('leadvilleScreen').hidden = true;
  leadville.close();
}

// ---------------------------------------------------------------------------
// Leadville-opoly

const leadville = createLeadvilleScreen(
  { strip: $('leadvilleStrip'), board: $('leadvilleBoard'), controls: $('leadvilleControls') },
  { el, swatch, send, openChat, turnAlert, toast, nameOf, unreadFor: (id) => chat.unread[id] || 0 },
);

function renderLeadville() {
  $('lobbyScreen').hidden = true;
  $('leadvilleScreen').hidden = false;
  leadville.render(view);
}

// ---------------------------------------------------------------------------
// Pass and play

const PASS_WHY = {
  orderRoll: () => 'Roll for turn order.',
  setup: () => 'Place a settlement and a road.',
  turn: () => 'Your turn.',
  main: () => 'Carry on with your turn.',
  robber: () => 'Move the robber.',
  potRoll: () => 'Make the pot roll.',
  discard: () => 'Too many cards: discard some.',
  trade: (g) => `${nameOf(g.turn.activePlayerId)} is offering a trade.`,
  counter: () => 'Someone answered your trade with a counter-offer.',
};

function renderPass() {
  const g = game();
  const p = g.players.find((x) => x.id === view.pass.to);
  $('passWho').replaceChildren(swatch(p, g.players), el('span', {}, p.name));
  $('passWhy').textContent = (PASS_WHY[view.pass.reason] || PASS_WHY.turn)(g);
  $('passBtn').textContent = `I'm ${p.name}`;
  $('passUndo').hidden = !view.canUndo;
  delete $('passUndo').dataset.armed;
  $('passUndo').textContent = '↶ Undo the last move';
  // Pop-ups about the last person's cards must not show to the next one.
  $('toast').replaceChildren();
  $('toast').hidden = true;
}
$('passBtn').addEventListener('click', () => {
  unlockAudio();
  $('toast').replaceChildren();
  $('toast').hidden = true;
  send('localPass');
});
// On-page confirm: iPhone Safari can silently block window.confirm, which made buttons
// look dead (2026-11-30 test notes).
function confirmSheet(title, okLabel, fn) {
  openSheet('confirm', () => [
    el('h2', {}, title),
    el('button', { type: 'button', class: 'big', onclick: () => { closeSheet(); fn(); } }, okLabel),
    el('button', { type: 'button', class: 'secondary wide', onclick: closeSheet }, 'Cancel'),
  ]);
}
// The cover sits above the sheets, so its undo asks for a second tap instead.
$('passUndo').addEventListener('click', () => {
  const b = $('passUndo');
  if (b.dataset.armed) { delete b.dataset.armed; send('localUndo'); return; }
  b.dataset.armed = '1';
  b.textContent = 'Tap again to undo';
  clearTimeout(b.timer);
  b.timer = setTimeout(() => { delete b.dataset.armed; b.textContent = '↶ Undo the last move'; }, 3000);
});

$('menuBtn').addEventListener('click', () => openSheet('menu', () => [
  el('h2', {}, 'Menu'),
  el('button', { type: 'button', class: 'big', disabled: !view.canUndo, onclick: () => { closeSheet(); send('localUndo'); } }, '↶ Undo the last move'),
  el('button', {
    type: 'button', class: 'secondary wide',
    onclick: () => confirmSheet('End this game and go back to the setup screen?', 'End game', () => send('localQuit')),
  }, 'End game'),
  el('button', { type: 'button', class: 'secondary wide', onclick: closeSheet }, 'Close'),
]));

const MODULE_LABEL = {
  pot: 'Pot rule (pot roll after a steal; a 7 ends the turn; snake eyes takes the pot)',
  walls: 'City walls (2 brick, +2 hand limit each, max 3)',
};
const local = { draft: null };

function defaultDraft() {
  const last = view.lastSetup || {};
  const lobby = view.lobby;
  const prev = view.seats && view.seats.length ? view.seats : null;
  return {
    seats: prev ? prev.map((x) => ({ ...x })) : lobby.colors.slice(0, lobby.minPlayers).map((color) => ({ name: '', color, bot: false })),
    board: last.board || 'random',
    modules: last.modules || ['pot', 'walls'],
    vpTarget: last.vpTarget || 8,
  };
}

function renderLocalSetup() {
  const lobby = view.lobby;
  const d = (local.draft ||= defaultDraft());
  const list = $('seatList');
  list.replaceChildren(...d.seats.map((seat, i) => {
    const input = el('input', { value: seat.name, placeholder: seat.bot ? BOT_NAMES[i] : `Player ${i + 1}`, maxlength: '16', autocapitalize: 'words', 'aria-label': `Player ${i + 1} name` });
    input.addEventListener('input', () => { seat.name = input.value; });
    const nextColor = () => {
      const used = new Set(d.seats.map((x) => x.color));
      const order = lobby.colors;
      for (let k = 1; k <= order.length; k++) {
        const c = order[(order.indexOf(seat.color) + k) % order.length];
        if (!used.has(c)) { seat.color = c; break; }
      }
      renderLocalSetup();
    };
    return el('li', {},
      el('button', { type: 'button', class: 'seat-color', style: `background:${PLAYER_COLORS[seat.color]};color:${inkOn(seat.color)}`, 'aria-label': `Color: ${COLOR_NAMES[seat.color] || seat.color}. Tap to change.`, onclick: nextColor }, COLOR_NAMES[seat.color] || seat.color),
      input,
      el('button', { type: 'button', class: `seat-kind${seat.bot ? '' : ' secondary'}`, 'aria-pressed': String(seat.bot), onclick: () => { seat.bot = !seat.bot; renderLocalSetup(); } }, seat.bot ? '🤖 Computer' : '👤 Person'),
      d.seats.length > lobby.minPlayers ? el('button', { type: 'button', class: 'seat-x secondary', 'aria-label': `Remove player ${i + 1}`, onclick: () => { d.seats.splice(i, 1); renderLocalSetup(); } }, '✕') : null);
  }));
  $('seatCount').textContent = `${d.seats.length} of ${lobby.maxPlayers}`;
  $('addSeat').disabled = d.seats.length >= lobby.maxPlayers;
  $('localMaps').replaceChildren(...lobby.maps.map((m) => el('button', {
    type: 'button', class: `map-choice ${d.board === m.id ? '' : 'secondary'}`, 'aria-pressed': String(d.board === m.id),
    onclick: () => { d.board = m.id; renderLocalSetup(); },
  }, el('b', {}, `${d.board === m.id ? '✓ ' : ''}${m.icon} ${m.name}${m.boats ? ' ⛵' : ''}`, m.beta ? el('span', { class: 'beta-tag' }, 'Test map') : null),
  m.description ? el('small', {}, m.beta ? `Not yet played; may change. ${m.description}` : m.description) : null)));
  $('localVp').textContent = d.vpTarget;
  $('localVpDown').disabled = d.vpTarget <= 3;
  $('localVpUp').disabled = d.vpTarget >= 20;
  $('localModules').replaceChildren(...Object.keys(MODULE_LABEL).map((m) => {
    const on = d.modules.includes(m);
    return el('button', { type: 'button', class: on ? '' : 'secondary', 'aria-pressed': String(on), onclick: () => { d.modules = on ? d.modules.filter((x) => x !== m) : [...d.modules, m]; renderLocalSetup(); } },
      `${on ? '✓ ' : ''}${MODULE_LABEL[m]}`);
  }));
}

$('addSeat').addEventListener('click', () => {
  const d = local.draft;
  const used = new Set(d.seats.map((x) => x.color));
  d.seats.push({ name: '', color: view.lobby.colors.find((c) => !used.has(c)), bot: false });
  renderLocalSetup();
});
$('localVpDown').addEventListener('click', () => { local.draft.vpTarget -= 1; renderLocalSetup(); });
$('localVpUp').addEventListener('click', () => { local.draft.vpTarget += 1; renderLocalSetup(); });
$('localStart').addEventListener('click', () => {
  const d = local.draft;
  const seats = d.seats.map((x, i) => ({ ...x, name: x.name.trim() || (x.bot ? BOT_NAMES[i] : '') }));
  const names = seats.map((x) => x.name.toLowerCase());
  let problem = '';
  if (seats.some((x) => !x.name)) problem = 'Every person needs a name.';
  else if (new Set(names).size !== names.length) problem = 'Two players have the same name.';
  else if (!seats.some((x) => !x.bot)) problem = 'At least one player must be a person.';
  $('localError').textContent = problem;
  if (problem) return;
  unlockAudio();
  send('localStart', { seats, board: d.board, modules: d.modules, vpTarget: d.vpTarget });
  local.draft = null;
});

// Exposed for automated browser checks only.
window.__catan = { get view() { return view; }, ui };

net.connect();
