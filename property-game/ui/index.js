import { BOARD, COLORS, PACE, TITLE, SUBTITLE } from '../config.js';
import { art, defs, cardArt, STYLES } from './art.js';
import { pieceArt } from './pieces.js';
import { describe, flashes, money } from './describe.js';
import { stepTime } from '../engine/pace.js';
import { acceptKey, sendKey, tapGuard } from './keys.js';
import { buildingArt } from './buildings.js';
import { sides, offerCard, doneCard, tradeForm, TRADE_CSS } from './trade.js';
import { deed, owns, payCard, ownerStyle, esc, levelNames, DEED_CSS } from './deed.js';
const photo = new URL('./leadville.jpg', import.meta.url).href;
const CSS = `.lv{color-scheme:light;font:16px Georgia,serif;background:#f3e9d2;color:#3b2f22;padding:6px;max-width:600px;margin:auto}
.lv .w{overflow:hidden;background:#dce8e2}
.lv .w.z{height:60vh;overflow:auto;-webkit-overflow-scrolling:touch}
.lv .b{position:relative;display:grid;grid-template:150px repeat(9,140px) 150px/150px repeat(9,100px) 150px;width:max-content;transform-origin:0 0;background:#c9d3bc;border:10px solid #6b4a32}
.lv .s{display:flex;flex-direction:column;align-items:center;justify-content:space-between;background:#fbf5e6;border:1px solid #3b2f22;font-size:12px;line-height:1.1;text-align:center;overflow:hidden;position:relative}
.lv .s svg{width:88px;height:70px;flex:none;border-radius:6px}
.lv .s i.c{display:block;flex:none;align-self:stretch;height:18px}
.lv .k svg{width:100px;height:80px}.lv .k{justify-content:center;font-size:18px}
.lv .d{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:2px}
.lv .pi svg{width:36px;height:36px;vertical-align:middle;margin-right:4px}.lv .t svg{width:100%;height:100%}.lv .t{display:inline-block;width:40px;height:40px;background:#fff8e7;border-radius:50%;border:4px solid;box-shadow:0 0 0 2px #000}
.lv .s.fee{background:#8c3b2e;color:#fff3dc;border:5px solid #f0c75e}
.lv .s.water{background:#1f5f78;color:#fff3dc;border:5px solid #a9dbe0}
.lv .s.k{background:#e9b949;border:8px double #3b2f22}
.lv .s.draw{background:#fbe3a2;border:4px solid #3b2f22}
.lv .s.draw>b,.lv .s.draw>span{position:relative;z-index:1;align-self:stretch;background:#fbf5e6;padding:2px}
.lv .s svg.full{position:absolute;inset:0;width:100%;height:100%;margin:0}
.lv .s.draw i.c{display:none}
.lv .h{grid-area:2/2/11/11;position:relative;background:url("${photo}") center/cover}
.lv .roll{display:flex;justify-content:center;gap:24px}.lv .h .roll{position:absolute;left:18%;right:0;top:78%}.lv .die{width:170px;height:170px;filter:drop-shadow(0 8px 6px #0007)}.lv .mini .die{width:44px;height:44px}.lv .mini{gap:8px}
.lv .go .die{animation:lv-tumble .9s ease-out}@keyframes lv-tumble{0%{transform:translateY(-90px) rotate(-540deg) scale(.6)}60%{transform:translateY(14px) rotate(20deg)}100%{transform:none}}
.lv .bob{animation:lv-bob 1.2s ease-in-out infinite}.lv .hop{animation:lv-hop .5s ease-out .9s 3}@keyframes lv-bob{50%{transform:translateY(-10px) rotate(8deg)}}@keyframes lv-hop{50%{transform:translateY(-34px) scale(1.25)}}
.lv .g{position:absolute;left:30px;right:30px;top:50%;transform:translateY(-50%) rotate(35deg);background:#f3e2bdee;color:#6b3f2a;border:10px double #6b3f2a;border-radius:30px;padding:24px 6px;font-size:66px;line-height:1.25;font-weight:bold;text-align:center}.lv .g small{display:block;font-size:36px;color:#2f5d43}
.lv .q{position:absolute;width:230px;height:140px;border:5px dashed #2f5d43;border-radius:18px;transform:rotate(-6deg);background:#f3e2bddd;display:flex;align-items:center;justify-content:center;font-size:32px;font-weight:bold;text-align:center}
.lv button{min-height:48px;min-width:96px;margin:4px;font:bold 16px Georgia,serif;background:#2f5d43;color:#fff8e7;border:2px solid #3b2f22;border-radius:8px}
.lv .o{position:absolute;right:5px;top:0;z-index:1;min-width:20px;padding:1px 3px;background:#fff8e7;color:#3b2f22;border:1px solid #3b2f22;border-radius:4px;font:bold 14px/14px Georgia,serif}
.lv .land{z-index:3;animation:lv-land .5s ease-in-out infinite alternate}.lv .land .d{background:#e0202055}
@keyframes lv-land{from{outline:0 solid #e02020}to{outline:14px solid #e02020}}
.lv h3{font-style:normal;font-size:22px;color:inherit;text-transform:none;letter-spacing:0;margin:8px 0}
.lv input{background:#fff;color:#3b2f22;border:2px solid #3b2f22;border-radius:8px}
@media (prefers-reduced-motion:reduce){.lv *{animation:none!important}.lv .land{outline:10px solid #e02020}}
.lv.wide{max-width:none;display:grid;grid-template-columns:auto minmax(320px,600px);gap:16px;justify-content:center;align-items:start;font-size:18px}
.lv.wide .w{position:sticky}.lv.wide .s{font-size:14px}.lv.wide .s svg:not(.full){width:76px;height:46px}.lv.wide .k{font-size:18px}.lv.wide .k svg:not(.full){width:96px;height:60px}.lv.wide .t svg{width:100%!important;height:100%!important}.lv.wide .g{left:14%;right:14%;top:42%;transform:translateY(-50%) rotate(28deg)}
.lv .side{min-width:0}
.lv .debt{background:#fff3dc;border:2px solid #b5443a;border-radius:8px;margin:4px;padding:8px}
.lv .log{margin:8px 4px;padding:8px;background:#fbf5e6;border:1px solid #3b2f22;border-radius:8px}
.lv .m{text-align:center}.lv label{display:flex;align-items:center;gap:8px;min-height:44px}.lv input[type=checkbox]{flex:none;width:28px;height:28px;min-height:0;margin:0}.lv input[type=number]{font-size:16px;min-height:44px;width:90px}.lv fieldset{text-align:left}`;
// Wide screens (a computer, or an iPad on its side) show the board on the left and everything else on the right.
const WIDE = '(orientation:landscape) and (min-width:900px) and (min-height:500px)';
// There the board is wider than it is tall. Spaces are this high, and as wide as the room allows.
const SPACE = { corner: [150, 130], high: 110, wide: [100, 170] };
const PIPS = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
const die = n => `<svg class="die" viewBox="0 0 60 60"><rect x="3" y="3" width="54" height="54" rx="12" fill="#fff8e7" stroke="#6b4a32" stroke-width="4"/>${PIPS[n - 1].map(i => `<circle cx="${15 + 15 * (i % 3)}" cy="${15 + 15 * Math.floor(i / 3)}" r="5" fill="#8a3f38"/>`).join('')}</svg>`;
const cell = i => i <= 10 ? [11, 11 - i] : i <= 20 ? [21 - i, 1] : i <= 30 ? [1, i - 19] : [i - 29, 11];

