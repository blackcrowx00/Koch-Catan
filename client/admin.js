// Host / admin page (docs/SPEC.md "Admin page"). Card counts only, never hands.
import { createConnection } from './net.js';
import { applyTheme, THEMES } from './theme.js';

applyTheme();
import { describe } from './format.js';
import { describe as describeLeadville, money } from './property-game/ui/describe.js';

const $ = (id) => document.getElementById(id);
const PIN_KEY = 'catan.adminPin';
let view = null;
let authed = false;

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'onclick') node.addEventListener('click', v);
    else if (k === 'disabled') node.disabled = Boolean(v);
    else node.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c != null && c !== false) node.append(c.nodeType ? c : document.createTextNode(String(c)));
  return node;
}

function toast(text) {
  const item = el('div', { class: 'toast-item' }, text);
  $('toast').append(item);
  $('toast').hidden = false;
  setTimeout(() => { item.remove(); if (!$('toast').children.length) $('toast').hidden = true; }, 3000);
}

function loadPin() { try { return sessionStorage.getItem(PIN_KEY) || ''; } catch { return ''; } }
function savePin(p) { try { sessionStorage.setItem(PIN_KEY, p); } catch { /* ignore */ } }

const net = createConnection({
  onOpen() { const pin = loadPin(); if (pin) net.raw({ type: 'adminAuth', pin }); },
  onState(state) { view = state; render(); },
  onStatus(s) { $('banner').hidden = s === 'online' || !view; },
  onError(msg) {
    if (msg.code === 'BAD_PIN') { authed = false; $('pinError').textContent = 'Wrong PIN.'; render(); return; }
    toast(msg.message);
  },
  onMessage(msg) {
    if (msg.type === 'adminOk') { authed = true; $('pinError').textContent = ''; render(); }
  },
}, { player: false });

function unlock() {
  const pin = $('pin').value.trim();
  if (!pin) return;
  savePin(pin);
  net.raw({ type: 'adminAuth', pin });
}
$('pinBtn').addEventListener('click', unlock);
$('pin').addEventListener('keydown', (e) => { if (e.key === 'Enter') unlock(); });

const send = (type, fields) => net.send(type, fields);
const MODULE_LABEL = {
  pot: 'Pot rule (pot roll after a steal; a 7 ends the turn; snake eyes takes the pot)',
  walls: 'City walls (2 brick, +2 hand limit each, max 3)',
};
const confirmThen = (text, fn) => () => { if (window.confirm(text)) fn(); };

const isLeadville = () => Boolean(view && view.hub.picked === 'leadville');

function nameOf(id) {
  const list = view.game ? view.game.players : view.lobby.players;
  return list.find((p) => p.id === id)?.name || '?';
}

function render() {
  $('pinCard').hidden = authed;
  $('adminBody').hidden = !authed || !view || !view.admin;
  if (!authed || !view || !view.admin) return;
  const a = view.admin;

  // Join URL: the address this page was opened from works for phones too, unless it's localhost.
  const here = `${location.protocol}//${location.host}/`;
  const lanUrl = a.urls.find((u) => !u.includes('localhost')) || here;
  // catan.local first: it stays the same when the hotspot hands out a new IP address.
  const main = a.publicUrl || a.localUrl || (location.hostname === 'localhost' || location.hostname === '127.0.0.1' ? lanUrl : here);
  $('joinUrl').textContent = main;
  const others = a.urls.filter((u) => u !== main && !u.includes('localhost'));
  $('otherUrls').textContent = !others.length ? ''
    : main === a.localUrl ? `If that doesn't open on a phone, use ${others.join('  or  ')}` : `Also: ${others.join('  ')}`;

  // Reclaim requests
  $('reclaimCard').hidden = !a.reclaims.length;
  $('reclaims').replaceChildren(...a.reclaims.map((r) => el('div', { class: 'row wrap' },
    el('span', { class: 'grow' }, `Someone wants ${r.name}'s seat`),
    el('button', { type: 'button', onclick: () => send('approveReclaim', { requestId: r.id }) }, 'Approve'),
    el('button', { type: 'button', class: 'secondary', onclick: () => send('denyReclaim', { requestId: r.id }) }, 'Deny'))));

  // Theme for everyone (the admin page shows it too).
  const theme = applyTheme(view.lobby.settings.theme);
  $('themes').replaceChildren(...THEMES.map((t) => el('button', {
    type: 'button', class: `map-choice ${theme === t.id ? '' : 'secondary'}`, 'aria-pressed': String(theme === t.id),
    onclick: () => send('setTheme', { theme: t.id }),
  }, el('b', {}, `${theme === t.id ? '✓ ' : ''}${t.name}`), el('small', {}, t.description))));

  const inGame = view.mode === 'game';
  const hub = !inGame && !view.hub.picked;
  $('pickCard').hidden = !hub;
  $('setupCard').hidden = inGame || hub;
  $('gameCard').hidden = !inGame;
  $('logCard').hidden = !inGame;
  if (inGame) renderGame(); else if (hub) renderPick(); else renderSetup();
}

