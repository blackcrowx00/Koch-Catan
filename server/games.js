// The rules behind each game in the main lobby (shared/games.js), all with the same shape, so
// the session, the computer players, and the sockets never need to know which game is on.
import { baseConfig } from '../shared/config.js';
import * as catan from '../shared/engine.js';
import * as catanAdmin from '../shared/admin.js';
import * as catanViews from '../shared/views.js';
import * as catanBots from '../shared/bots.js';
import { moveTime } from '../property-game/engine/pace.js';
import * as leadville from '../property-game/engine/index.js';
import { PLAYERS } from '../property-game/config.js';

const RULES = {
  catan: {
    minPlayers: baseConfig.minPlayers,
    maxPlayers: baseConfig.maxPlayers,
    // Moves a player may send; the server fills in playerId from the socket.
    intents: new Set([
      'rollForOrder', 'placeSetup', 'rollDice', 'build', 'discard', 'moveRobber',
      'proposeTrade', 'respondTrade', 'cancelTrade', 'bankTrade', 'endTurn',
      // Family-rule modules (rejected by the engine unless the module is on).
      'potRoll', 'buildWall', 'moveBoat',
    ]),
    createGame: ({ players, seed, settings }) => catan.createGame({
      players: players.map(({ id, name, color }) => ({ id, name, color })),
      seed,
      rules: { vpTarget: settings.vpTarget, modules: settings.modules },
      board: settings.board,
    }),
    applyAction: catan.applyAction,
    gameView: catanViews.gameView,
    filterEvent: catanViews.filterEvent,
    decide: catanBots.decide,
    resolvePrompt: catanAdmin.resolvePrompt,
    skipTurn: catanAdmin.skipTurn,
    kickPlayer: catanAdmin.kickPlayer,
  },
  leadville: {
    minPlayers: PLAYERS.min,
    maxPlayers: Math.min(PLAYERS.max, baseConfig.maxPlayers), // the lobby's seats
    intents: new Set(leadville.INTENTS),
    createGame: ({ players, seed }) => leadville.createGame({
      players: players.map(({ id, name, color, bot }) => ({ id, name, color, computer: bot })),
      seed,
    }),
    applyAction: leadville.applyAction,
    gameView: leadville.gameView,
    filterEvent: leadville.filterEvent,
    decide: leadville.decide,
    showTime: moveTime, // pieces walk across the board; computer players wait for them
    resolvePrompt: leadville.resolvePrompt,
    skipTurn: leadville.skipTurn,
    kickPlayer: leadville.kickPlayer,
  },
};

/** Rules for a game id; Catan when none is picked (its start page came before the main lobby). */
export const rulesFor = (id) => RULES[id] || RULES.catan;