// The words under a space: mortgaged and building levels come before the price.
export function spaceLabel(sp, i, v) {
  if (v.mortgaged[i]) return 'Mortgaged';
  if (v.levels[i]) return levelNames(i)[v.levels[i] - 1];
  if (sp.price) return `$${sp.price}`;
  if (sp.deck) return `Draw a card${sp.name !== sp.deck ? `<br>${esc(sp.name)}` : ''}`;
  return `Pay $${sp.amount}`;
}
// What is typed in the trade form, so that a redraw can put it back.
const FIELDS = '[data-give], [data-get], #givec, #givej, #getc, #getj';
const keyOf = x => x.id || `${'give' in x.dataset ? 'give' : 'get'}:${x.value}`;
export const readForm = root => Object.fromEntries([...root.querySelectorAll(FIELDS)].map(x => [keyOf(x), x.type === 'checkbox' ? x.checked : x.value]));
export function fillForm(root, saved = {}) {
  for (const x of root.querySelectorAll(FIELDS)) {
    const k = keyOf(x);
    if (!(k in saved)) continue;
    if (x.type === 'checkbox') x.checked = saved[k]; else x.value = saved[k];
  }
}

export function mount(container, { send }) {
  const root = document.createElement('div');
  root.className = 'lv';
  container.append(root);
  // Short messages over the game ("You received $200"). Outside root, so a redraw doesn't wipe them.
  const flash = document.createElement('div');
  flash.setAttribute('role', 'status');
  flash.style.cssText = 'position:fixed;left:12px;right:12px;top:22%;z-index:45;pointer-events:none;display:flex;flex-direction:column;align-items:center;gap:8px';
  container.append(flash);
  const FLASH = { in: '#1f6b3f', out: '#9c2b20', land: '#3b2f22' };
  function say(lines) {
    for (const { kind, text } of lines) {
      const line = document.createElement('div');
      line.textContent = text;
      line.style.cssText = `background:${FLASH[kind]};color:#fff;border:3px solid #fff8e7;border-radius:12px;padding:10px 16px;font:bold 20px Georgia,serif;text-align:center;box-shadow:0 4px 12px #0008`;
      flash.append(line);
      setTimeout(() => line.remove(), 3500);
    }
  }
  let view, fresh = false, zoom = false, style = 0, panel = null, acts = [], drafts = {}, formKey = null, centered = null, showOwns = false, card = null;
  let later = null; // the offer this player put aside to look at the board
  const guard = tapGuard();
  const done = []; // finished trades to show, oldest first
  let pressed = false, waiting = false, timer = null; // a finger is down on the screen; an update is waiting for it to lift
  // Pieces walk one space at a time. Until a piece arrives, shown says where to draw it.
  const walks = [], shown = {};
  let walking = null, landed = null, walkTimer = null, landTimer = null;
  const spot = p => shown[p.id] ?? p.pos;
  const calm = () => document.hidden || matchMedia('(prefers-reduced-motion:reduce)').matches;
  const redraw = () => { if (pressed) waiting = true; else draw(); };
  const center = i => {
    const w = root.querySelector('.w'), t = root.querySelectorAll('.b > .s')[i];
    w.scrollLeft = t.offsetLeft - (w.clientWidth - t.offsetWidth) / 2; w.scrollTop = t.offsetTop - (w.clientHeight - t.offsetHeight) / 2;
  };
  function arrive({ id, pos, lines }) {
    walking = null;
    if (!walks.some(w => w.id === id)) delete shown[id];
    landed = pos;
    clearTimeout(landTimer);
    landTimer = setTimeout(() => { landed = null; redraw(); }, 3000);
    say(lines);
    if (walks.length) walk(); else redraw();
  }
  function walk() {
    if (walking || !walks.length) return;
    walking = walks.shift();
    const { id, from, steps, wait } = walking;
    let k = 0;
    const step = () => {
      if (k === steps || calm()) return arrive(walking);
      k += 1;
      shown[id] = (from + k) % BOARD.length;
      // Only the piece moves; the rest of the screen stays as it is.
      const piece = [...root.querySelectorAll('[data-piece]')].find(x => x.dataset.piece === id);
      if (piece) root.querySelectorAll('.b > .s')[shown[id]].querySelector('.d').append(piece);
      if (zoom) center(shown[id]);
      walkTimer = setTimeout(step, stepTime(steps));
    };
    walkTimer = setTimeout(step, wait);
  }
  let summary = () => {}; // refreshes the "You give / You get" boxes while the form is filled in
  const draw = () => {
    waiting = false;
    // Save the half-filled offer before the screen is rebuilt.
    if (formKey) drafts[formKey] = readForm(root);
    const typing = root.contains(document.activeElement) ? document.activeElement.id : '';
    formKey = null;
    acts = [];
    // Our offer went out: close the form. Until then it stays, so a refused offer can be fixed.
    if (view.trade?.from === view.you) { delete drafts[`${view.you}>${view.trade.to}`]; if (panel === view.trade.to) panel = null; }
    // key says what the button does (a function when that depends on the form). It lets a tap find the same button again after a redraw.
    const btn = (label, fn, icon = '', key = label) => `<button data-i="${acts.push({ fn, key }) - 1}">${icon ? `<span class="pi">${icon}</span>` : ''}${esc(label)}</button>`;
    const v = view, who = id => v.players.find(p => p.id === id), mine = who(v.you);
    const place = i => `${BOARD[i].name}${v.mortgaged[i] ? ' (mortgaged)' : ''}`;
    const dot = p => `<i class="t" style="border-color:${esc(p.color)}">${pieceArt[p.piece] || ''}</i>`;
    const squares = BOARD.map((sp, i) => {
      const [r, c] = cell(i), corner = i % 10 === 0, o = v.owners[i] && who(v.owners[i]);
      return `<div class="s ${landed === i ? 'land ' : ''}${corner ? 'k' : sp.type === 'card' ? 'draw' : sp.type}"${sp.price ? ` data-p="${i}"` : ''} style="grid-area:${r}/${c};${o ? `box-shadow:inset 0 0 0 5px ${esc(o.color)},inset 0 0 0 7px #3b2f22;padding-bottom:9px` : ''}">
        ${corner ? '' : `<i class="c" style="background:${COLORS[sp.set] || '#e6d7b2'}"></i>`}${o ? `<i class="o" style="${ownerStyle(o.color)}">${esc([...o.name][0].toUpperCase())}</i>` : ''}<b>${esc(sp.deck || sp.name)}</b>${sp.deck ? cardArt(sp.deck) : v.levels[i] ? buildingArt(sp.name, v.levels[i]) : art(sp.name, STYLES[style])}${corner ? '' : `<span>${spaceLabel(sp, i, v)}</span>`}
        <div class="d">${v.players.filter(p => !p.out && spot(p) === i).map(p => `<span data-piece="${esc(p.id)}" class="${p.id === v.actor ? (fresh ? 'hop' : 'bob') : ''}">${dot(p)}</span>`).join('')}</div></div>`;
    }).join('');
    const a = who(v.actor), at = v.auction ? v.auction.pos : a ? spot(a) : 0;
    // While this player's own piece is still walking, their next choice waits.
    const moving = v.you in shown, busy = a && a.id in shown;
    const mid = v.phase === 'ended' ? `<h3>${esc(who(v.winner).name)} wins!</h3>${v.tie.map(rolls => `<div>${esc(describe({ type: 'tieRoll', rolls }, id => who(id).name))}</div>`).join('')}${v.totals ? `<div>Cash, places and buildings:</div>${v.players.filter(p => p.id in v.totals).sort((x, y) => v.totals[y.id] - v.totals[x.id]).map(p => `<div><b>${esc(p.name)}</b> $${v.totals[p.id]}</div>`).join('')}` : ''}` :
      v.phase === 'first' ? `<h3>Who goes first?</h3><div>${v.first.tries > 1 ? 'It was a tie, so these players roll again.' : 'Everyone rolls. The highest roll goes first.'}</div>${v.first.in.map(id => { const r = v.first.rolls.find(x => x.playerId === id); return `<div>${dot(who(id))} <b>${esc(who(id).name)}</b>: ${r ? `rolled <b>${r.n}</b>` : id === v.actor ? 'rolling now…' : 'waiting'}</div>`; }).join('')}<div class="roll mini${fresh ? ' go' : ''}">${(v.dice || []).map(die).join('')}</div>` :
      `<div><b>${esc(a.name)}’s ${v.phase === 'pick' ? 'pick: choose a piece' : 'turn'}</b> · Round ${v.round}${v.rules.rounds ? ` of ${v.rules.rounds}` : ''}</div><div>${busy ? `${a.id === v.you ? 'Your' : `${esc(a.name)}’s`} piece is moving…` : `<b>${esc(BOARD[at].name)}</b> ${BOARD[at].price ? `$${BOARD[at].price}` : ''} ${v.owners[at] ? `· owned by ${esc(who(v.owners[at]).name)}` : ''}`}</div>
      ${v.card && !busy ? `<div style="background:#fbf5e6;border:2px dashed #2f5d43;margin:4px;padding:6px"><b>${v.card.deck}</b> (${esc(who(v.card.playerId).name)} drew)<br>${esc(v.card.text)}</div>` : ''}${v.paid ? `<div>${esc(who(v.paid.from).name)} ${v.debts.length ? 'owes' : 'paid'} ${esc(who(v.paid.to).name)} $${v.paid.amount} rent</div>` : ''}<div class="roll mini${fresh ? ' go' : ''}">${(v.dice || []).map(die).join('')}</div><div>Dump pile: $${v.pot}</div>${v.auction ? `<div>High bid: $${v.auction.bid} ${v.auction.leader ? esc(who(v.auction.leader).name) : ''}</div>` : ''}${mine && mine.id === v.actor && mine.cash < 0 ? `<div class="debt" role="alert"><b>You still owe $${-mine.cash}${v.debts[0]?.to ? ` (to ${esc(who(v.debts[0].to).name)})` : ''}.</b> ${v.prompt.choices.some(c => c.type === 'bankrupt') ? 'You can’t raise enough, even by selling and mortgaging everything.' : 'Sell buildings, mortgage places, or make a trade to pay it.'}</div>` : ''}${mine?.out ? '<div class="debt"><b>You’re out of the game.</b> You can stay and watch.</div>' : ''}`;
    const open = name => () => { panel = panel === name ? null : name; draw(); };
    const extras = () => {
      const q = v.prompt, t = v.trade;
      let html = !t ? '' : t.to === v.you ? v.phase === 'auction' ? '' : `<div data-offer>${btn(`See ${who(t.from).name}’s trade offer`, () => { later = null; draw(); })}</div>`
        : `<div data-offer class="debt"><b>${t.from === v.you ? `Waiting for ${esc(who(t.to).name)} to answer your offer` : `${esc(who(t.from).name)} offers ${esc(who(t.to).name)} a trade`}</b>${sides(v, t)}</div>`;
      if (!q) return html;
      if (q.manage.length) html += `<div>${btn(mine.cash < 0 ? 'Raise money' : 'Build / mortgage', open('manage'))}</div>`;
      if (panel === 'manage') html += q.manage.map(m => btn(m.label, () => send({ type: m.type, pos: m.pos }))).join('');
      if (q.trade) html += `<div>${v.players.filter(p => p.id !== v.you && !p.out).map(p => btn(`Trade with ${p.name}`, open(p.id))).join('')}</div>`;
      if (q.voteEnd) {
        const voted = v.votes.includes(v.you), last = v.votes.length + 1 >= q.people;
        const vote = () => { panel = null; send({ type: 'voteEnd' }); };
        html += `<div>${btn(q.voteEnd, voted ? vote : open('vote'))} ${v.votes.length ? `${v.votes.length} of ${q.people} voted to end` : ''}</div>`;
        if (panel === 'vote' && !voted) html += `<div class="debt">${last ? 'This ends the game now, for everyone.' : 'The game ends when everyone still playing has voted.'}<br>${btn(last ? 'Yes, end the game' : 'Yes, vote to end', vote)}${btn('Keep playing', open('vote'))}</div>`;
      }
      return html;
    };
    const oldVeil = root.querySelector('.veil'), veilTop = oldVeil?.scrollTop || 0, veilKind = oldVeil?.dataset.veil || '';
    const choice = c => btn(c.label, () => send({ type: c.type, ...(c.amount && { amount: c.amount }), ...(c.piece && { piece: c.piece }) }), pieceArt[c.piece], c.type === 'accept' ? acceptKey(v) : c.label);
    const rentDue = !moving && v.prompt?.choices.find(c => c.type === 'payRent');
    if (rentDue) card = null;
    // One pop-up at a time: rent, then a card you opened, an offer for you, a finished trade, and your own offer form.
    const read = k => ({ places: [...root.querySelectorAll(`[data-${k}]:checked`)].map(x => +x.value), cash: +root.querySelector(`#${k}c`).value, cards: +root.querySelector(`#${k}j`).value });
    const answer = type => choice(v.prompt.choices.find(c => c.type === type));
    const veil = (kind, html) => `<div class="veil" data-veil="${kind}">${html}</div>`;
    const popup = () => {
      if (rentDue) return payCard(v, choice(rentDue));
      if (card !== null) return `<div class="veil" data-veil="card">${deed(v, card)}<div class="stay">${v.trade?.to === v.you ? `<button data-close="offer">Trade offer waiting from ${esc(who(v.trade.from).name)}: see it</button>` : ''}<button data-close>Close</button></div></div></div>`;
      if (moving) return '';
      if (v.trade?.to === v.you && v.prompt && v.phase !== 'auction' && later !== acceptKey(v)) return veil('offer', offerCard(v, `${answer('accept')}${answer('reject').replace('<button', '<button class="no"')}<button data-close>Look at the board first</button>`));
      if (done.length) return veil('done', doneCard(v, done[0], '<button data-close>OK</button>'));
      if (panel === v.you || !v.prompt?.trade?.[panel]) return '';
      formKey = `${v.you}>${panel}`;
      return veil('form', tradeForm(v, panel, v.prompt.trade, `${btn('Send offer', () => { send({ type: 'propose', to: panel, give: read('give'), get: read('get') }); }, '', () => sendKey(v, panel, readForm(root)))}<button data-close class="no">Cancel</button>`));
    };
    const inOffer = c => v.trade?.to === v.you && (c.type === 'accept' || c.type === 'reject');
    flash.style.top = rentDue ? '8px' : '22%'; // clear of the rent pop-up
    const old = root.querySelector('.w'), scroll = old && [old.scrollLeft, old.scrollTop];
    root.innerHTML = `${defs}<style>${CSS}${DEED_CSS}${TRADE_CSS}</style><div class="w${zoom ? ' z' : ''}"><div class="b">${squares}<div class="h">
        <div class="g">${TITLE.toUpperCase()}<small>${SUBTITLE}</small></div>
        <div class="roll${fresh ? ' go' : ''}">${(v.dice || []).map(die).join('')}</div>
        <div class="q" style="left:60px;bottom:90px">Strike it Rich</div><div class="q" style="right:60px;top:90px">10th Mountain Cache</div></div></div></div>
      <div class="side"><div class="m">${mid}${moving ? '' : (v.prompt?.choices || []).filter(c => c.type !== 'payRent' && !inOffer(c)).map(choice).join('')}${!busy && (v.phase === 'buy' || v.phase === 'auction') ? `<div><button data-p="${at}">See the ${esc(BOARD[at].name)} card</button></div>` : ''}${moving ? '' : extras()}
        <div>${btn(showOwns ? 'Hide who owns what' : 'Who owns what', () => { showOwns = !showOwns; draw(); })}</div>${showOwns ? owns(v, dot) : ''}
        <div>${btn(`Art: ${STYLES[style]}`, () => { style = (style + 1) % STYLES.length; draw(); })}<button data-z>${zoom ? 'Whole board' : 'Zoom in'}</button></div></div>
      ${v.log.length ? `<div class="log"><b>What happened</b>${v.log.map(e => describe(e, id => who(id)?.name || '?')).filter(Boolean).slice(-8).reverse().map(t => `<div>${esc(t)}</div>`).join('')}</div>` : ''}
      ${v.players.map(p => `<div>${dot(p)} ${esc(p.name)}: ${money(p.cash)}${p.jail !== null ? ' (jail)' : ''}${p.out ? ' (out)' : ''}${p.connected === false ? ' (disconnected)' : ''}</div>`).join('')}</div>
      ${popup()}`;
    if (formKey) {
      fillForm(root, drafts[formKey]);
      if (typing) root.querySelector(`#${typing}`)?.focus({ preventScroll: true });
    }
    summary = () => {
      const box = root.querySelector('[data-sum]');
      if (box) box.innerHTML = sides(v, { from: v.you, to: panel, give: read('give'), get: read('get') });
    };
    summary();
    const shownVeil = root.querySelector('.veil'), kind = shownVeil?.dataset.veil || '';
    if (shownVeil && kind === veilKind) shownVeil.scrollTop = veilTop;
    guard.show(rentDue ? JSON.stringify(v.due) : kind === 'offer' ? acceptKey(v) : kind === 'done' ? JSON.stringify([done.length, done[0]]) : null, performance.now());
    // Don't take the cursor away from the chat.
    const elsewhere = document.activeElement !== document.body && !root.contains(document.activeElement);
    if (shownVeil && !elsewhere && !(kind === 'form' && typing)) shownVeil.querySelector('[data-close=""]')?.focus({ preventScroll: true });
    const w = root.querySelector('.w'), b = w.firstElementChild, wide = matchMedia(WIDE).matches;
    root.classList.toggle('wide', wide);
    b.style.gridTemplate = '';
    if (wide) {
      // The whole board fits below whatever is above the game, and stays put while the right side scrolls.
      const top = root.getBoundingClientRect().top + window.scrollY, tall = Math.max(300, window.innerHeight - top - 16);
      const room = root.clientWidth - 360, [cw, ch] = SPACE.corner; // the right side keeps at least 330px
      const high = 2 * ch + 9 * SPACE.high + 20, col = Math.max(SPACE.wide[0], Math.min(SPACE.wide[1], Math.floor(((room * high) / tall - 2 * cw - 20) / 9)));
      b.style.gridTemplate = `${ch}px repeat(9,${SPACE.high}px) ${ch}px/${cw}px repeat(9,${col}px) ${cw}px`;
      const k = Math.min(tall / b.offsetHeight, room / b.offsetWidth);
      w.style.top = `${top}px`;
      w.style.width = `${zoom ? room : b.offsetWidth * k}px`;
      if (zoom) w.style.height = `${tall}px`;
    }
    if (zoom) {
      // Center on the space only when it changes; otherwise stay where the player scrolled to.
      if (centered === at) [w.scrollLeft, w.scrollTop] = scroll; else center(at);
      centered = at;
    } else {
      centered = null;
      const k = w.clientWidth / b.offsetWidth;
      b.style.transform = `scale(${k})`;
      w.style.height = `${b.offsetHeight * k}px`;
    }
    fresh = false;
  };
  // A redraw replaces every button, and a tap is lost if its button goes away under the finger.
  // So an update that arrives while a finger is down waits until it lifts (or 2 seconds, in case we never hear of it).
  const lift = wait => { clearTimeout(timer); timer = setTimeout(() => { pressed = false; if (waiting) draw(); }, wait); };
  const down = () => { pressed = true; lift(2000); };
  const up = () => { if (pressed) lift(60); }; // the click comes just after the finger lifts
  root.addEventListener('pointerdown', down);
  // Turning an iPad or resizing the window: fit the board again. The trade form keeps what's typed.
  // When only the height changes, a phone's toolbar or keyboard is moving, so only a wide board that nobody is typing beside refits.
  let lastWidth = window.innerWidth;
  const resized = () => {
    const turned = window.innerWidth !== lastWidth;
    lastWidth = window.innerWidth;
    const typing = document.activeElement?.tagName === 'INPUT' && root.contains(document.activeElement);
    if (view && (turned || (!typing && (root.classList.contains('wide') || matchMedia(WIDE).matches)))) redraw();
  };
  window.addEventListener('resize', resized);
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, up);
  root.oninput = () => summary();
  function closeTop(kind) {
    if (kind === 'card') card = null;
    if (kind === 'offer') later = acceptKey(view);
    if (kind === 'done') done.shift();
    if (kind === 'form') panel = null;
    draw();
  }
  root.onclick = e => {
    // The card: its Close button or a tap beside it puts it away.
    pressed = false;
    if (e.target.closest('.veil') && guard.blocks(performance.now())) { if (waiting) draw(); return; }
    const close = e.target.closest('[data-close]');
    if (close || e.target.classList.contains('veil')) {
      closeTop(e.target.closest('.veil')?.dataset.veil);
      if (close?.dataset.close === 'offer') later = null, draw();
      return;
    }
    const place = e.target.closest('[data-p]');
    if (place) { card = +place.dataset.p; return draw(); }
    const el = e.target.closest('button');
    if (!el) return;
    if ('z' in el.dataset) { zoom = !zoom; return draw(); }
    // Something changed while the finger was down: only go on if the same button is still there.
    const keyOfAct = a => (typeof a.key === 'function' ? a.key() : a.key), key = keyOfAct(acts[el.dataset.i]);
    if (waiting) draw();
    acts.find(a => keyOfAct(a) === key)?.fn();
  };
  root.onkeydown = e => { if (e.key === 'Escape') { const kind = root.querySelector('.veil')?.dataset.veil; if (kind) closeTop(kind); } };
  return { update(v, events = []) {
    view = v;
    // Our offer was answered, maybe before we ever drew it: close the form.
    for (const e of events) if ((e.type === 'traded' || e.type === 'tradeOff') && e.from === v.you) { delete drafts[`${v.you}>${e.to}`]; if (panel === e.to) { panel = null; formKey = null; } }
    done.push(...events.filter(e => e.type === 'traded' && e.give));
    if (!v.trade) later = null;
    fresh ||= events.some(e => e.type === 'rolled' || e.type === 'firstRoll');
    const nameOf = id => v.players.find(p => p.id === id)?.name || '?';
    const moves = calm() ? [] : events.filter(e => e.type === 'moved' && e.steps);
    if (moves.length) {
      // Each piece waits at its old space, then walks. What happened there shows when it arrives.
      const first = events.findIndex(e => e.type === 'moved');
      say(flashes(events.slice(0, first), v.you, nameOf));
      moves.forEach((e, k) => {
        const start = events.indexOf(e), end = moves[k + 1] ? events.indexOf(moves[k + 1]) : events.length;
        shown[e.playerId] ??= e.from;
        walks.push({ id: e.playerId, from: e.from, steps: e.steps, pos: e.pos, wait: k === 0 && events.some(x => x.type === 'rolled') ? PACE.dice : 0, lines: flashes(events.slice(start, end), v.you, nameOf) });
      });
    } else say(flashes(events, v.you, nameOf));
    redraw();
    walk();
  }, unmount() {
    for (const t of [timer, walkTimer, landTimer]) clearTimeout(t);
    for (const type of ['pointerup', 'pointercancel']) window.removeEventListener(type, up);
    window.removeEventListener('resize', resized);
    root.remove(); flash.remove();
  } };
}
