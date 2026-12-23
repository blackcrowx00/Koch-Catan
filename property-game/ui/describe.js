// One line of plain words for something that happened, or null when it isn't worth a line.
import { BOARD } from '../config.js';

export const money = n => `${n < 0 ? '-' : ''}$${Math.abs(n)}`;

export function describe(e, nameOf) {
  const who = e.playerId && nameOf(e.playerId), place = e.pos !== undefined && BOARD[e.pos]?.name;
  switch (e.type) {
    case 'rolled': return `${who} rolled ${e.dice[0]} + ${e.dice[1]}.`;
    case 'moved': return `${who} landed on ${place}.`;
    case 'bought': return `${who} bought ${place}.`;
    case 'won': return `${who} won the auction for ${place} at $${e.amount}.`;
    case 'unsold': return `Nobody bid. ${place} is still for sale.`;
    case 'rent': return `${nameOf(e.from)} owed ${nameOf(e.to)} $${e.amount} rent.`;
    case 'fee': return `${who} was charged $${e.amount} at ${place}.`;
    case 'card': return `${who} drew: ${e.text}`;
    case 'pot': return `${who} collected $${e.amount} from the Dump!`;
    case 'jailed': return `${who} went to jail.`;
    case 'lostTurn': return `${who} lost a turn.`;
    case 'traded': return `${nameOf(e.from)} and ${nameOf(e.to)} traded.`;
    case 'tradeOff': return e.by === e.to ? `${nameOf(e.to)} said no to ${nameOf(e.from)}'s trade.` : `${nameOf(e.from)}'s trade offer to ${nameOf(e.to)} ended.`;
    case 'tieRoll': return `It's a tie! ${e.rolls.map(r => `${nameOf(r.playerId)} rolled ${r.n}`).join(', ')}.`;
    case 'bankrupt': return `${who} went bankrupt.${e.to ? ` ${nameOf(e.to)} gets their places.` : ' Their places are for sale again.'}`;
    case 'kicked': return `The host removed ${who}. Their places are for sale again.`;
    case 'skipped': return `The host skipped ${who}'s turn.`;
    default: return null;
  }
}
/** Worth a pop-up on every phone, not only a line in the list. */
export const BIG = new Set(['won', 'unsold', 'pot', 'jailed', 'lostTurn', 'traded', 'tradeOff', 'bankrupt', 'kicked', 'skipped']);
