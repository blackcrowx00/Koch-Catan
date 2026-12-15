---
name: estimating-work
description: Use whenever giving a time or effort estimate for work done with Claude Code and tested by a semi-technical person — building a feature, fixing a bug, merging, releasing, installing on a phone or PC, or a test session. Splits the estimate into Claude's build time, the person's hands-on time, and waiting time, using measured reference numbers instead of human-developer guesses.
---

# Estimating work

Claude's instinct is to price coding like a human developer. Measured on a real project
(Koch-Catan, 77 commits, Nov-Dec 2026), that instinct was **5-20x too high for code** and
**too low for anything on a physical device**. Use this skill every time you estimate.

## The format (always use it)

> **Build:** ~20 min (Claude). **Your testing:** ~15 min on the PC. **Device update:** ~15 min. **Risk:** first time on Windows, +15 min.

- **Build** = Claude's own work: code, tests, checks, docs. Usually minutes.
- **Your time** = the person's hands-on work: installs, typing commands, playing a test game, reporting back.
- **Waiting** = calendar time nobody controls: a device arriving, family availability, a 3-hour battery test, CI. Name it if it exists.
- **Risk** = one line: the most likely surprise and what it adds. Never pad the main number for it.

Give the likely case, not the worst case. If unsure between two numbers, say both ("10 min, or 30 if the merge fights back").

## Reference numbers (measured)

| Kind of task | Claude | Person |
|---|---|---|
| Whole core of a small game (engine, server, phone UI, trading, rules) with tests | ~5 hours elapsed | testing alongside |
| New feature in existing code (chat, 4 maps, pass and play, computer players) | 10-40 min | 15-30 min to test |
| Merge / branch housekeeping, even 20 commits apart | minutes | none |
| Release: frozen stable branch + docs + main | 5-10 min | 2 min to make a GitHub tag |
| Investigate "is this a bug or luck?" with a simulation | 5-15 min | none |
| Write step-by-step setup instructions | minutes | see next rows |
| First-time setup of a new host device (old Android phone with Termux) | minutes | 2-4 hours, most of it troubleshooting |
| First-time setup on a PC (Node, ZIP, npm) | minutes | 30-60 min |
| Update an existing install on a phone | none | 10-20 min |
| Update an existing install on a PC | none | 5-10 min |
| Long-running test (battery soak) | none | the test's length, mostly unattended |

## The person (semi-technical tester)

- Follows numbered steps well; reads error text; sends a photo of the screen — the fastest way to debug.
- **Typing on a phone keyboard is the slow, error-prone part.** Double any step that involves typing commands on a phone. Prefer scripts and one-word commands.
- **First time on a new platform: expect one or two snags** (Windows "folder inside a folder", a download renamed `name (5).zip`, a permission prompt). Add 15-30 min.
- Their time is the bottleneck, not Claude's. Batch things so they install once.

## Calibration

After a piece of work finishes, add one line to `CALIBRATION.md` in this folder: date, task, estimate, actual (Claude's side from commit times; the person's side from what they report). If a row in the table above drifts, update the row. Do not claim to know token usage; Claude can't see it.
