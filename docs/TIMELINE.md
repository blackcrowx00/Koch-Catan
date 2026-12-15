# TIMELINE

Day-by-day plan to the flight, built from the key dates in `ROADMAP.md`. If the two disagree, `ROADMAP.md` wins. Kept as a record: every phase finished early (see the audit log at the end); current status is in `ROADMAP.md`.

Day 1 = Sat 2026-11-28. **Flight: Tue 2026-12-15 (Day 18).** Rough effort for the core game: ~45-70 hours.

Update the Status column as work happens. Each phase ends with a commit.
Status key: [ ] not started, [~] in progress, [x] done, [!] blocked.

## Constraints that shape the order
- Phase 0 waits on the Pixel 2. Run it the first day the Pixel is available; go/no-go by Thu 12-3 at the latest.
- Pi Zero 2 W is ordered on Day 1 as insurance, so it has time to ship and be set up if the Pixel fails.
- Cloud sessions share Pro usage limits with chat. One phase per session where possible.
- Code freeze Sun 12-13: bug fixes only after that.

## Day-by-day

| Day | Date | Work | Output | Status |
|---|---|---|---|---|
| 1 | Sat 11-28 | Docs audited and updated. **Phase 1:** repo skeleton, `package.json` (Node LTS, lockfile, `ws` only), static + WebSocket server with `/health`, lobby page, offline guard test. **Order the Pi Zero 2 W** (with microSD and power cable). | `npm test` green; two browsers see each other in the lobby; Pi ordered | [~] Phase 1 done; Pi not ordered yet |
| 2 | Sun 11-29 | **Phase 2a:** board data (axial coords, vertex/edge IDs, edge types, ports); fixed base board as data with a board-rules test; seeded PRNG in state. | Board module + tests | [x] done early, 11-28 |
| 3 | Mon 11-30 | **Phase 2b:** turn-order roll; setup in snake order with starting resources; two dice, production, robber blocking. | Setup and production tests | [x] done early, 11-28 |
| 4 | Tue 12-1 | **Phase 2c:** rolling a 7 (discard at hand limit 9, robber targets, blind steal); building legality (distance rule, connectivity, doubled piece limits, city returns settlement). | Robber, discard, and building tests | [x] done early, 11-28 |
| 5 | Wed 12-2 | **Phase 2d:** bank/port and player trades; Longest Road (breaks and ties); victory check; rule-module hook interface with an empty family module; random-bot simulator. **Phase 2 done.** | Every base rule tested; 1,000 simulated games, 0 stuck | [x] done early, 11-28 |
| 6 | Thu 12-3 | **Phase 0 go/no-go** (Pixel 2 or Pi), if not already done. Phases 3-5 and 7 were done early (11-28 to 11-29); the rest of this table shows the original plan for them. Start **Phase 3:** message protocol with `clientActionId` + `expectedVersion`; per-player views and leak test; join, reconnect, reclaim seat. | Go/no-go note in `DECISIONS.md` | [x] Go, done early 12-1 |
| 7 | Fri 12-4 | **Phase 3 done:** heartbeats and auto-reconnect; atomic saves with 20 snapshots; admin page (PIN, pre-game settings, resolve prompt, skip, kick, undo, load); join URLs; scripted full-game integration test. | Scripted game passes; kill-and-restart resumes | [x] done early, 11-28 |
| 8 | Sat 12-5 | **Phase 4a:** SVG board that fits the screen, zoom buttons, legal-spot highlights; hand, build menu, dice, end turn. | Board and turn controls in a browser | [x] done early, 11-29 |
| 9 | Sun 12-6 | **Phase 4b:** player panels, discard/robber/victim prompts, filtered log, "Reconnecting..." banner; test on a real iPhone. **Phase 4 done.** **Kill date:** if not playable on phones, cut the random board. | Full game on 3 browsers incl. one iPhone | [x] done early, 11-29 |
| 10 | Mon 12-7 | **Phase 5a:** trade composer with several open offers; incoming-offer prompts (accept, decline, counter). | Player trades in the UI | [x] done early, 11-29 |
| 11 | Tue 12-8 | **Phase 5b:** bank/port shortcut with best ratio; win screen and play again. **Phase 5 done.** | Every trade flow works on an iPhone | [x] done early, 11-29 |
| 12 | Wed 12-9 | **Phase 6:** laptop behind a tunnel (wss confirmed); **online playtest** with mom and sister. Log bugs; rule questions go in RULES.md "Open items". | One full online game; bug list | [~] ready; waits for everyone to be apart |
| 13 | Thu 12-10 | Playtest fixes (or a second playtest). Start **Phase 7:** pot rule module. | Fixes merged; pot tests | [x] pot done early, 11-29 |
| 14 | Fri 12-11 | **Phase 7:** city walls; random board with number rules and a fallback. Start **Phase 8:** move to the Pixel 2 (or Pi); `npm ci` and `npm test` on the host. | Walls and random board tested; server running on host | [~] walls and random board done 11-29; host waits on Phase 0 |
| 15 | Sat 12-12 | **Family rules done or cut** (kill date). Simulator passes with all family rules on. Phase 8: crash-resume test; reconnect test with screens locking. | Phase 7 closed; host tests pass | [ ] |
| 16 | Sun 12-13 | **Code freeze.** Phase 8: 2+ hour soak test on a power bank; join by URL; iPhone settings checked. | Frozen build; soak notes | [ ] |
| 17 | Mon 12-14 | **Dress rehearsal:** full game, everyone in airplane mode. Needs everyone in one place; plan when and where. Run the pre-flight checklist. | Rehearsal notes; bug fixes only | [ ] |
| 18 | Tue 12-15 | **Flight.** | | [ ] |

