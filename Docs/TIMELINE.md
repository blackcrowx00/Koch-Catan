# TIMELINE

Plan for the ~2 weeks before the flight. Day 1 = 2026-11-28. **Flight date: TBD (fill in).** If the flight is sooner than Day 14, apply the cut order in `ROADMAP.md` earlier.

Update the Status column as work happens. Each phase ends with a commit.
Status key: [ ] not started, [~] in progress, [x] done, [!] blocked.

## Constraints that shape the order
- Days 1-3: iPad only (no laptop). Work happens in Claude Code cloud sessions plus GitHub in Safari.
- Pixel 2 testing is not possible for a few days. Phase 0 is blocked until then.
- Cloud sessions share Pro usage limits with chat. One phase per session.
- Effort estimate for the core game: ~45-70 hours total.

## Day-by-day

| Day | Date | Work | Output | Status |
|---|---|---|---|---|
| 1 | Nov 28 | Upload docs to repo; subscribe to Pro; connect GitHub to Claude Code; create cloud environment. Run Phase 1 (repo skeleton). Start fresh-chat audit of docs. | Repo with skeleton, merged PR | [~] |
| 2 | Nov 29 | Apply audit fixes to `docs/`. Answer rules questions 1-8 in `OPEN_QUESTIONS.md`. Start Phase 2a: board data and fixed base board. | Updated docs; board module + tests | [ ] |
| 3 | Nov 30 | Phase 2b: setup phase (snake order), dice, production, bank limits. | Setup and production tests passing | [ ] |
| 4 | Dec 1 | Phase 2c: robber, discard on 7 (limit 9), stealing, building legality. Check Pixel 2 Android version. | Robber and building tests | [ ] |
| 5 | Dec 2 | Phase 2d: bank/port/player trades, Longest Road, victory check. Random-bot simulator. | Engine complete for base game; simulator runs | [ ] |
| 5-6 | Dec 2-3 | **Phase 0** as soon as the Pixel 2 is available: Termux, hotspot with no SIM, 4+ phones in airplane mode for 30+ minutes. Decide go/no-go on the Pi Zero 2 W. | Go/no-go note in `DECISIONS.md` | [!] |
| 6 | Dec 3 | Phase 3: networking (protocol, per-player views, reconnect tokens, save/load). | Server plays a full game with simulated clients | [ ] |
| 7 | Dec 4 | Phase 4a: SVG board, pan/zoom, legal-spot highlights. | Board renders on iPhone | [ ] |
| 8 | Dec 5 | Phase 4b: hand, build menu, dice, end turn, player panels, robber/discard prompts, log. | Playable base game in a browser | [ ] |
| 9 | Dec 6 | Phase 5: trading UI, bank/port shortcut, win screen. Deploy the web version (`/health`, port from env, pings). | Live web build | [ ] |
| 10 | Dec 7 | **Online playtest 1** with mom and sister. Log bugs and rule questions. Fix. | Bug list; fixes merged | [ ] |
| 11 | Dec 8 | Phase 6a: random board with number rules and a fallback; hand limit 9; city walls. | Random board and walls working | [ ] |
| 12 | Dec 9 | Phase 6b: pot rule. Boats and the hand-designed island board (if time allows; first on the cut list). | Pot rule tested; boats if time | [ ] |
| 13 | Dec 10 | **Online playtest 2.** Move server to the Pixel 2. Crash-resume and reconnect tests. | Offline build running on host | [ ] |
| 14 | Dec 11 | Phase 8: 2+ hour soak test, stable URL, Home Screen shortcuts, Auto-Lock off. **Dress rehearsal** with everyone in airplane mode. Freeze code. | Frozen build; rehearsal notes | [ ] |

## Milestones and decision points
| Milestone | Target | Why it matters |
|---|---|---|
| Docs audited and corrected | Day 2 | Rule fixes are cheap before the engine exists |
| Base-game engine passes simulator | Day 5 | Everything else builds on it |
| Phase 0 go/no-go | Day 5-6 | Biggest unknown; if it fails, order the Pi Zero 2 W immediately (allow shipping time) |
| First online playtest | Day 10 | Validates rules and UI with real players |
| Code freeze | Day 14 | Stop adding features after the dress rehearsal |

## Cut order if time runs short
1. Boats and island boards
2. Random board
3. Pot rule and polish

Protect: Phase 0 result, the base game, trading, and the dress rehearsal.

## Before the flight
- [ ] Re-check Southwest's electronics policy
- [ ] Host phone and power bank charged; power bank in plain sight (Southwest rule)
- [ ] Hotspot name and password set (plain name like "CatanGame")
- [ ] All iPhones: Auto-Lock off, charged, shortcut saved, airplane mode on with Wi-Fi on
- [ ] Join URL saved; pass-and-play fallback ready
- [ ] Headphones
- [ ] If crew says turn it off, turn it off

## Audit log
Record what was checked and when, so progress is verifiable.

| Date | Check | Result | By |
|---|---|---|---|
| | Docs audited in a fresh chat | | |
| | Phase 1 PR reviewed and merged | | |
| | Phase 2 tests passing; simulator clean | | |
| | Phase 0 hotspot test | | |
| | Online playtest 1 | | |
| | Online playtest 2 | | |
| | Dress rehearsal | | |
