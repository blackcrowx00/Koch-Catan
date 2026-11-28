// Rule-module registry and hook runner. The base engine calls these hooks;
// changing the hook list needs a DECISIONS.md entry (docs/SPEC.md).
import family from './family.js';

export const MODULES = { family };

export const HOOKS = ['config', 'handLimit', 'afterSteal', 'afterRoll', 'legalBuilds', 'actions'];

export function enabledModules(state) {
  return (state.rules.modules || []).map((name) => MODULES[name]).filter(Boolean);
}

/** Apply each enabled module's config hook, in order. */
export function applyConfigHooks(config) {
  let out = config;
  for (const name of config.modules || []) {
    const mod = MODULES[name];
    if (!mod) throw new Error(`Unknown rule module: ${name}`);
    if (mod.config) out = mod.config(out);
  }
  return out;
}

/** Fold a value through every module that implements the hook. */
export function foldHook(state, name, base, ...args) {
  let value = base;
  for (const mod of enabledModules(state)) {
    if (typeof mod[name] === 'function') value = mod[name](state, ...args, value);
  }
  return value;
}

/**
 * Run a state hook (afterRoll, afterSteal). Hooks get the engine's working copy and
 * return the state; if a hook returns a different object, its contents replace the
 * working copy so the caller's reference stays valid.
 */
export function runStateHook(state, name, arg) {
  for (const mod of enabledModules(state)) {
    if (typeof mod[name] !== 'function') continue;
    const out = mod[name](state, arg);
    if (out && out !== state) {
      for (const k of Object.keys(state)) delete state[k];
      Object.assign(state, out);
    }
  }
  return state;
}

export function hasHook(state, name) {
  return enabledModules(state).some((mod) => typeof mod[name] === 'function');
}

export function moduleAction(state, type) {
  for (const mod of enabledModules(state)) {
    if (mod.actions && typeof mod.actions[type] === 'function') return mod.actions[type];
  }
  return null;
}
