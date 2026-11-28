// Pre-game lobby: who has joined, with a reconnect token per player.
// Phase 3 adds reclaim-seat with admin approval, seat order, and starting the game.
import crypto from 'node:crypto';

export function createLobby(config) {
  return {
    version: 0,
    nextId: 1,
    players: [], // { id, name, token, connected }
    config,
  };
}

function err(code, message) {
  return { error: { code, message } };
}

export function cleanName(raw, maxLength) {
  return String(raw ?? '').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

/** Join, or rejoin with a token. Returns { lobby, player } or { error }. */
export function joinLobby(lobby, { name, token }) {
  if (token) {
    const existing = lobby.players.find((p) => p.token === token);
    if (existing) {
      existing.connected = true;
      lobby.version += 1;
      return { lobby, player: existing };
    }
  }
  const clean = cleanName(name, lobby.config.maxNameLength);
  if (!clean) return err('NAME_REQUIRED', 'Pick a name first.');
  const taken = lobby.players.find((p) => p.name.toLowerCase() === clean.toLowerCase());
  if (taken) return err('NAME_TAKEN', `Someone is already called ${taken.name}.`);
  if (lobby.players.length >= lobby.config.maxPlayers) {
    return err('LOBBY_FULL', `The game is full (${lobby.config.maxPlayers} players).`);
  }
  const player = {
    id: `p${lobby.nextId++}`,
    name: clean,
    token: crypto.randomBytes(16).toString('hex'),
    connected: true,
  };
  lobby.players.push(player);
  lobby.version += 1;
  return { lobby, player };
}

export function leaveLobby(lobby, playerId) {
  const before = lobby.players.length;
  lobby.players = lobby.players.filter((p) => p.id !== playerId);
  if (lobby.players.length !== before) lobby.version += 1;
  return lobby;
}

export function setConnected(lobby, playerId, connected) {
  const p = lobby.players.find((x) => x.id === playerId);
  if (p && p.connected !== connected) {
    p.connected = connected;
    lobby.version += 1;
  }
  return lobby;
}

/** What one viewer may see. Never includes tokens. */
export function lobbyView(lobby, viewerId = null) {
  return {
    phase: 'lobby',
    version: lobby.version,
    you: viewerId,
    minPlayers: lobby.config.minPlayers,
    maxPlayers: lobby.config.maxPlayers,
    players: lobby.players.map(({ id, name, connected }) => ({ id, name, connected })),
  };
}
