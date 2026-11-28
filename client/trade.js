// Trading UI: player offers (several open at once), counters, and bank/port trades.
// Rules (docs/RULES.md "Trading"): active player only, after rolling; each side gives at
// least 1 card; no resource on both sides; counters go only to the active player.
import { ICON } from './board.js';
import { cardsText } from './format.js';

const RES = ['wood', 'brick', 'sheep', 'wheat', 'ore'];
const $ = (id) => document.getElementById(id);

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

const total = (cards) => RES.reduce((n, r) => n + (cards[r] || 0), 0);
const has = (hand, cards) => RES.every((r) => (hand[r] || 0) >= (cards[r] || 0));
const clean = (cards) => Object.fromEntries(RES.filter((r) => cards[r] > 0).map((r) => [r, cards[r]]));

/** Open offers, shown to everyone; buttons depend on who you are. */
export function renderOffers(g, ctx) {
  const box = $('offers');
  const offers = (g.turn && g.turn.offers) || [];
  box.replaceChildren();
  if (!offers.length || g.phase !== 'main') { box.hidden = true; return; }
  box.hidden = false;
  const active = g.turn.activePlayerId;
  const you = ctx.youId;
  const hand = (ctx.me && ctx.me.resources) || {};

  box.append(el('h3', {}, 'Trade offers'));
  for (const o of offers) {
    const fromActive = o.from === active;
    const forYou = fromActive ? you !== active && (o.to === null || o.to === you) : o.to === you;
    const who = o.from === you ? 'You' : ctx.nameOf(o.from);
    const target = o.to ? ` → ${o.to === you ? 'you' : ctx.nameOf(o.to)}` : ' → everyone';
    // Cards are named from the offerer's side: they give `give` and want `get`.
    const line = el('div', { class: 'offer-line' },
      el('b', {}, `${who}${o.counterOf ? ' (counter)' : ''}${target}`),
      el('div', {}, `gives ${cardsText(o.give)} · wants ${cardsText(o.get)}`));
    const buttons = el('div', { class: 'row wrap' });

    if (forYou) {
      const affordable = has(hand, o.get);
      buttons.append(el('button', {
        type: 'button', disabled: !affordable,
        onclick: () => ctx.send('respondTrade', { offerId: o.id, response: 'accept' }),
      }, affordable ? 'Accept' : 'Need cards'));
      if (fromActive) {
        buttons.append(el('button', { type: 'button', class: 'secondary', onclick: () => openCounterSheet(g, ctx, o) }, 'Counter'));
      }
      buttons.append(el('button', { type: 'button', class: 'secondary', onclick: () => ctx.send('respondTrade', { offerId: o.id, response: 'decline' }) }, 'Decline'));
    }
    if (o.from === you) {
      buttons.append(el('button', { type: 'button', class: 'secondary', onclick: () => ctx.send('cancelTrade', { offerId: o.id }) }, 'Cancel offer'));
    }
    const declined = o.declinedBy.length ? el('small', { class: 'muted' }, `Declined: ${o.declinedBy.map(ctx.nameOf).join(', ')}`) : null;
    box.append(el('div', { class: `offer${forYou ? ' for-you' : ''}` }, line, declined, buttons.childNodes.length ? buttons : null));
  }
}

/** Picker rows: one stepper per resource. */
function pickerRows(cards, { max, blocked, onChange }) {
  return el('div', { class: 'pickers' }, RES.map((r) => {
    const n = cards[r] || 0;
    const isBlocked = blocked.has(r);
    return el('div', { class: `picker${isBlocked ? ' blocked' : ''}` },
      el('span', { class: 'picker-label' }, `${ICON[r]}${max ? ` (${max[r] || 0})` : ''}`),
      el('button', { type: 'button', class: 'secondary', 'aria-label': `less ${r}`, disabled: n === 0, onclick: () => onChange(r, -1) }, '−'),
      el('b', { class: 'picker-n' }, n),
      el('button', {
        type: 'button', class: 'secondary', 'aria-label': `more ${r}`,
        disabled: isBlocked || (max && n >= (max[r] || 0)),
        onclick: () => onChange(r, 1),
      }, '+'));
  }));
}

/**
 * Offer composer. Re-renders itself on every change; header() adds anything above it (tabs).
 */
