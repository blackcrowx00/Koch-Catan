import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLobby, joinLobby, leaveLobby, setConnected, lobbyView } from '../server/lobby.js';
import { baseConfig } from '../shared/config.js';

const fresh = () => createLobby(baseConfig);

test('joining adds a player with an id and a token', () => {
  const lobby = fresh();
  const { player } = joinLobby(lobby, { name: '  Mom ' });
  assert.equal(player.name, 'Mom');
  assert.equal(player.id, 'p1');
  assert.match(player.token, /^[0-9a-f]{32}$/);
  assert.equal(lobby.players.length, 1);
});

test('empty and duplicate names are rejected', () => {
  const lobby = fresh();
  assert.equal(joinLobby(lobby, { name: '   ' }).error.code, 'NAME_REQUIRED');
  joinLobby(lobby, { name: 'Ann' });
  assert.equal(joinLobby(lobby, { name: 'ann' }).error.code, 'NAME_TAKEN');
});

test('names are cut to the configured length', () => {
  const lobby = fresh();
  const { player } = joinLobby(lobby, { name: 'x'.repeat(50) });
  assert.equal(player.name.length, baseConfig.maxNameLength);
});

test('lobby holds at most maxPlayers', () => {
  const lobby = fresh();
  for (let i = 0; i < baseConfig.maxPlayers; i++) assert.ok(joinLobby(lobby, { name: `P${i}` }).player);
  assert.equal(joinLobby(lobby, { name: 'Extra' }).error.code, 'LOBBY_FULL');
});

test('rejoining with a token returns the same seat, even when full', () => {
  const lobby = fresh();
  const { player } = joinLobby(lobby, { name: 'Sis' });
  for (let i = 1; i < baseConfig.maxPlayers; i++) joinLobby(lobby, { name: `P${i}` });
  setConnected(lobby, player.id, false);
  const again = joinLobby(lobby, { token: player.token });
  assert.equal(again.player.id, player.id);
  assert.equal(again.player.connected, true);
  assert.equal(lobby.players.length, baseConfig.maxPlayers);
});

test('an unknown token without a name is rejected', () => {
  assert.equal(joinLobby(fresh(), { token: 'nope' }).error.code, 'NAME_REQUIRED');
});

test('leaving frees the seat', () => {
  const lobby = fresh();
  const { player } = joinLobby(lobby, { name: 'Ann' });
  leaveLobby(lobby, player.id);
  assert.equal(lobby.players.length, 0);
});

test('version goes up on every change', () => {
  const lobby = fresh();
  const v0 = lobby.version;
  const { player } = joinLobby(lobby, { name: 'Ann' });
  setConnected(lobby, player.id, false);
  leaveLobby(lobby, player.id);
  assert.equal(lobby.version, v0 + 3);
});

test('the view never includes tokens', () => {
  const lobby = fresh();
  const { player } = joinLobby(lobby, { name: 'Ann' });
  const text = JSON.stringify(lobbyView(lobby, player.id));
  assert.ok(!text.includes(player.token));
  assert.ok(!text.includes('token'));
});