## Milestones and decision points
| Milestone | Target | Why it matters |
|---|---|---|
| Phase 1 done; Pi ordered | Sat 11-28 | Skeleton unblocks everything; Pi needs shipping time |
| Rules engine passes simulator | Wed 12-2 | Everything else builds on it |
| Phase 0 go/no-go | Thu 12-3 | Biggest unknown; decides Pixel 2 vs. Pi Zero 2 W |
| Networking + admin | Fri 12-4 | Admin fixes protect against stuck games |
| Playable on phones | Sun 12-6 | Kill date for the random board |
| Trading UI | Tue 12-8 | Last core-game feature |
| Online playtest | Wed-Thu 12-9/10 | Validates rules and UI with real players |
| Family rules done or cut | Sat 12-12 | Kill date for what's left of them |
| Code freeze | Sun 12-13 | Bug fixes only after this |
| Dress rehearsal | Mon 12-14 | Last full test in airplane mode |

## Cut order if time runs short
1. Random board
2. Pot rule and polish

Protect: Phase 0 result, base game, trading, admin fixes, and the dress rehearsal.

Done early as enhancements (stable-2026-11-30, see `docs/WHATS_NEW.md`): map choice, boats and island boards, pass-and-play mode, computer players. Still later: 5-6 players.

## Before the flight
The full list is the pre-flight checklist in `ROADMAP.md`. Short version:
- [ ] Code frozen; `npm ci` done and `npm test` passing on the host
- [ ] Host phone and power bank charged; power bank in plain sight (Southwest rule)
- [ ] Hotspot: plain name like "CatanGame", password set, auto-off disabled
- [ ] Server started; `/admin` open on the Pixel; join URL checked
- [ ] All iPhones: Auto-Lock Never, Low Power Mode off, airplane mode with Wi-Fi on, Auto-Join off for "SouthwestWiFi", game opened in Safari from the join URL (bookmark, not Add to Home Screen)
- [ ] Backup if the hotspot fails: pass and play on one phone (`?pass`); a physical game too if you like
- [ ] Headphones; follow crew instructions if asked to turn anything off

## Audit log
Record what was checked and when, so progress is verifiable.

| Date | Check | Result | By |
|---|---|---|---|
| 2026-11-28 | Docs audited; fixes and follow-up answers applied | Done (see DECISIONS.md) | |
| | Pi Zero 2 W ordered | | |
| 2026-11-28 | Phase 1 reviewed and merged | Phase 1 done on branch; not merged yet | |
| 2026-11-28 | Phase 2 tests passing; simulator clean | 178 tests green; simulator 2,000 games, 0 stuck | |
| 2026-12-01 | Phase 0 hotspot test | Go: 3 devices, 26 min, reconnects automatic; address changes on hotspot or Pixel restart; real game played on the Pixel | |
| 2026-11-28 | Phase 3 scripted game + crash-resume | Done | |
| 2026-11-29 | Full game on 3 browsers incl. iPhone | Done (iPhones, iPad, MacBook; two human games) | |
| by 2026-12-10 | Online playtest | Done: Windows PC + Cloudflare tunnel, Mom and Sis, no bugs | |
| 2026-12-10 | Final stable build for the flight: stable-2026-12-10 | Done | |
| 2026-12-10 | Test maps from photos (Triangle Lake, Big Island, Seafarer Isles, Grand Archipelago) | Built; tagged "Test map" | |
| 2026-12-14/15 | In-person family tests (Random, Big Island) | Done: dice checked fair; pot rule off in one game; stale Offline admin page fixed | |
| 2026-12-15 | Themes and private chat tested on the PC; `main` updated (version 2026-12-15.2) and installed on the Pixel | Done | |
| 2026-11-29 | Family rules: done or cut | Done (pot, walls, random board) | |
| 2026-11-30 | Enhancements tested by the user; stable-2026-11-30 made | Done (all but Themes) | |
| 2026-11-30 | Docs tidied; stable-2026-11-30b made (same game) | Done | |
| 2026-12-01 | Game day tested on the Pixel (catan.local, Start/Stop Catan); stable-2026-12-01 made | Done | |
| | Soak test on host | | |
| | Dress rehearsal | | |
