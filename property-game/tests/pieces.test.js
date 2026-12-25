import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, applyAction, gameView } from '../engine/index.js';

test('rule 33: each player picks a different piece before rolling', () => {
  const s = createGame({ players: [{ id: 'a' }, { id: 'b' }], seed: 1 });
  assert.equal(gameView(s, 'a').prompt.choices.length, 7);
  const t = applyAction(s, { type: 'pickPiece', playerId: 'a', piece: 'Ski' }).state;
  assert.ok(applyAction(t, { type: 'pickPiece', playerId: 'b', piece: 'Ski' }).error);
  assert.equal(applyAction(t, { type: 'pickPiece', playerId: 'b', piece: 'Book' }).state.phase, 'first');
});