function openComposer(ctx, state, { title, submitLabel, onSubmit, players, header = () => [] }) {
  const hand = ctx.me.resources;
  const rerender = () => ctx.openSheet('trade', build);
  function build() {
    const valid = total(state.give) >= 1 && total(state.get) >= 1 && has(hand, state.give);
    return [
      ...header(),
      el('h2', {}, title),
      el('h3', {}, 'You give'),
      pickerRows(state.give, {
        max: hand,
        blocked: new Set(RES.filter((r) => state.get[r] > 0)),
        onChange: (r, d) => { state.give[r] = Math.max(0, (state.give[r] || 0) + d); rerender(); },
      }),
      el('h3', {}, 'You get'),
      pickerRows(state.get, {
        blocked: new Set(RES.filter((r) => state.give[r] > 0)),
        onChange: (r, d) => { state.get[r] = Math.max(0, Math.min(19, (state.get[r] || 0) + d)); rerender(); },
      }),
      players ? el('div', { class: 'row wrap target' },
        el('span', { class: 'muted' }, 'Offer to:'),
        [{ id: null, name: 'Everyone' }, ...players].map((p) => el('button', {
          type: 'button', class: state.to === p.id ? '' : 'secondary', onclick: () => { state.to = p.id; rerender(); },
        }, p.name))) : null,
      el('p', { class: 'muted' }, total(state.give) < 1 || total(state.get) < 1 ? 'Each side gives at least one card. A resource can only be on one side.' : ''),
      el('div', { class: 'row' },
        el('button', { type: 'button', class: 'secondary', onclick: ctx.closeSheet }, 'Close'),
        el('button', { type: 'button', class: 'grow', disabled: !valid, onclick: () => { onSubmit(); ctx.closeSheet(); } }, submitLabel)),
    ];
  }
  rerender();
}

/** Active player's trade sheet: offer to players, or trade with the bank/ports. */
export function openTradeSheet(g, ctx, tab = 'players') {
  const state = { give: {}, get: {}, to: null, bankGive: null, bankGet: null };
  const others = g.players.filter((p) => p.id !== ctx.youId && !p.kicked);
  const ratios = g.prompt.ratios || {};
  const hand = ctx.me.resources;

  const tabs = (current) => el('div', { class: 'tabs' },
    el('button', { type: 'button', class: current === 'players' ? '' : 'secondary', onclick: () => show('players') }, 'Players'),
    el('button', { type: 'button', class: current === 'bank' ? '' : 'secondary', onclick: () => show('bank') }, 'Bank / port'));

  function show(which) {
    if (which === 'players') {
      openComposer(ctx, state, {
        title: 'Offer a trade',
        submitLabel: 'Send offer',
        players: others,
        header: () => [tabs('players')],
        onSubmit: () => ctx.send('proposeTrade', { give: clean(state.give), get: clean(state.get), to: state.to }),
      });
      return;
    }
    // Bank / port: pick what to give (at your best ratio) and what to get.
    const giveable = RES.filter((r) => hand[r] >= ratios[r]);
    const build = () => [
      tabs('bank'),
      el('h2', {}, 'Trade with the bank'),
      el('p', { class: 'muted' }, 'Uses your best rate: 4:1 bank, 3:1 port, or 2:1 for a matching port.'),
      el('h3', {}, 'Give'),
      el('div', { class: 'row wrap' }, RES.map((r) => el('button', {
        type: 'button', class: state.bankGive === r ? '' : 'secondary', disabled: !giveable.includes(r),
        onclick: () => { state.bankGive = r; if (state.bankGet === r) state.bankGet = null; ctx.openSheet('trade', build); },
      }, `${ratios[r]}${ICON[r]}`))),
      giveable.length ? null : el('p', { class: 'muted' }, 'You need more cards of one kind to trade with the bank.'),
      el('h3', {}, 'Get'),
      el('div', { class: 'row wrap' }, RES.map((r) => el('button', {
        type: 'button', class: state.bankGet === r ? '' : 'secondary', disabled: r === state.bankGive,
        onclick: () => { state.bankGet = r; ctx.openSheet('trade', build); },
      }, `1${ICON[r]}`))),
      el('div', { class: 'row' },
        el('button', { type: 'button', class: 'secondary', onclick: ctx.closeSheet }, 'Close'),
        el('button', {
          type: 'button', class: 'grow', disabled: !state.bankGive || !state.bankGet,
          onclick: () => { ctx.send('bankTrade', { give: state.bankGive, get: state.bankGet, count: 1 }); state.bankGive = null; state.bankGet = null; ctx.closeSheet(); },
        }, state.bankGive && state.bankGet ? `Trade ${ratios[state.bankGive]}${ICON[state.bankGive]} for 1${ICON[state.bankGet]}` : 'Trade')),
    ];
    ctx.openSheet('trade', build);
  }
  show(tab);
}

/** A non-active player answers an offer with their own terms (goes to the active player). */
function openCounterSheet(g, ctx, offer) {
  // Start from the mirror of the offer: you give what they want, you get what they give.
  const state = { give: { ...offer.get }, get: { ...offer.give }, to: offer.from };
  openComposer(ctx, state, {
    title: `Counter ${ctx.nameOf(offer.from)}'s offer`,
    submitLabel: 'Send counter',
    onSubmit: () => ctx.send('respondTrade', { offerId: offer.id, response: 'counter', give: clean(state.give), get: clean(state.get) }),
  });
}