/** Main lobby: who's here, what they want, and the button that opens a game on every phone. */
function renderPick() {
  const { games, votes } = view.hub;
  const people = view.lobby.players;
  $('pickWho').textContent = people.length ? `Here: ${people.map((p) => p.name).join(', ')}. Tap a game to open it on every phone.` : 'No one has joined yet.';
  $('pickGames').replaceChildren(...games.map((g) => {
    const voters = people.filter((p) => votes[p.id] === g.id).map((p) => p.name);
    return el('button', { type: 'button', class: 'map-choice', disabled: !g.ready, onclick: () => send('pickGame', { game: g.id }) },
      el('b', {}, `${g.icon} ${g.name}`, g.ready ? null : el('span', { class: 'beta-tag' }, 'Coming soon')),
      el('small', {}, voters.length ? `👍 ${voters.length}: ${voters.join(', ')}` : 'No votes yet'));
  }));
}

function renderSetup() {
  const lobby = view.lobby;
  const ids = lobby.players.map((p) => p.id);
  const move = (i, d) => {
    const order = ids.slice();
    [order[i], order[i + d]] = [order[i + d], order[i]];
    send('setSeats', { order });
  };
  $('seats').replaceChildren(...lobby.players.map((p, i) => el('li', { class: p.connected ? '' : 'away' },
    el('span', { class: 'dot' }), el('span', { class: 'name grow' }, `${i + 1}. ${p.bot ? '🤖 ' : ''}${p.name}`),
    el('button', { type: 'button', class: 'secondary', 'aria-label': `Move ${p.name} up`, disabled: i === 0, onclick: () => move(i, -1) }, '↑'),
    el('button', { type: 'button', class: 'secondary', 'aria-label': `Move ${p.name} down`, disabled: i === ids.length - 1, onclick: () => move(i, 1) }, '↓'),
    el('button', { type: 'button', class: 'secondary', 'aria-label': `Remove ${p.name}`, onclick: confirmThen(`Remove ${p.name} from the lobby?`, () => send('kickPlayer', { playerId: p.id })) }, '✕'))));
  if (!lobby.players.length) $('seats').replaceChildren(el('li', { class: 'muted' }, 'No one has joined yet.'));

  $('setupTitle').textContent = `Before the game: ${view.hub.games.find((g) => g.id === view.hub.picked).name}`;
  $('catanRules').hidden = isLeadville(); // points, family rules, and maps are Catan's

  const s = lobby.settings;
  $('vp').textContent = s.vpTarget;
  $('vpDown').disabled = s.vpTarget <= 3;
  $('vpUp').disabled = s.vpTarget >= 20;
  $('modules').replaceChildren(...view.admin.options.modules.map((m) => {
    const on = s.modules.includes(m);
    return el('button', { type: 'button', class: on ? '' : 'secondary', onclick: () => send('setRules', { modules: on ? s.modules.filter((x) => x !== m) : [...s.modules, m] }) },
      `${on ? '✓ ' : ''}${MODULE_LABEL[m] || m}`);
  }));
  $('boards').replaceChildren(el('h3', {}, 'Map'), ...view.admin.options.boards.map((b) => el('button', {
    type: 'button', class: `map-choice ${s.board === b.id ? '' : 'secondary'}`, onclick: () => send('setRules', { board: b.id }),
  }, el('b', {}, `${s.board === b.id ? '✓ ' : ''}${b.icon || ''} ${b.name}${b.boats ? ' ⛵' : ''}`, b.beta ? el('span', { class: 'beta-tag' }, 'Test map') : null), el('small', {}, b.beta ? `Not yet played; may change. ${b.description}` : b.description))));

  const n = lobby.players.length;
  const ok = n >= lobby.minPlayers && n <= lobby.maxPlayers;
  $('startBtn').disabled = !ok;
  $('addBotBtn').disabled = n >= lobby.maxPlayers;
  $('startHint').textContent = ok ? `${n} players ready.` : `Need ${lobby.minPlayers}-${lobby.maxPlayers} players (have ${n}).`;
}

