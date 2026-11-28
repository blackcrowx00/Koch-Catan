// Seeded PRNG. Its whole state is { seed, counter } in state.rng, so any game
// (and any simulator failure) replays exactly from its seed.
// Each draw hashes (seed, counter) and advances the counter.

function hash32(seed, counter) {
  let z = (seed + Math.imul(counter, 0x9e3779b9)) | 0;
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
  z ^= z >>> 16;
  return z >>> 0;
}

export function createRng(seed) {
  return { seed: seed >>> 0, counter: 0 };
}

/** Integer in [0, n). Advances rng in place (callers pass the engine's working copy). */
export function randInt(rng, n) {
  const x = hash32(rng.seed, rng.counter);
  rng.counter += 1;
  return Math.floor((x / 4294967296) * n);
}

export function rollDie(rng) {
  return 1 + randInt(rng, 6);
}

/** Pick one item uniformly. */
export function pick(rng, items) {
  return items[randInt(rng, items.length)];
}
