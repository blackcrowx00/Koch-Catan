import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, applyAction, gameView, decide } from '../engine/index.js';

// Plays one computer-only game. Returns null if it finishes, or what went wrong.
export function play(seed, seen = {}) {
  const players = Array.from({ length: 2 + seed % 3 }, (_, i) => ({ id: `p${i}`, name: `P${i}`, computer: true }));
  let s = createGame({ players, seed });
  for (let step = 0; step < 20000; step++) {
    if (s.phase === 'ended') return null;
    const id = s.trade?.to ?? gameView(s, null).actor;
    const move = decide(gameView(s, id), id);
    if (!move) return `no move for ${id} in ${s.phase}`;
    const r = applyAction(s, move);
    if (r.error) return `${move.type}: ${r.error.message}`;
    seen[move.type] = (seen[move.type] || 0) + 1;
    s = r.state;
    const bad = s.players.find(p => !Number.isInteger(p.cash));
    if (bad) return `${bad.id} has $${bad.cash}`;
  }
  return 'did not finish';
}

test('1,000 computer-only games all finish', () => {
  const stuck = [], seen = {};
  for (let seed = 1; seed <= 1000; seed++) {
    const why = play(seed, seen);
    if (why) stuck.push(`seed ${seed}: ${why}`);
  }
  if (stuck.length) console.log(stuck.join('\n'));
  console.log(JSON.stringify(seen));
  assert.equal(stuck.length, 0);
});
