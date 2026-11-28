// Resource-card helpers. A hand is a plain object { wood, brick, sheep, wheat, ore }.

export const RESOURCES = ['wood', 'brick', 'sheep', 'wheat', 'ore'];

export function emptyHand() {
  return { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
}

export function handSize(hand) {
  let n = 0;
  for (const r of RESOURCES) n += hand[r] || 0;
  return n;
}

export function hasCards(hand, cards) {
  return RESOURCES.every((r) => (hand[r] || 0) >= (cards[r] || 0));
}

export function addCards(hand, cards) {
  for (const r of RESOURCES) hand[r] = (hand[r] || 0) + (cards[r] || 0);
}

export function removeCards(hand, cards) {
  for (const r of RESOURCES) hand[r] = (hand[r] || 0) - (cards[r] || 0);
}

/**
 * Validate a client-sent card object: only known resources, non-negative integers.
 * Returns a full hand object, or null if invalid.
 */
export function parseCards(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
  const out = emptyHand();
  for (const [k, v] of Object.entries(obj)) {
    if (!RESOURCES.includes(k)) return null;
    if (!Number.isInteger(v) || v < 0 || v > 999) return null;
    out[k] = v;
  }
  return out;
}

/** Hand expanded to a list of card names, in RESOURCES order. */
export function cardList(hand) {
  const out = [];
  for (const r of RESOURCES) for (let i = 0; i < (hand[r] || 0); i++) out.push(r);
  return out;
}
