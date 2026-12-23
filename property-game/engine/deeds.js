// The money side of a place: one set of sums for the rules and for the property cards on screen.
import { BOARD } from '../config.js';

const percent = (n, p, round) => round(n * p / 100);
export const spots = set => BOARD.map((b, i) => i).filter(i => BOARD[i].set === set);
export const mortgageValue = (rules, i) => percent(BOARD[i].price, rules.mortgagePercent, Math.floor);
export const buyBack = (rules, i) => percent(BOARD[i].price, rules.buyBackPercent, Math.ceil);
export const sellBack = (rules, i) => percent(BOARD[i].cost, rules.sellBackPercent, Math.floor);
/** Rent with this many buildings on it; fullSet matters only when there are none. */
export const placeRent = (rules, i, level, fullSet = false) => BOARD[i].rent * (level ? rules.levelRent[level] : fullSet ? rules.fullSet : 1);
/** What landing here costs now. s is the game state or a player's view. */
export function rentNow(s, i) {
  const owner = s.owners[i];
  if (!owner || s.mortgaged[i]) return 0;
  const set = spots(BOARD[i].set), owned = set.filter(j => s.owners[j] === owner).length;
  return BOARD[i].type === 'water' ? s.rules.waterRent[owned - 1] : placeRent(s.rules, i, s.levels[i] || 0, owned === set.length);
}
