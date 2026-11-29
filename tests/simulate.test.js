// A quick slice of the simulator inside npm test. The full run is `npm run simulate`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runGame } from './sim/run.js';

for (const players of [3, 4]) {
  test(`simulator: 15 seeded ${players}-player bot games all finish`, () => {
    for (let seed = 1; seed <= 15; seed++) {
      const r = runGame(seed, { players });
      assert.ok(r.ok, `seed ${seed}: ${r.reason}`);
    }
  });
}

test('simulator: with all family rules on and a random board, games still finish', () => {
  for (let seed = 1; seed <= 15; seed++) {
    const r = runGame(seed, { players: seed % 2 ? 3 : 4, rules: { modules: ['pot', 'walls'] }, board: 'random' });
    assert.ok(r.ok, `seed ${seed}: ${r.reason}`);
  }
});

test('simulator: a seed replays exactly', () => {
  assert.deepEqual(runGame(42, { players: 4 }), runGame(42, { players: 4 }));
});
