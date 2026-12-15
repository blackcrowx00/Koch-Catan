import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng, randInt, rollDie } from '../../shared/rng.js';

test('rng: same seed gives the same sequence', () => {
  const a = createRng(42), b = createRng(42);
  const xs = Array.from({ length: 50 }, () => randInt(a, 1000));
  const ys = Array.from({ length: 50 }, () => randInt(b, 1000));
  assert.deepEqual(xs, ys);
  assert.equal(a.counter, 50);
});

test('rng: different seeds differ', () => {
  const a = createRng(1), b = createRng(2);
  const xs = Array.from({ length: 20 }, () => randInt(a, 1000));
  const ys = Array.from({ length: 20 }, () => randInt(b, 1000));
  assert.notDeepEqual(xs, ys);
});

test('rng: dice are 1-6 and roughly uniform', () => {
  const rng = createRng(7);
  const c = [0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < 60000; i++) c[rollDie(rng)]++;
  assert.equal(c[0], 0);
  for (let f = 1; f <= 6; f++) assert.ok(Math.abs(c[f] - 10000) < 400, `face ${f}: ${c[f]}`);
});

test('rng: two-dice totals match fair odds (7 one time in 6), and the two dice are independent', () => {
  // As in a game: many seeds, two consecutive draws per roll. Checked after "too many 7s" at the table.
  const EXPECT = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 6, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 };
  const sums = {};
  const joint = Array(36).fill(0);
  let n = 0;
  for (let s = 0; s < 600; s++) {
    const rng = createRng((s * 2654435761) >>> 0);
    for (let i = 0; i < 1000; i++) {
      const a = rollDie(rng), b = rollDie(rng);
      sums[a + b] = (sums[a + b] || 0) + 1;
      joint[(a - 1) * 6 + (b - 1)] += 1;
      n += 1;
    }
  }
  assert.ok(Math.abs(sums[7] / n - 1 / 6) < 0.003, `7s: ${(100 * sums[7] / n).toFixed(2)}%`);
  const chiSums = Object.keys(EXPECT).reduce((x, k) => { const e = (n * EXPECT[k]) / 36; return x + (sums[k] - e) ** 2 / e; }, 0);
  const chiJoint = joint.reduce((x, c) => x + (c - n / 36) ** 2 / (n / 36), 0);
  assert.ok(chiSums < 29.6, `totals chi-square ${chiSums.toFixed(1)} (fair dice stay under 29.6 at 99.9%)`);
  assert.ok(chiJoint < 66.6, `die pairs chi-square ${chiJoint.toFixed(1)} (fair dice stay under 66.6 at 99.9%)`);
});

test('rng: state is plain JSON and resumes after a round trip', () => {
  const a = createRng(99);
  randInt(a, 10); randInt(a, 10);
  const b = JSON.parse(JSON.stringify(a));
  assert.equal(randInt(a, 1e6), randInt(b, 1e6));
});
