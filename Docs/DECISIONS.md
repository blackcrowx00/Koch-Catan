# DECISIONS

Newest at the bottom. Each entry: date, decision, reason.

- 2026-11-27: **Hotspot host, not Bluetooth.** A local Wi-Fi network with a Node server and phones in browsers is more reliable for 3-6 players than Bluetooth, and Web Bluetooth doesn't work on iPhones.
- 2026-11-27: **Host is an old Android with no SIM** (likely a Pixel 2), running Node in Termux with the hotspot on. Raspberry Pi Zero 2 W is the fallback. The 2013 Pi has no Wi-Fi, so it won't work.
- 2026-11-27: **Players use iPhone Safari**, with no app install.
- 2026-11-27: **Host phone is host-only.** It launches the server and does nothing else.
- 2026-11-27: **Web first.** Build and test as a normal website so I can play with my mom and sister online, then move to the offline setup. Reason: get the game and interface right before the network work.
- 2026-11-27: **Keep it offline-ready from day one.** No CDNs, fonts, or remote images; relative URLs; ws/wss from the page protocol.
- 2026-11-27: **Phase 0 hotspot test postponed** a few days until the Pixel 2 is available. Run it as early as possible after that, since it's the biggest unknown.
- 2026-11-27: **3-4 players now**, 5-6 players later.
- 2026-11-27: **Boards in order:** fixed base board, then random, then extended.
- 2026-11-27: **Rules stack:** base Catan, then family rules, then Seafarers/Cities & Knights components only (not full expansions).
- 2026-11-27: **No development cards.**
- 2026-11-27: **Rules as plug-in modules and config.** Family rules and expansions have to be added later without rewrites.
- 2026-11-27: **Deferred:** event die, metropolis. **Dropped:** settlement majority.
- 2026-11-27: **Approved defaults:** 10 VP (adjustable), standard ports and bank trades, walls +2 hand limit each, discard half rounded down, 15 boats, hand-designed island layout first, simple flat-colored hexes.
- 2026-11-27: **Tooling:** Claude Pro with Claude Code; a Claude Project for planning chats; the repo (`docs/` and `CLAUDE.md`) is the source of truth.
- 2026-11-27: **Private project.** Not published or distributed; own name and art.
