// Text for the log and status lines.
import { ICON } from './board.js';

const RES = ['wood', 'brick', 'sheep', 'wheat', 'ore'];
const PIECE = { road: 'a road', settlement: 'a settlement', city: 'a city', wall: 'a city wall', boat: 'a boat' };

export function cardsText(cards) {
  if (!cards) return '';
  const parts = [];
  for (const r of RES) {
    const n = cards[r] || 0;
    if (n === 1) parts.push(ICON[r]);
    else if (n > 1) parts.push(`${n}${ICON[r]}`);
  }
  return parts.join(' ') || 'nothing';
}

export const DIE = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

/** One line of log text for an event, or null to skip it. */
export function describe(e, nameOf, youId) {
  const n = (id) => (id === youId ? 'You' : nameOf(id));
  switch (e.type) {
    case 'orderRolled': return `${n(e.playerId)} rolled ${e.dice[0] + e.dice[1]} for turn order`;
    case 'orderTie': return `Tie at ${e.total}: ${e.players.map(n).join(' and ')} roll again`;
    case 'turnOrder': return `Turn order: ${e.order.map(n).join(', ')}`;
    case 'setupStarted': return 'Setup: everyone places 2 settlements and 2 roads';
    case 'built': return `${n(e.playerId)} built ${PIECE[e.piece] || e.piece}`;
    case 'startingResources': return `${n(e.playerId)} took starting cards: ${cardsText(e.cards)}`;
    case 'turnStarted': return e.playerId === youId ? 'Your turn' : `${nameOf(e.playerId)}'s turn`;
    case 'rolled': return `${n(e.playerId)} rolled ${e.dice[0]} + ${e.dice[1]} = ${e.sum}`;
    case 'produced': {
      const parts = Object.entries(e.gains).map(([pid, c]) => `${n(pid)} +${cardsText(c)}`);
      return parts.length ? parts.join(' · ') : 'No one got cards';
    }
    case 'mustDiscard': return `Too many cards: ${Object.entries(e.counts).map(([pid, c]) => `${n(pid)} discards ${c}`).join(', ')}`;
    case 'discarded': return `${n(e.playerId)} discarded ${e.count}${e.private ? ` (${cardsText(e.private.cards)})` : ''}`;
    case 'robberMoved': return `${n(e.playerId)} moved the robber`;
    case 'stole': {
      const card = e.private ? ` ${ICON[e.private.card]}` : ' a card';
      return `${n(e.thief)} stole${card} from ${e.victim === youId ? 'you' : nameOf(e.victim)}`;
    }
    case 'longestRoad': return e.to ? `${n(e.to)} took Longest Road (${e.length})` : 'No one holds Longest Road now';
    case 'bankTraded': return `${n(e.playerId)} traded ${e.giveCount}${ICON[e.give]} for ${e.getCount}${ICON[e.get]} (${e.ratio}:1)`;
    case 'tradeProposed': {
      const o = e.offer;
      const to = o.to ? ` to ${o.to === youId ? 'you' : nameOf(o.to)}` : '';
      return `${n(o.from)} ${o.counterOf ? 'countered' : 'offered'}${to}: ${cardsText(o.give)} for ${cardsText(o.get)}`;
    }
    case 'traded': return `${n(e.from)} traded ${cardsText(e.give)} with ${e.with === youId ? 'you' : nameOf(e.with)} for ${cardsText(e.get)}`;
    case 'tradeDeclined': return `${n(e.playerId)} declined an offer`;
    case 'tradeCancelled': return 'An offer was cancelled';
    case 'turnEnded': return null;
    case 'boatMoved': return `${n(e.playerId)} moved a boat`;
    case 'potRolled': return `${n(e.playerId)} rolled ${e.sum} for the pot: ${e.kept ? 'kept' : 'into the pot'}${e.private ? ` ${ICON[e.private.card]}` : ''} (pot ${e.pot})`;
    case 'potPaid': return `🎉 ${n(e.playerId)} rolled snake eyes and took the pot${e.private ? `: ${cardsText(e.private.cards)}` : ` (${e.count})`}`;
    case 'gameOver': return `🏆 ${n(e.winner)} ${e.winner === youId ? 'win' : 'wins'} with ${e.vp} VP!`;
    case 'adminResolved': return `Host answered for ${n(e.playerId)}`;
    case 'turnSkipped': return e.playerId ? `Host skipped ${e.playerId === youId ? 'your' : `${nameOf(e.playerId)}'s`} turn` : 'Host skipped the order roll';
    case 'kicked': return `${n(e.playerId)} left the game`;
    default: return null;
  }
}