$('vpDown').addEventListener('click', () => send('setRules', { vpTarget: view.lobby.settings.vpTarget - 1 }));
$('vpUp').addEventListener('click', () => send('setRules', { vpTarget: view.lobby.settings.vpTarget + 1 }));
$('hubBtn').addEventListener('click', () => send('pickGame', { game: null }));
$('startBtn').addEventListener('click', () => send('startGame'));
$('addBotBtn').addEventListener('click', () => send('addBot'));
$('skipBtn').addEventListener('click', () => confirmThen(isLeadville()
  ? 'Skip the current turn? A debt is paid by selling and mortgaging, and an auction is called off.'
  : 'Skip the current turn? Any pending choices are made at random.', () => send('skipTurn'))());
$('undoBtn').addEventListener('click', confirmThen('Undo the last action?', () => send('undo')));
$('resetBtn').addEventListener('click', confirmThen('End this game for everyone and go back to the lobby?', () => send('resetGame')));

// What Leadville-opoly is waiting for, by phase.
const LEADVILLE_STEP = { pick: 'picking a piece', first: 'rolling to go first', roll: 'roll', buy: 'buy or not', pay: 'rent', auction: 'bid', end: 'end of turn' };

const inDebt = (g, id) => g.phase !== 'auction' && g.phase !== 'pay' && g.players.find((p) => p.id === id)?.cash < 0;

function pendingFor(g, id) {
  if (isLeadville()) return g.trade?.to === id ? 'trade answer' : g.actor === id && inDebt(g, id) ? 'debt' : g.actor === id ? LEADVILLE_STEP[g.phase] : null;
  if (g.phase === 'orderRoll') return g.orderRoll.pending.includes(id) ? 'turn-order roll' : null;
  if (g.phase === 'setup') return g.setup.order[g.setup.index] === id ? `placing a ${g.setup.step}` : null;
  if (g.phase !== 'main') return null;
  if (g.turn.step === 'discard') return g.turn.pendingDiscards[id] ? `discard ${g.turn.pendingDiscards[id]}` : null;
  if (g.turn.step === 'robber' && g.turn.activePlayerId === id) return 'move the robber';
  if (g.turn.step === 'potRoll' && g.turn.activePlayerId === id) return 'pot roll';
  return null;
}

