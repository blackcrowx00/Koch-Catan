// Pass-and-play: one device, several players (docs/ROADMAP.md "Later": local single-phone
// mode). Pure: the page keeps this object, saves it on the device, and shows the view of
// whoever has to act, behind a "pass the phone" cover so nobody sees another hand.
import { createGame, applyAction, getPlayer } from './engine.js';
import { gameView } from './views.js';
import { decide } from './bots.js';
import { resolvePrompt } from './admin.js';

const UNDO_LIMIT = 30;

/**
 * seats: [{ id, name, color, bot }] in seat order (clockwise). At least one person.
 * Returns { game, bots: [ids], history: [] }.
 */
export function createLocalGame({ seats, seed, rules = {}, board = 'base' }) {
  if (!seats.some((s) => !s.bot)) throw new Error('Pass-and-play needs at least one person.');
  const game = createGame({ players: seats.map(({ id, name, color }) => ({ id, name, color })), seed, rules, board });
  return { game, bots: seats.filter((s) => s.bot).map((s) => s.id), history: [] };
}

/** Players (other than the active one) who still have to answer an open offer, in turn order. */
function offerResponders(game) {
  const t = game.turn;
  const order = game.turnOrder || game.players.map((p) => p.id);
  const after = (id) => (order.indexOf(id) - order.indexOf(t.activePlayerId) + order.length) % order.length;
  for (const o of t.offers) {
    if (o.from === t.activePlayerId) {
      const who = game.players
        .filter((p) => !p.kicked && p.id !== t.activePlayerId && (o.to === null || o.to === p.id) && !o.declinedBy.includes(p.id))
        .map((p) => p.id)
        .sort((a, b) => after(a) - after(b));
      if (who.length) return { id: who[0], reason: 'trade', offerId: o.id };
    } else if (o.to === t.activePlayerId) {
      return { id: t.activePlayerId, reason: 'counter', offerId: o.id };
    }
  }
  return null;
}

/** Who has to use the device next, and why: { id, reason } or null when the game is over. */
export function whoActs(game) {
  if (game.phase === 'ended') return null;
  if (game.phase === 'orderRoll') return { id: game.orderRoll.pending[0], reason: 'orderRoll' };
  if (game.phase === 'setup') return { id: game.setup.order[game.setup.index], reason: 'setup' };
  const t = game.turn;
  if (t.step === 'discard') return { id: Object.keys(t.pendingDiscards)[0], reason: 'discard' };
  if (t.step === 'main') {
    const responder = offerResponders(game);
    if (responder) return responder;
  }
  return { id: t.activePlayerId, reason: t.step === 'roll' ? 'turn' : t.step };
}

/** Apply a move for a player; keeps an undo history. Returns { local, events } or { error }. */
export function applyLocal(local, playerId, intent) {
  const res = applyAction(local.game, { ...intent, playerId });
  if (res.error) return { error: res.error };
  const history = [...local.history, local.game].slice(-UNDO_LIMIT);
  return { local: { ...local, game: res.state, history }, events: res.events };
}

/**
 * Undo back to the last move made by a person (computer players' moves in between are
 * undone too, so the undo always lands on a person's decision).
 */
export function undoLocal(local) {
  if (!local.history.length) return { error: { code: 'NO_UNDO', message: 'Nothing to undo.' } };
  const history = local.history.slice();
  let game = history.pop();
  while (history.length && local.bots.includes(whoActs(game)?.id)) game = history.pop();
  game = { ...game, version: local.game.version + 1 }; // versions only go up
  return { local: { ...local, game, history } };
}

/**
 * One move for a computer player whose turn it is on this device. `now` is a clock value
 * (the page passes Date.now()). Falls back so a computer player never stalls the game.
 * Returns { local, events } or { error }.
 */
export function botMove(local, id, memo, now) {
  const view = gameView(local.game, id);
  memo.offerWaitMs = 0; // everyone who can answer has answered by the time it's the bot's go
  const intent = decide(view, id, memo, now);
  if (intent) {
    const res = applyLocal(local, id, intent);
    if (!res.error) return res;
  }
  const fixed = resolvePrompt(local.game, id);
  if (!fixed.error) {
    return { local: { ...local, game: fixed.state, history: [...local.history, local.game].slice(-UNDO_LIMIT) }, events: fixed.events };
  }
  if (view.prompt.kind === 'main') {
    const res = applyLocal(local, id, { type: 'endTurn' });
    if (!res.error) return res;
  }
  return { error: { code: 'BOT_STUCK', message: `${nameOf(local, id)} has no move.` } };
}

export const isBot = (local, id) => local.bots.includes(id);
export const nameOf = (local, id) => getPlayer(local.game, id)?.name || '?';
