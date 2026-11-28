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

test('rng: state is plain JSON and resumes after a round trip', () => {
  const a = createRng(99);
  randInt(a, 10); randInt(a, 10);
  const b = JSON.parse(JSON.stringify(a));
  assert.equal(randInt(a, 1e6), randInt(b, 1e6));
});
