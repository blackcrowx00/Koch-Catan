# Phase 0: offline network test kit

A throwaway hello-world server, separate from the game. It answers one question: **can the host phone serve 4+ iPhones over its hotspot, with no internet, for 30+ minutes, while screens lock and unlock?**

What's here:
- `server.js`: HTTP + WebSocket on one port, listens on `0.0.0.0`, reads `PORT` (default 3000). It prints the join URLs, pings every 30 s and drops dead sockets, and keeps one socket per phone. It logs everything to `logs/` and also logs whenever its network address changes.
- `public/index.html`: the phone page. It sends a tick every 5 s and a ping every 10 s, and reconnects if no pong comes within 5 s, on `visibilitychange`, and on `pageshow` (backoff 0.5 s up to 2 s). It shows reconnects, the longest time offline, round trip, and when each phone was last heard from.
- `public/status.html`: the host dashboard at `/status`. Open it in Chrome on the Pixel.
- `test/`: `npm test` (6 tests, including the offline guard).

## Before you start (at home, with internet)
Do these while the Pixel still has normal Wi-Fi. The test itself needs no internet, but installing does.

1. Install **Termux from F-Droid** (the Play Store version is outdated).
2. In Termux:
   ```
   pkg upgrade
   pkg install nodejs-lts git
   node -v
   ```
   Write down the Node version. Use `pkg upgrade`, not just `pkg update`: if Termux's other packages are older than Node, `node -v` fails with "CANNOT LINK EXECUTABLE node: cannot locate ...". The fix is `pkg upgrade`, then `pkg install nodejs-lts` again (and if that fails, `termux-change-repo` to pick another mirror and repeat).
3. Get this folder onto the phone. The repo is private, so pick one:
   - **Zip (easiest):** in Chrome on the Pixel, sign in to GitHub and download the branch `claude/stable-2026-11-30b` as a ZIP (it has this kit and the real game). Then in Termux run `termux-setup-storage` and `cd ~ && unzip ~/storage/downloads/<file>.zip`.
   - **Git:** `git clone` the repo, then `git checkout claude/stable-2026-11-30b`. You need a GitHub personal access token as the password.
4. In Termux:
   ```
   cd <repo>/phase0
   npm ci
   npm test
   ```
   All 6 tests should pass. Note any failure.

## Phone setup
**Pixel 2 (host):**
- Settings > Apps > Termux > Battery: **Unrestricted**.
- In Termux: `termux-wake-lock` (a notification appears).
- Hotspot: set a name and password, and turn **off** "Turn off hotspot automatically".
- No SIM in the phone. Turn mobile data off if it's offered.
- Keep it plugged in or on the power bank.

**Each iPhone:**
- Airplane mode on, then Wi-Fi back on.
- Settings > Display & Brightness > Auto-Lock: **Never**. Low Power Mode **off**.
- Join the Pixel's hotspot. If iOS warns "No Internet Connection", stay connected anyway.

## Run the test
1. In Termux, in `phase0/`, run `npm start`. It prints `Join from a phone on the hotspot:` and one or more URLs. Use the one on the hotspot interface (often `wlan` or `swlan`, an address like `192.168.x.x` or `10.x.x.x`).
2. On the Pixel, switch to Chrome and open `http://localhost:3000/status`. Then switch back to Termux and check the server is still logging. **(Checklist item: Chrome on the Pixel opens a localhost page while Termux keeps running.)**
3. On each iPhone, type the join URL into Safari, pick a name, and tap Join. Each banner should turn green, and the status page should list every phone as online.
4. Leave it running **30+ minutes**. During that time, on each iPhone:
   - Lock the screen for 10 s, 1 min, and 5 min, then unlock. The page should say "Reconnected" within a couple of seconds.
   - Switch to another app and come back.
   - Send a chat message now and then; it should show on every phone.
5. Watch the status page: Connects, Drops, and Last seen for each phone.

## Address check
While the server runs, it logs every address change to `logs/addresses.log` and shows it under "Address history".
1. Write down the join URL.
2. Turn the hotspot off and on. Does the address change? Do the iPhones rejoin by themselves?
3. Reboot the Pixel, start Termux, `npm start` again. Same address?

## Results (copy into docs/DECISIONS.md)
Bring back `logs/` (or just the numbers below) so the result can go in DECISIONS.md.

```
- 2026-12-__: **Phase 0 result: GO / NO-GO (Pixel 2 / Pi Zero 2 W).**
  - Host: Pixel 2, Android __, Termux from F-Droid, Node __ (nodejs-lts). npm ci + npm test: pass/fail.
  - Hotspot with no SIM: works / doesn't. Auto-off disabled: yes/no.
  - Phones: __ iPhones (iOS __), airplane mode + Wi-Fi, __ minutes.
  - Drops: __ total; longest offline __ s; reconnects after lock/unlock: automatic / needed reload.
  - Termux kept running while Chrome showed /status: yes/no.
  - Address: __ . Same after hotspot off/on: yes/no. Same after reboot: yes/no.
  - Problems seen: __
  - Reason: __
```

Go if all of these hold: every phone stays usable for 30+ minutes, reconnects happen without reloading, and Termux survives in the background. Otherwise switch to the Pi Zero 2 W.
