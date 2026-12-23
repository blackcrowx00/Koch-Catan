// Computer players on the server: let one act at a time through the session, with the
// same intents and checks as a phone. Their decisions live with each game's rules (server/games.js).
import { decide, viewIsFair, BOT_NAMES } from '../shared/bots.js';

export { decide, viewIsFair, BOT_NAMES };

/**
 * Let one computer player act, if any has something to do.
 * Returns { acted, events, waiting } where waiting means a bot is waiting on people.
 */
export function botStep(session, memos, { offerWaitMs = 8000, now = Date.now() } = {}) {
  const st = session.state;
  if (!st.game || st.game.phase === 'ended') return { acted: false };
  let waiting = false;
  for (const seat of st.seats.filter((s) => s.bot)) {
    const memo = (memos[seat.id] ||= { errors: 0, offerWaitMs });
    memo.offerWaitMs = offerWaitMs;
    const view = session.rules.gameView(st.game, seat.id);
    const intent = session.rules.decide(view, seat.id, memo, now);
    if (!intent) {
      if (memo.offerSince !== null && memo.offerSince !== undefined) waiting = true;
      continue;
    }
    const res = session.intent(seat.id, { ...intent, clientActionId: `bot-${seat.id}-${st.game.version}-${intent.type}`, expectedVersion: session.version() });
    if (!res.error) return { acted: true, events: res.events || [] };
    // A move the rules refused: fall back so the game never stalls on a computer player.
    memo.errors += 1;
    memo.lastError = `${intent.type}: ${res.error.code}`;
    const fixed = session.resolvePrompt(seat.id);
    if (!fixed.error) return { acted: true, events: fixed.events || [] };
    if (view.prompt?.kind === 'main') {
      const end = session.intent(seat.id, { type: 'endTurn', clientActionId: `bot-${seat.id}-${st.game.version}-end`, expectedVersion: session.version() });
      if (!end.error) return { acted: true, events: end.events || [] };
    }
  }
  return { acted: false, waiting };
}


