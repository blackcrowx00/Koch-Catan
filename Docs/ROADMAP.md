# ROADMAP

Target: about 2 weeks from 2026-11-27. Rough effort for the core game: ~45-70 hours.
Status key: [ ] not started, [~] in progress, [x] done, [!] blocked.

**Current focus:** Phase 1

## Phase 0: Offline network test  [!] blocked until the Pixel 2 is available
- [ ] Install Termux (F-Droid) and Node; hotspot on with no SIM; auto-off disabled
- [ ] Battery Unrestricted; `termux-wake-lock`
- [ ] Hello-world HTTP + WebSocket server
- [ ] 4+ phones in airplane mode (Wi-Fi on) exchange messages for 30+ minutes
- [ ] Record the host IP and stability notes
- [ ] Go/no-go: if unreliable, order a Pi Zero 2 W

## Phase 1: Repo and skeleton
- [ ] Private GitHub repo; `CLAUDE.md` and `docs/` committed
- [ ] Folders: `shared/`, `server/`, `client/`, `tests/`
- [ ] Server serves client and accepts WebSockets; lobby page works

## Phase 2: Rules engine (base game, no UI)
- [ ] Board data, coordinates, vertices/edges/ports
- [ ] Fixed base board
- [ ] Setup phase (snake order)
- [ ] Dice, production, bank limits
- [ ] Robber, discard on 7 (limit 9), stealing
- [ ] Building with legality checks (distance rule, connectivity, piece limits)
- [ ] Bank and port trades; player trades
- [ ] Longest Road; victory check (target VP)
- [ ] Unit tests for all of the above
- [ ] Random-bot simulator (`npm run simulate`)

## Phase 3: Networking
- [ ] Message protocol and validation
- [ ] Per-player state views (hidden hands)
- [ ] Join, reconnect with token, disconnect handling
- [ ] Save/load `state.json`
- [ ] Test with simulated clients

## Phase 4: Phone UI
- [ ] SVG board with pan/zoom and legal-spot highlights
- [ ] Hand, build menu, dice, end turn
- [ ] Player panels (VP, card counts, Longest Road)
- [ ] Robber and discard prompts
- [ ] Game log
- [ ] Tested on a real iPhone

## Phase 5: Trading UI and polish
- [ ] Trade composer and incoming-offer prompts
- [ ] Bank/port shortcut using the best ratio
- [ ] Win screen and play again

## Phase 6: Family rules
- [ ] Random board with number rules (different adjacent numbers, no adjacent 6/8) and a fallback
- [ ] Hand limit 9; city walls
- [ ] Pot rule
- [ ] Boats on a hand-designed island board (sea/coast edges, movement, Longest Road)

## Phase 7: Online playtest
- [ ] Deploy (free host or tunnel); `/health`, port from env, WebSocket pings
- [ ] Play with mom and sister; log bugs and rule questions

## Phase 8: Offline hardening
- [ ] Move to the Pixel 2 host; crash-resume test; reconnect test
- [ ] 2+ hour soak test; stable URL and Home Screen shortcuts
- [ ] iPhones: Auto-Lock off; airplane mode with Wi-Fi on
- [ ] Dress rehearsal: full game, everyone in airplane mode

## Later (not before the flight)
- [ ] Random island layouts
- [ ] 5-6 players and extended boards
- [ ] Event die
- [ ] Metropolis, markets/abbey/town hall, commodities

## Cut order if time runs short
1. Boats and island boards
2. Random board
3. Pot rule and polish
Protect: Phase 0 result, base game, trading, and the dress rehearsal.

## Pre-flight checklist
- [ ] Code frozen; `node_modules` installed on the host
- [ ] Host phone and power bank charged; power bank in plain sight (Southwest rule)
- [ ] Hotspot name and password set; plain name like "CatanGame"
- [ ] All iPhones: Auto-Lock off, charged, shortcut saved, airplane mode on with Wi-Fi on
- [ ] Join URL saved; pass-and-play fallback ready
- [ ] Headphones; follow crew instructions if asked to turn anything off
