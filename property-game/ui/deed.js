// The property card (like a paper title deed) and the "Who owns what" list. Both only read the view.
import { BOARD, COLORS, LEVELS, RUNS, SETS } from '../config.js';
import { spots, sellBack, buyBack, mortgageValue, placeRent, rentNow } from '../engine/deeds.js';

export const esc = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
export const levelNames = i => RUNS[BOARD[i].name] || LEVELS;
// Black or white, whichever reads better on this color.
const light = hex => [1, 3, 5].map(k => parseInt(hex.slice(k, k + 2), 16) / 255).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((n, c, k) => n + c * [0.2126, 0.7152, 0.0722][k], 0);
export const inkOn = hex => ((light(hex) + 0.05) / 0.05 > 1.05 / (light(hex) + 0.05) ? '#000000' : '#ffffff');

/** A player's color with readable text on it, for the owner's initial on a place. */
export const ownerStyle = color => (/^#[0-9a-f]{6}$/i.test(color) ? `background:${color};color:${inkOn(color)}` : '');

/** Rent is due: nothing else can happen until OK is tapped. button is the OK button. */
export function payCard(v, button) {
  const { to, pos, amount } = v.due, me = v.players.find(p => p.id === v.you), owner = v.players.find(p => p.id === to), left = me.cash - amount;
  return `<div class="veil"><div class="deed pay" role="alertdialog" aria-modal="true" aria-label="Rent to pay">
    <div class="band" style="background:${COLORS[BOARD[pos].set]};color:${inkOn(COLORS[BOARD[pos].set])}"><small>YOU LANDED ON</small><h3>${esc(BOARD[pos].name)}</h3></div>
    <div><b>${esc(owner.name)}</b> owns it. You owe</div><div class="sum">$${amount}</div>
    <div>Your money: $${Math.max(0, me.cash)} → <b>$${Math.max(0, left)}</b></div>
    ${left < 0 ? '<div class="foot">You don’t have enough. Pay what you have, then sell buildings or mortgage places for the rest.</div>' : ''}
    ${button}</div></div>`;
}

export const DEED_CSS = `
.lv .pay .sum{font-size:44px;font-weight:bold;line-height:1.2}.lv .pay button{width:100%;margin:12px 0 0}
.lv [data-p]{cursor:pointer}
.lv .veil{position:fixed;inset:0;z-index:30;background:#000a;overflow:auto;padding:max(12px,env(safe-area-inset-top)) 12px max(12px,env(safe-area-inset-bottom));display:flex}
.lv .deed{margin:auto;width:100%;max-width:340px;box-sizing:border-box;background:#fff;color:#1d1a16;border:3px solid #000;padding:8px;text-align:center;font-size:18px;line-height:1.3}
.lv .deed .band{border:2px solid #000;padding:12px 6px;margin-bottom:8px}
.lv .deed .band small{display:block;font-size:14px;letter-spacing:1px}
.lv .deed h3{font-size:25px;margin:4px 0;text-transform:uppercase}
.lv .deed table{width:100%;border-collapse:collapse;margin:4px 0}
.lv .deed td{padding:4px 8px;text-align:left}.lv .deed td+td{text-align:right}
.lv .deed tr.now td{background:#ffe9a8;font-weight:bold}
.lv .deed .foot{font-size:14px;margin:8px 4px}
.lv .deed .stay{position:sticky;bottom:0;padding-top:8px;background:#fff}
.lv .deed [data-close]{display:block;width:100%;margin:4px 0 0}
.lv .deed [data-close=offer]{background:#8c3b2e}
.lv .deed .who{border-top:2px solid #000;margin-top:8px;padding-top:8px}
.lv .owns{margin:8px 4px;padding:8px;background:#fbf5e6;border:1px solid #3b2f22;border-radius:8px;text-align:left}
.lv .owns h3{display:flex;align-items:center;gap:8px;font-size:19px;border-bottom:2px solid #3b2f22;padding-bottom:4px}
.lv .owns h4{margin:10px 0 2px;font-size:15px}
.lv .owns button{display:flex;align-items:center;gap:8px;width:100%;margin:4px 0;padding:6px 8px;background:#fff;color:#3b2f22;text-align:left}
.lv .owns button i{flex:none;width:14px;height:30px;border:1px solid #3b2f22}
.lv .owns button span{flex:1}.lv .owns button small{font-size:14px;font-weight:normal;text-align:right}`;

/** The card for one place or water. */
export function deed(v, i) {
  const b = BOARD[i], r = v.rules, set = spots(b.set), level = v.levels[i] || 0, color = COLORS[b.set];
  const owner = v.players.find(p => p.id === v.owners[i]), nameOf = j => v.players.find(p => p.id === v.owners[j])?.name;
  const owned = set.filter(j => owner && v.owners[j] === owner.id).length, full = owned === set.length;
  const row = (label, amount, now) => `<tr${now && owner && !v.mortgaged[i] ? ' class="now"' : ''}><td>${esc(label)}</td><td>$${amount}</td></tr>`;
  const names = levelNames(i);
  const rents = b.type === 'water'
    ? r.waterRent.map((n, k) => row(`Rent with ${k + 1} water${k ? 's' : ''}`, n, owned === k + 1)).join('')
    : row('Rent', placeRent(r, i, 0), !level && !full) + row('With the full set', placeRent(r, i, 0, true), !level && full)
      + names.map((n, k) => row(`With ${n}`, placeRent(r, i, k + 1), level === k + 1)).join('');
  return `<div class="deed" role="dialog" aria-modal="true" aria-label="${esc(b.name)} card">
    <div class="band" style="background:${color};color:${inkOn(color)}"><small>TITLE DEED</small><h3>${esc(b.name)}</h3><small>${esc(SETS[b.set])}</small></div>
    <table>${rents}</table>
    <div>Price $${b.price}</div>${b.type === 'place' ? `<div>Each building costs $${b.cost}</div><div>Sells back for $${sellBack(r, i)}</div>` : ''}
    <div>Mortgage value $${mortgageValue(r, i)}</div><div>Buy back $${buyBack(r, i)}</div>
    <div class="foot">${b.type === 'place' ? `You need the whole set to build, and must build evenly. Order: ${esc(names.join(', '))}.` : 'You can’t build here. Rent goes up with each water the owner has.'}</div>
    <div class="who">${owner ? `Owned by <b>${esc(owner.name)}</b>${level ? ` · ${esc(names[level - 1])}` : ''}<br>${v.mortgaged[i] ? '<b>Mortgaged: no rent</b>' : `Rent now: <b>$${rentNow(v, i)}</b>`}` : '<b>Not owned yet</b>'}
      <div class="foot"><b>In this set:</b><br>${set.map(j => `${esc(BOARD[j].name)}: ${esc(nameOf(j) || 'not owned')}`).join('<br>')}</div></div>`;
}

/** Everything each player owns, by set, then what nobody owns. dot(player) draws their piece. */
export function owns(v, dot) {
  const places = BOARD.map((b, i) => i).filter(i => BOARD[i].price);
  const group = (mine, note) => SETS.map((name, set) => {
    const here = mine.filter(i => BOARD[i].set === set), size = spots(set).length;
    if (!here.length) return '';
    return `<h4>${esc(name)}: ${here.length} of ${size}${note && here.length === size ? ' ★ full set' : ''}</h4>${here.map(i => {
      const about = !note ? `$${BOARD[i].price}` : v.mortgaged[i] ? 'Mortgaged' : `${v.levels[i] ? `${levelNames(i)[v.levels[i] - 1]} · ` : ''}rent $${rentNow(v, i)}`;
      return `<button data-p="${i}"><i style="background:${COLORS[set]}"></i><span>${esc(BOARD[i].name)}</span><small>${esc(about)}</small></button>`;
    }).join('')}`;
  }).join('');
  const free = places.filter(i => !v.owners[i]);
  return `<div class="owns">${v.players.filter(p => !p.out).map(p => {
    const mine = places.filter(i => v.owners[i] === p.id);
    const cards = p.free.length ? ` · ${p.free.length} jail card${p.free.length === 1 ? '' : 's'}` : '';
    return `<h3>${dot(p)}<span>${esc(p.name)}${p.id === v.you ? ' (you)' : ''}: ${mine.length} place${mine.length === 1 ? '' : 's'}${cards}</span></h3>${group(mine, true) || '<div>Nothing yet.</div>'}`;
  }).join('')}<h3>Not owned yet: ${free.length}</h3>${group(free, false) || '<div>Everything is owned.</div>'}</div>`;
}
