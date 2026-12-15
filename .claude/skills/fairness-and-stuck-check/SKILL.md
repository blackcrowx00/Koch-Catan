---
name: fairness-and-stuck-check
description: Use when players suspect a game is unfair or broken — "too many 7s", "the dice are rigged", "someone built when they shouldn't", "the game got stuck", "this map is bad" — or before promoting a new map or rule. Answers with measurements in minutes: dice fairness statistics, how likely a streak is by luck, in-game rule invariants checked across hundreds of simulated games, and stuck-game detection through the real server path.
---

# Fairness and stuck-game checks

Turn a feeling into numbers before changing code. In Koch-Catan, "too many 7s" and "built after
a 7 on the new map" were both answered in minutes this way (dice fair; the rule was switched off
for that game). Write throwaway scripts in the scratchpad; add a permanent test only for what
should stay guarded.

## 1. Raw randomness (is the generator fair?)

- Draw like the game does: many seeds, consecutive draws (die 1, die 2) per roll. Use millions of rolls; it's fast.
- Report the headline the players care about (7s on 16.67% for two dice) and a **chi-square** against fair odds: totals 2-12 (10 degrees of freedom; fair stays under ~18.3 at 95%, ~29.6 at 99.9%) and the 6x6 die-pair table for independence (35 dof; ~49.8 at 95%, ~66.6 at 99.9%).
- **One borderline result is usually chance:** rerun at 10x the sample. Real bias grows with the sample; chance doesn't.
- Guard it with a seeded test using the 99.9% thresholds (deterministic, never flaky): `tests/engine/rng.test.js`.

## 2. In-game numbers (do real games look fair?)

- Run a few hundred computer-player games and tally what the game records (e.g. `state.stats.rolls`), not raw draws: this catches bugs in how the game uses randomness.
- Watch the driver loop: start from turn 0 — a condition like `turn.number < N` is false before the first turn exists, which silently tallies nothing (it happened once; check the totals aren't zero).

## 3. "Is that streak normal?"

Binomial tail: P(k or more successes in n tries, p). Example: a 50-roll game, p = 1/6 for a 7 → 12 or more sevens about 1 game in 8. Also report how often it happened in the simulated games. Point the players at any in-game record (an end-of-game dice chart) for their own game.

## 4. Rule invariants ("someone did X when they shouldn't")

- Write the rule as a state check, e.g. with the pot rule on: never `turn.dice` sums to 7 while `turn.step === 'main'`.
- Run games **through the real server path** (`createSession`, add computer players, `startGame`, loop `botStep(session, memos, { now })` with a fake clock), on the reported map and a control map, and count violations. Zero on both → it's a setting or a misunderstanding, not the map; ask what was switched on (e.g. was the 🍯 Pot chip showing?).

## 5. Stuck games

- Same harness: a game is stuck if nobody acts for N fake seconds or it passes a turn cap (300-500). Print the seed, turn, step, active player, and each computer player's last error.
- Run it per map (`node tests/simulate.js --board <id>`, plus the server-path harness for the computer players). New maps and rules aren't promoted until both report 0 stuck.
- Never "fix" a stuck report by loosening the cap; fix the engine or the bot strategy.
