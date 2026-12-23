// What a player agrees to when they tap "Accept trade" or "Send offer". If the screen changes while the finger
// is down, the tap counts only when this is still the same.
const pawned = (v, places) => places.map(i => `${i}${v.mortgaged[i] ? ' mortgaged' : ''}`);

/** The open offer: who, what, and which of its places are mortgaged. */
export const acceptKey = v => JSON.stringify(['accept', v.trade, v.trade && pawned(v, [...v.trade.give.places, ...v.trade.get.places])]);
/** The filled-in form (readForm lists every place on it, ticked or not), who it goes to, and what is mortgaged. */
export const sendKey = (v, to, form) => JSON.stringify(['send', to, form, pawned(v, Object.keys(form).filter(k => k.includes(':')).map(k => k.split(':')[1]))]);
