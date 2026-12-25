// One line of plain words for something that happened, or null when it isn't worth a line.
import { BOARD, CARDS, LEVELS, RUNS } from '../config.js';

export const money = n => `${n < 0 ? '-' : ''}$${Math.abs(n)}`;

const building = e => (RUNS[BOARD[e.pos].name] ? `${RUNS[BOARD[e.pos].name][e.level - 1]} run` : LEVELS[e.level - 1]);
/** One side of a trade in words: "Quincy's, Koda Lake (mortgaged) and $50". */
export function sideText({ places, cash, cards }, mortgaged = []) {
  const parts = [...places.map(i => `${BOARD[i].name}${mortgaged.includes(i) ? ' (mortgaged)' : ''}`), ...(cash ? [`$${cash}`] : []), ...(cards ? [`${cards} jail card${cards === 1 ? '' : 's'}`] : [])];
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0] || 'nothing';
}
const CARD_AMOUNTS = new Set(Object.values(CARDS).flat().filter(c => ['get', 'pay', 'right'].includes(c[1])).map(c => c[2]));

const rolled = (e, nameOf) => (e.rolls.length ? `${e.rolls.map(r => `${nameOf(r.playerId)} rolled ${r.n}`).join(', ')}. ` : '');

export function describe(e, nameOf) {
  const who = e.playerId && nameOf(e.playerId), place = e.pos !== undefined && BOARD[e.pos]?.name;
  switch (e.type) {
    case 'rolled': return `${who} rolled ${e.dice[0]} + ${e.dice[1]}.`;
    case 'moved': return `${who} landed on ${place}.`;
    case 'start': return `${who} passed Start and received $${e.amount}.`;
    case 'bought': return `${who} bought ${place}${e.amount ? ` for $${e.amount}` : ''}.`;
    case 'passed': return `${who} left ${place} unsold.`;
    case 'won': return `${who} won the auction for ${place} at $${e.amount}.`;
    case 'unsold': return `Nobody bid. ${place} is still for sale.`;
    case 'rent': return e.now < e.amount ? `${nameOf(e.from)} owed ${nameOf(e.to)} $${e.amount} rent and paid $${e.now} so far.` : `${nameOf(e.from)} paid ${nameOf(e.to)} $${e.amount} rent.`;
    case 'debtPaid': return `${nameOf(e.from)} paid ${e.to ? nameOf(e.to) : 'the Dump'} $${e.amount} more.`;
    case 'jailFee': return `${who} was charged $${e.amount} to leave jail.`;
    // Most cards already say how much. These depend on what you own.
    case 'cardCash': return CARD_AMOUNTS.has(-e.amount) || CARD_AMOUNTS.has(e.amount) ? null : `${who} was charged $${Math.abs(e.amount)}.`;
    case 'fee': return `${who} was charged $${e.amount} at ${place}.`;
    case 'card': return `${who} drew: ${e.text}`;
    case 'pot': return `${who} collected $${e.amount} from the Dump!`;
    case 'jailed': return `${who} went to jail.`;
    case 'lostTurn': return `${who} lost a turn.`;
    case 'firstTie': return `${rolled(e, nameOf)}It's a tie! ${e.players.map(nameOf).join(' and ')} roll again.`;
    case 'first': return `${rolled(e, nameOf)}${who} goes first!`;
    case 'built': return `${who} built a ${building(e)} on ${place} for $${e.amount}. Rent is now $${e.rent}.`;
    case 'soldBuilding': return `${who} sold the ${building(e)} on ${place} for $${e.amount}. Rent is now $${e.rent}.`;
    case 'mortgaged': return `${who} mortgaged ${place} for $${e.amount}. No rent there for now.`;
    case 'boughtBack': return `${who} bought back ${place} for $${e.amount}.`;
    case 'traded': return `${nameOf(e.from)} and ${nameOf(e.to)} traded.${e.give ? ` ${nameOf(e.to)} got ${sideText(e.give, e.mortgaged)}. ${nameOf(e.from)} got ${sideText(e.get, e.mortgaged)}.` : ''}`;
    case 'tradeOff': return e.by === e.to ? `${nameOf(e.to)} said no to ${nameOf(e.from)}'s trade.` : `${nameOf(e.from)}'s trade offer to ${nameOf(e.to)} ended.`;
    case 'tieRoll': return `It's a tie! ${e.rolls.map(r => `${nameOf(r.playerId)} rolled ${r.n}`).join(', ')}.`;
    case 'bankrupt': return `${who} went bankrupt.${e.to ? ` ${nameOf(e.to)} gets their places.` : ' Their places are for sale again.'}`;
    case 'kicked': return `The host removed ${who}. Their places are for sale again.`;
    case 'skipped': return `The host skipped ${who}'s turn.`;
    default: return null;
  }
}
/** What to flash on one player's screen: where someone landed, and money in or out of this player's pocket. */
export function flashes(events, me, nameOf) {
  const lines = [], money = (amount, why) => amount && lines.push({ kind: amount < 0 ? 'out' : 'in', text: `${amount < 0 ? 'You paid' : 'You received'} $${Math.abs(amount)} ${why}` });
  // Paying off a debt can take many sales at once: one line then, instead of a screen full.
  const raised = events.filter(e => e.playerId === me && (e.type === 'soldBuilding' || e.type === 'mortgaged')), many = raised.length > 2;
  if (many) money(raised.reduce((n, e) => n + e.amount, 0), 'by selling and mortgaging');
  for (const e of events) {
    if (many && raised.includes(e)) continue;
    const mine = e.playerId === me, place = BOARD[e.pos]?.name;
    if (e.type === 'moved') lines.push({ kind: 'land', text: `${mine ? 'You' : nameOf(e.playerId)} landed on ${place}` });
    if (e.type === 'start' && mine) money(e.amount, 'for passing Start');
    if (e.type === 'pot' && mine) money(e.amount, 'from the Dump');
    if (e.type === 'cardCash') {
      if (mine) money(Math.sign(e.amount) * e.now, e.to ? `to ${nameOf(e.to)}` : e.amount < 0 ? 'for the card' : 'from the card');
      else if (e.to === me) money(e.now, `from ${nameOf(e.playerId)}`);
    }
    if (e.type === 'fee' && mine) money(-e.now, `at ${place}`);
    if (e.type === 'jailFee' && mine) money(-e.now, 'to leave jail');
    if ((e.type === 'bought' || e.type === 'won') && mine) money(-e.amount, `for ${place}`);
    if (e.type === 'built' && mine) money(-e.amount, `for the ${building(e)} on ${place}`);
    if (e.type === 'soldBuilding' && mine) money(e.amount, `for the ${building(e)} on ${place}`);
    if (e.type === 'mortgaged' && mine) money(e.amount, `for mortgaging ${place}`);
    if (e.type === 'boughtBack' && mine) money(-e.amount, `to buy back ${place}`);
    if (e.type === 'rent' && e.from === me && e.now) money(-e.now, `rent to ${nameOf(e.to)}`);
    if (e.type === 'rent' && e.to === me && e.now) money(e.now, `rent from ${nameOf(e.from)}`);
    // A trade with its details gets a card that shows the money too.
    if (e.type === 'traded' && !e.give && e.from === me) money(-e.cash, 'in the trade');
    if (e.type === 'traded' && !e.give && e.to === me) money(e.cash, 'in the trade');
    if (e.type === 'debtPaid' && e.from === me) money(-e.amount, `to ${e.to ? nameOf(e.to) : 'the Dump'}`);
    if (e.type === 'debtPaid' && e.to === me) money(e.amount, `from ${nameOf(e.from)}`);
  }
  return lines;
}
/** Worth a pop-up on every phone, not only a line in the list. A finished trade gets its own card instead. */
export const BIG = new Set(['won', 'unsold', 'pot', 'jailed', 'lostTurn', 'tradeOff', 'first', 'firstTie', 'built', 'soldBuilding', 'bankrupt', 'kicked', 'skipped']);
