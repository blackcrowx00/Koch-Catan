// Chat. Private: tap a name, send a short message; only the sender and the recipient ever get
// it. Group (to: EVERYONE): the main lobby's chat, for everyone who has joined. Kept in memory for the session (not in saves, not game state).
export const CHAT_LIMITS = { maxLength: 200, perWindow: 8, windowMs: 10_000, keep: 100 };

/** `to` for a group message. */
export const EVERYONE = 'all';

const fail = (code, message) => ({ error: { code, message } });

export function createChat({ now = () => Date.now(), keep = CHAT_LIMITS.keep } = {}) {
  const messages = [];
  const seen = new Map(); // clientActionId per sender -> message (resends are delivered once)
  const recent = new Map(); // sender -> timestamps in the current window
  let nextId = 1;

  return {
    /** { message } | { duplicate: true, message } | { error } */
    send({ from, to, text, seats, clientActionId }) {
      if (typeof text !== 'string' || !text.trim()) return fail('EMPTY', 'Type a message first.');
      const body = text.trim();
      if (body.length > CHAT_LIMITS.maxLength) return fail('TOO_LONG', `Keep it under ${CHAT_LIMITS.maxLength} characters.`);
      const target = seats.find((s) => s.id === to);
      if (to !== EVERYONE && (!target || target.id === from || target.bot || target.kicked)) return fail('BAD_RECIPIENT', 'Pick another player to message.');
      const key = clientActionId ? `${from}:${clientActionId}` : null;
      if (key && seen.has(key)) return { duplicate: true, message: seen.get(key) };
      const t = now();
      const times = (recent.get(from) || []).filter((x) => t - x <= CHAT_LIMITS.windowMs);
      if (times.length >= CHAT_LIMITS.perWindow) return fail('TOO_FAST', 'Slow down a little.');
      times.push(t);
      recent.set(from, times);
      const message = { id: nextId++, from, to, text: body, at: t };
      // Group messages outlive their sender's seat, so they carry the name.
      if (to === EVERYONE) message.name = seats.find((s) => s.id === from)?.name;
      messages.push(message);
      if (messages.length > keep * 10) messages.splice(0, messages.length - keep * 10);
      if (key) seen.set(key, message);
      if (seen.size > 2000) seen.delete(seen.keys().next().value);
      return { message };
    },

    /** The latest private messages this player sent or received, and the latest group ones. */
    historyFor(playerId) {
      const group = messages.filter((m) => m.to === EVERYONE).slice(-keep);
      const mine = messages.filter((m) => m.to !== EVERYONE && (m.from === playerId || m.to === playerId)).slice(-keep);
      return [...group, ...mine].sort((a, b) => a.id - b.id);
    },

    clear() {
      messages.length = 0;
      seen.clear();
      recent.clear();
    },
  };
}
