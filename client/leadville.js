// Leadville-opoly on a phone: puts the game's own screen (property-game/ui) inside the app, with
// the app's player strip (chat, who's offline), turn alert, and Play again around it.
import { mount } from './property-game/ui/index.js';
import { describe, money, BIG } from './property-game/ui/describe.js';
import { moveTime } from './property-game/engine/pace.js';
import { PLAYER_COLORS } from './board.js';

// The server sends a move's new state and its events as two messages; wait this long so the
// screen is drawn once, with the dice rolling.
const DRAW_WAIT_MS = 30;

/** app: { el, swatch, send, openChat, unreadFor, turnAlert, toast, nameOf } from app.js. */
export function createLeadvilleScreen({ strip, board, controls }, app) {
  const { el } = app;
  let screen = null;
  let view = null;
  let events = [];
  let timer = null;
  const toasts = new Set(); // pop-ups waiting for a piece to arrive
  let alerted = {}; // the last trade and the last turn or bid we alerted about, so each one shows once

  function draw() {
    timer = null;
    if (!view) return;
    const g = view.game;
    screen ||= mount(board, { send: ({ type, ...fields }) => app.send(type, fields) });
    // The lobby's color names become the same colors the rest of the app uses.
    screen.update({ ...g, players: g.players.map((p) => ({ ...p, color: PLAYER_COLORS[p.color] || p.color })) }, events);
    events = [];
  }

  // Leave the buttons alone when nothing about them changed, so a tap isn't lost to a redraw.
  function put(box, nodes) {
    if (nodes.map((n) => n.outerHTML).join('') !== box.innerHTML) box.replaceChildren(...nodes);
  }

  function renderStrip() {
    const g = view.game;
    const you = view.you.id;
    const chip = (id, name, icon, stats, { active, away, out, bot }) => {
      const canChat = id !== you && !bot;
      const unread = app.unreadFor(id);
      const cls = ['chip', active ? 'active' : '', away ? 'away' : '', out ? 'kicked' : '', canChat ? 'chatty' : ''].join(' ');
      return el('div', canChat ? { class: cls, 'data-id': id, role: 'button', tabindex: '0', 'aria-label': `Chat with ${name}${unread ? `, ${unread} new` : ''}`, onclick: () => app.openChat(id) } : { class: cls },
        icon,
        el('span', { class: 'chip-name' }, `${bot ? '🤖 ' : ''}${name}${id === you ? ' (you)' : ''}`, canChat ? el('span', { class: 'chat-icon', 'aria-hidden': 'true' }, ' 💬') : null),
        unread ? el('span', { class: 'chat-badge', 'aria-hidden': 'true' }, String(unread)) : null,
        el('span', { class: 'chip-stats' }, stats));
    };
    put(strip, [
      ...g.players.map((p) => chip(p.id, p.name, app.swatch(p, g.players), `${money(p.cash)}${p.out ? ' · out' : ''}${p.connected ? '' : ' · offline'}`,
        { active: p.id === g.actor, away: !p.connected, out: p.out, bot: p.bot })),
      ...view.lobby.players.filter((p) => p.waiting).map((p) => chip(p.id, p.name, el('span', { class: 'pot-icon' }, '🙋'), 'waiting', {})),
    ]);
  }

  function alertTurn() {
    const g = view.game;
    const you = view.you.id;
    if (!g.trade) alerted.trade = null;
    const now = g.phase === 'ended' ? null
      : g.trade?.to === you ? ['Trade offer!', `trade ${g.trade.from} ${JSON.stringify(g.trade.give)} ${JSON.stringify(g.trade.get)}`]
        : g.actor !== you ? null
          : g.phase === 'auction' ? ['Your bid!', `auction ${g.round} ${g.auction.pos} ${g.auction.bid}`]
            : g.phase === 'pick' ? ['Pick a piece!', 'pick']
              : g.phase === 'first' ? ['Roll to go first!', `first ${g.first.tries}`] : ['Your turn!', `turn ${g.round} ${g.turn}`];
    // Answering a trade or bidding must not announce your turn again.
    const kind = g.trade?.to === you ? 'trade' : g.phase === 'auction' ? 'bid' : 'turn';
    if (!now || now[1] === alerted[kind]) return;
    alerted[kind] = now[1];
    app.turnAlert(now[0]);
  }

  return {
    /** Show the latest state. */
    render(state) {
      view = state;
      renderStrip();
      alertTurn();
      put(controls, view.game.phase === 'ended'
        ? [el('button', { type: 'button', class: 'big', onclick: () => app.send('playAgain') }, 'Play again')] : []);
      if (!timer) timer = setTimeout(draw, DRAW_WAIT_MS);
    },
    onEvents(list) {
      events.push(...list);
      // Pop-ups wait until the piece has arrived, so they don't give away where it lands.
      const lines = list.filter((e) => BIG.has(e.type)).map((e) => describe(e, app.nameOf));
      const show = () => { for (const text of lines) app.toast(text, 3500); };
      const wait = lines.length ? moveTime(list) : 0;
      if (wait) { const t = setTimeout(() => { toasts.delete(t); show(); }, wait); toasts.add(t); } else show();
      if (view && !timer) timer = setTimeout(draw, DRAW_WAIT_MS);
    },
    /** The game is over or this phone left it: forget everything. */
    close() {
      clearTimeout(timer);
      for (const t of toasts) clearTimeout(t);
      toasts.clear();
      if (screen) screen.unmount();
      screen = view = timer = null;
      alerted = {};
      events = [];
    },
  };
}
