---
name: release-build
description: Use in the Koch-Catan repo when the user asks to promote, release, "push to main", "make a stable build", or cut a frozen build of the game. Runs the checks, bumps the version when pages change, writes the What's New entry, updates every doc that names the build, makes the frozen claude/stable-YYYY-MM-DD branch and/or fast-forwards main, and prints the GitHub tag steps.
---

# Releasing a build (Koch-Catan)

New work lands on `claude/enhancements` (often via a `claude/feat-*` branch). A release makes
it official in one or both ways:
- **`main`** (GitHub's default branch; what the host phone runs): fast-forward it to `claude/enhancements`. Only when the user asks for main.
- **A frozen stable branch** `claude/stable-YYYY-MM-DD` (add `b`, `c` for a second build the same day). Never push to it again.

## Checklist

1. **Clean start:** `git status` clean on `claude/enhancements`; `git pull --ff-only`.
2. **Checks:** `npm test` green. If `shared/` (the engine, maps, bots) changed since the last release: `npm run simulate`, 0 stuck (and `node tests/simulate.js --board <id>` for any new map). Never skip or weaken a test to get green.
3. **Version:** if anything a page loads changed (`client/`, `shared/`, server views), bump `shared/version.js` (`YYYY-MM-DD.N`) so phones see the "out of date, Reload" banner. Docs-only builds keep the version.
4. **What's New:** add a section at the top of `docs/WHATS_NEW.md`: build name + version, New / Rule changes / Fixes / Checked, "Pages need a reload" if the version changed, and where the install steps are. Plain words, no file paths for the family.
5. **Docs that name the build** (grep for the old branch name and version):
   - `README.md`: the Branches table (new row first; old "stable" row becomes "previous, kept frozen"), the version in the intro, the Status section.
   - `docs/ROADMAP.md`: the Status/Builds lines at the top; tick finished items.
   - `docs/GAME_DAY.md`, `docs/ONLINE_PLAYTEST.md`, `phase0/README.md`: download/branch names and folder names (`Koch-Catan-<branch>`; the ZIP folder replaces `/` with `-`).
   - `docs/DECISIONS.md`: one dated line (what's in it, why now).
   - `docs/TIMELINE.md`: one audit-log row.
   - claude.ai checklist docs, if the user keeps one: update their install lines.
   Prefer pointing guides at `main` ("download main") over dated branch names; it saves this step next time.
6. **Commit** on `claude/enhancements` with the attribution lines; push.
7. **Promote:**
   - main: `git merge-base --is-ancestor origin/main claude/enhancements` must succeed, then `git push origin claude/enhancements:main` (fast-forward only; never force).
   - stable: `git branch claude/stable-YYYY-MM-DD && git push origin claude/stable-YYYY-MM-DD`.
   Confirm with `git rev-parse` that local and origin match.
8. **Tell the user** (short):
   - what's in it and the version;
   - GitHub tag steps (Claude's environment can't push tags): Releases → Draft a new release → Choose a tag: `stable-YYYY-MM-DD` ("Create new tag on publish") → Target: the branch → paste the What's New section → Publish release;
   - how to install on the host phone and PC (link `docs/GAME_DAY.md` "Updating to a new build" and `docs/ONLINE_PLAYTEST.md`), and how to go back to the previous build.

## Don'ts

- Don't push to `main` or create a stable branch unless the user asked for it.
- Don't push to an existing `claude/stable-*` branch.
- Don't rewrite history; fast-forward only.
