// Family rule: the pot (docs/RULES.md "Family rule: pot").
//  - After a steal, the thief makes one pot roll: even keeps the card, odd puts it in the pot.
//  - The pot roll does nothing else, and the thief's turn ends right after it.
//  - A 7 with no one to steal from still ends the turn after the robber moves.
//  - Snake eyes on a regular turn roll: that player takes the whole pot.
// state.pot holds the cards (views show a count only); state.turn.potRoll holds the
// stolen card while the pot roll is pending (never sent to clients).
import { passTurn, bump } from '../engine.js';
import { emptyHand, handSize, addCards } from '../cards.js';
import { rollDie } from '../rng.js';

const err = (code, message) => ({ code, message });

export default {
  name: 'pot',

  afterSteal(state, ctx, emit) {
    if (!ctx.stolenCard) {
      passTurn(state, emit);
      return state;
    }
    state.turn.step = 'potRoll';
    state.turn.potRoll = { thief: ctx.thief, victim: ctx.victim, card: ctx.stolenCard };
    return state;
  },

  afterRoll(state, dice, emit) {
    if (dice[0] !== 1 || dice[1] !== 1) return state;
    const pot = state.pot;
    const count = handSize(pot);
    if (!count) return state;
    const playerId = state.turn.activePlayerId;
    addCards(state.players.find((p) => p.id === playerId).resources, pot);
    state.pot = emptyHand();
    bump(state, 'potWon', playerId, count);
    emit({ type: 'potPaid', playerId, count, private: { to: [playerId], cards: pot } });
    return state;
  },

  actions: {
    potRoll(state, action, ctx) {
      if (state.phase !== 'main') return err('WRONG_PHASE', `Not allowed during ${state.phase}.`);
      if (state.turn.activePlayerId !== action.playerId) return err('NOT_YOUR_TURN', "It's not your turn.");
      if (state.turn.step !== 'potRoll' || !state.turn.potRoll) return err('WRONG_STEP', 'There is no pot roll to make.');
      const { thief, victim, card } = state.turn.potRoll;
      const dice = [rollDie(state.rng), rollDie(state.rng)];
      const sum = dice[0] + dice[1];
      const kept = sum % 2 === 0;
      if (!kept) {
        state.players.find((p) => p.id === thief).resources[card] -= 1;
        state.pot[card] += 1;
        bump(state, 'toPot', thief);
      }
      delete state.turn.potRoll;
      const push = (e) => ctx.events.push(e);
      push({ type: 'potRolled', playerId: thief, dice, sum, kept, pot: handSize(state.pot), private: { to: [thief, victim], card } });
      passTurn(state, push);
      return undefined;
    },
  },
};