function renderCatanStatus(g) {
  const active = g.turn ? g.turn.activePlayerId : g.setup ? g.setup.order[g.setup.index] : null;
  const phaseText = { orderRoll: 'Rolling for turn order', setup: 'Setup', main: `Turn ${g.turn?.number}`, ended: `Game over: ${g.winner ? nameOf(g.winner) : '?'} won` }[g.phase];
  $('gameStatus').textContent = `${phaseText}${active && g.phase !== 'ended' ? ` · ${nameOf(active)} (${g.turn ? g.turn.step : g.setup?.step || ''})` : ''} · VP to win: ${g.rules.vpTarget}`;
}

function renderGame() {
  const g = view.game;
  if (isLeadville()) {
    $('gameStatus').textContent = g.phase === 'ended' ? `Game over: ${nameOf(g.winner)} won`
      : `Round ${g.round}${g.rules.rounds ? ` of ${g.rules.rounds}` : ''} · ${nameOf(g.actor)} (${LEADVILLE_STEP[g.phase]})`;
  } else renderCatanStatus(g);
  // People who joined during this game: ending the game seats them for the next one.
  const waiting = view.lobby.players.filter((p) => p.waiting).map((p) => p.name);
  if (waiting.length) $('gameStatus').append(el('div', { class: 'waiting-note' }, `🙋 Waiting to play: ${waiting.join(', ')}. Tap "End game and go back to the lobby" to seat them in a new game.`));

  $('gamePlayers').replaceChildren(...g.players.map((p) => {
    const pending = pendingFor(g, p.id);
    return el('li', { class: p.connected ? '' : 'away' },
      el('span', { class: 'dot' }),
      el('span', { class: 'name grow' }, `${p.bot ? '🤖 ' : ''}${p.name}${p.kicked ? ' (removed)' : p.out ? ' (bankrupt)' : ''}`,
        el('small', { class: 'muted' }, ` ${isLeadville() ? money(p.cash) : `${p.vp} VP · ${p.handCount} card${p.handCount === 1 ? '' : 's'}`}${p.connected ? '' : ' · offline'}`)),
      pending && !p.kicked ? el('button', { type: 'button', class: 'secondary', title: `Answer for them: ${pending}`, onclick: confirmThen(pending === 'debt' ? `Pay ${p.name}'s debt for them? This sells their buildings and mortgages their places as needed. If that isn't enough, they go bankrupt.`
        : `Answer ${p.name}'s ${pending} ${isLeadville() ? 'for them (roll, pass, say no, or end the turn)' : 'with a random choice'}?`, () => send('resolvePrompt', { playerId: p.id })) }, `Resolve: ${pending}`) : null,
      !p.kicked && !p.out && g.phase !== 'ended' ? el('button', { type: 'button', class: 'secondary', 'aria-label': `Kick ${p.name}`, onclick: confirmThen(`Remove ${p.name} from the game? ${isLeadville() ? 'Their places go back to unsold.' : 'Their pieces stay; their cards are removed.'}`, () => send('kickPlayer', { playerId: p.id })) }, 'Kick') : null);
  }));
  $('skipBtn').disabled = g.phase === 'ended';
  $('undoBtn').disabled = view.admin.snapshots.length < 2;

  const snaps = view.admin.snapshots.slice(0, 8);
  $('snapshots').replaceChildren(...snaps.map((s, i) => el('div', { class: 'row' },
    el('span', { class: 'grow muted' }, `${new Date(s.savedAt).toLocaleTimeString()} · ${s.phase}${s.turn ? ` ${isLeadville() ? 'round' : 'turn'} ${s.turn}` : ''}${i === 0 ? ' (now)' : ''}`),
    i === 0 ? null : el('button', { type: 'button', class: 'secondary', onclick: confirmThen('Go back to this save? Everything after it is lost.', () => send('loadSave', { version: s.version })) }, 'Load'))));

  const lines = g.log.map((e) => (isLeadville() ? describeLeadville(e, nameOf) : describe(e, nameOf, null))).filter(Boolean);
  $('adminLog').replaceChildren(...lines.slice(-30).reverse().map((t) => el('li', {}, t)));
}

$('pin').value = loadPin();
net.connect();
