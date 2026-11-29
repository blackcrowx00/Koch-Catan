import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseConfig } from '../../shared/config.js';
import { makeConfig } from '../../shared/engine.js';

test('config defaults match docs/RULES.md', () => {
  assert.equal(baseConfig.vpTarget, 8);
  assert.equal(baseConfig.handLimit, 9);
  assert.deepEqual(baseConfig.pieces, { road: 30, settlement: 10, city: 8, boat: 30 });
  assert.deepEqual(baseConfig.costs, {
    road: { brick: 1, wood: 1 },
    settlement: { brick: 1, wood: 1, sheep: 1, wheat: 1 },
    city: { ore: 3, wheat: 2 },
    boat: { sheep: 1, wood: 1 },
  });
  assert.deepEqual(baseConfig.vp, { settlement: 1, city: 2, longestRoad: 2 });
  assert.equal(baseConfig.longestRoadMin, 5);
  assert.deepEqual(baseConfig.production, { settlement: 1, city: 2 });
  assert.deepEqual([baseConfig.bankRatio, baseConfig.genericPortRatio, baseConfig.specificPortRatio], [4, 3, 2]);
  assert.deepEqual([baseConfig.minPlayers, baseConfig.maxPlayers], [3, 4]);
});

test('turn-order tie re-roll is behind a flag, on by default (assumed)', () => {
  assert.equal(baseConfig.orderRollTiesReroll, true);
});

test('overrides merge deeply without touching the defaults', () => {
  const c = makeConfig({ vpTarget: 10, pieces: { road: 15 } });
  assert.equal(c.vpTarget, 10);
  assert.deepEqual(c.pieces, { road: 15, settlement: 10, city: 8, boat: 30 });
  assert.equal(baseConfig.pieces.road, 30);
});
