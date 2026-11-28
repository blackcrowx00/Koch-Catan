// Family rules module. Empty for now: Phase 7 adds the pot rule and city walls here.
// A module implements only the hooks it needs (docs/SPEC.md "Rule modules"):
//   config(baseConfig) -> config
//   handLimit(state, playerId, base) -> number
//   afterSteal(state, ctx) -> state        ctx: { thief, victim, stolenCard }
//   afterRoll(state, dice) -> state
//   legalBuilds(state, playerId, base) -> builds
//   actions: { [type]: (state, action, ctx) -> error | undefined }
export default {
  name: 'family',
};
