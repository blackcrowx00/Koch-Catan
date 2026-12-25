// The trade screens: filling in an offer, answering one, and showing everyone a finished trade. They only read the view.
import { BOARD, COLORS } from '../config.js';
import { esc } from './deed.js';

export const TRADE_CSS = `
.lv .deed.trade{max-width:560px;font-size:17px}
.lv .trade h3{margin:4px 0 10px;text-transform:none}
.lv .sides{display:grid;grid-template-columns:1fr 1fr;gap:8px;text-align:left}
.lv .sides>div{border:3px solid #3b2f22;border-radius:10px;overflow:hidden;background:#fbf5e6;color:#1d1a16;min-width:0}
.lv .sides h4{margin:0;padding:8px;font-size:17px;color:#fff;background:#8c3b2e}
.lv .sides>div+div h4{background:#1f6b3f}
.lv .sides p{display:flex;align-items:center;gap:8px;margin:0;padding:8px;border-top:1px solid #3b2f2255;font-weight:bold;overflow-wrap:anywhere}
.lv .sides p i{flex:none;width:14px;align-self:stretch;min-height:28px;border:1px solid #3b2f22}
.lv .sides small{display:block;font-size:14px;font-weight:normal}
.lv .trade .forms{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:8px}
.lv .trade fieldset{min-width:0;margin:0;border:2px solid #3b2f22;border-radius:10px;color:#1d1a16}
.lv .trade label{color:#1d1a16}
.lv .trade .stay{border-top:2px solid #3b2f22;margin-top:8px}
.lv .trade .stay .sides p{padding:4px 8px}
.lv .trade [data-sum]{max-height:25vh;overflow:auto}
.lv .trade .btns{display:flex;flex-wrap:wrap}.lv .trade .btns button{flex:1 1 130px}
.lv .no{background:#8c3b2e}`;

const side = (title, o, mortgaged) => `<div><h4>${esc(title)}</h4>${[
  ...o.places.map(i => `<p><i style="background:${COLORS[BOARD[i].set]}"></i><span>${esc(BOARD[i].name)}<small>${mortgaged.includes(i) ? '<b>Mortgaged</b>' : `Price $${BOARD[i].price}`}</small></span></p>`),
  ...(o.cash ? [`<p>💵 $${o.cash}</p>`] : []),
  ...(o.cards ? [`<p>🎟️ ${o.cards} jail card${o.cards === 1 ? '' : 's'}</p>`] : []),
].join('') || '<p>Nothing</p>'}</div>`;

/** Both halves of a trade, side by side. t: { from, to, give, get }. Someone in the trade reads "You give" and "You get". */
export function sides(v, t, mortgaged = Object.keys(v.mortgaged).map(Number), past = false) {
  const name = id => v.players.find(p => p.id === id)?.name || '?';
  if (v.you === t.from) return `<div class="sides">${side(past ? 'You gave' : 'You give', t.give, mortgaged)}${side(past ? 'You got' : 'You get', t.get, mortgaged)}</div>`;
  if (v.you === t.to) return `<div class="sides">${side(past ? 'You gave' : 'You give', t.get, mortgaged)}${side(past ? 'You got' : 'You get', t.give, mortgaged)}</div>`;
  const gives = past ? 'gave' : 'gives';
  return `<div class="sides">${side(`${name(t.from)} ${gives}`, t.give, mortgaged)}${side(`${name(t.to)} ${gives}`, t.get, mortgaged)}</div>`;
}

const box = (label, title, body) => `<div class="deed trade" role="dialog" aria-modal="true" aria-label="${esc(label)}"><h3>${esc(title)}</h3>${body}</div>`;

/** An offer for this player. buttons: accept, refuse, and a way to look at the board first. */
export const offerCard = (v, buttons) => {
  const from = v.players.find(p => p.id === v.trade.from).name;
  return box('Trade offer', `${from} wants to trade with you`, `${sides(v, v.trade)}<div class="btns">${buttons}</div>`);
};
/** A finished trade, for everyone. e: the traded event. */
export const doneCard = (v, e, button) => {
  const name = id => (id === v.you ? 'you' : v.players.find(p => p.id === id)?.name || '?');
  const names = v.you === e.to ? [e.to, e.from] : [e.from, e.to], text = `${name(names[0])} and ${name(names[1])}`;
  return box('Trade complete', `Trade complete: ${text}`, `${sides(v, e, e.mortgaged, true)}<div class="btns">${button}</div>`);
};
/** The form for a new offer to one player. trade: what everyone may trade, from the prompt. */
export function tradeForm(v, to, trade, buttons) {
  const name = v.players.find(p => p.id === to).name;
  const half = (id, k, title) => `<fieldset><legend><b>${esc(title)}</b></legend>${trade[id].places.map(i => `<label><input type="checkbox" data-${k} value="${i}"><span style="flex:none;width:12px;height:28px;background:${COLORS[BOARD[i].set]}"></span>${esc(BOARD[i].name)}${v.mortgaged[i] ? ' (mortgaged)' : ''}</label>`).join('') || '<i>No places to trade yet (sell buildings in a set first)</i>'}
    <label>Cash $<input type="number" inputmode="numeric" min="0" id="${k}c" value="0"></label>${trade[id].cards ? '<label>' : '<label hidden style="display:none">'}Jail cards <input type="number" inputmode="numeric" min="0" max="${trade[id].cards}" id="${k}j" value="0"></label></fieldset>`;
  return box(`Trade with ${name}`, `Trade with ${name}`, `<div class="forms">${half(v.you, 'give', 'What you give')}${half(to, 'get', `What you want from ${name}`)}</div>
    <div class="stay"><div data-sum></div><div class="btns">${buttons}</div></div>`);
}
