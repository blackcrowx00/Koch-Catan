---
name: android-node-host
description: Use when a Node.js app (game server, LAN tool, kiosk) must run on an Android phone with Termux, often as a Wi-Fi hotspot with no internet — first-time setup, home-screen start/stop buttons, keeping it alive with the screen off, giving it a stable name (name.local) when the hotspot IP keeps changing, updating it from a ZIP, and troubleshooting Termux errors from a photo.
---

# Hosting a Node app on an Android phone (Termux)

Proven on an Android 10 phone hosting a 4-player game for 3 hours on battery, screen off.
Reference implementation in this repo: `termux/` (setup, start, stop scripts), `server/mdns.js`
(name.local responder), `docs/GAME_DAY.md` (user guide).

## First-time setup (needs home Wi-Fi; hotspot off)

1. **Termux from F-Droid, never the Play Store** (outdated). Install F-Droid from f-droid.org in Chrome ("allow install unknown apps"), then Termux. Same for add-ons (Termux:Widget).
2. `pkg upgrade` first — **not just `pkg update`**. A partial upgrade gives `CANNOT LINK EXECUTABLE "node": cannot locate symbol`. Then `pkg install nodejs-lts unzip`. If mirrors fail: check there's internet (a hotspot with no SIM has none), else `termux-change-repo`.
3. `termux-setup-storage` → Allow (so `~/storage/downloads` works). "Permission denied" on Downloads later = run it again or Settings > Apps > Termux > Permissions > Storage.
4. Get the code: download the repo ZIP in Chrome, then `cd ~` and `unzip ~/storage/downloads/<Name>*.zip` (the `*` survives Chrome's `Name (5).zip` renames). **Never run the app from `~/storage/...`** (shared storage can't run programs); unzip into `~`.
5. `npm ci` **needs internet** — do it before turning the hotspot on.
6. Keep it alive: Settings > Apps > Termux > Battery: Unrestricted; `termux-wake-lock` (the start script does it); hotspot "turn off automatically": off.

## One-tap start/stop (Termux:Widget)

- Scripts in `~/.shortcuts/` (foreground) and `~/.shortcuts/tasks/` (background) appear in the widget. A setup script copies them there and stores config (app folder, PIN) in `~/.app/`.
- **Settings > Apps > Termux > Advanced > Display over other apps: Allow**, or the widget only shows "Termux requires Display over other apps permission".
- Start script: wake lock → `cd` app folder → write `$$` to a pid file → `exec node server/index.js`. **Open the browser only after the server answers** (poll `/health` once a second); opening too early makes Chrome save an offline copy (see below). Stop script: `kill $(cat pidfile)`, `termux-wake-unlock`.
- Test the scripts on Linux with a fake `termux-open-url` on PATH; skip those tests on Windows (no bash).

## The hotspot address changes every restart

Android gives the phone a new 192.168.43.x address on every hotspot or phone restart, so bookmarks break and browsers lose saved logins (storage is per address). Fix: answer **multicast DNS** for `name.local` from Node (`node:dgram`, UDP 5353, group 224.0.0.251; answer A queries for the name with the address on the asker's subnet; re-announce when addresses change). iPhones resolve `.local` with no internet. Users bookmark `http://name.local:3000` (port 80 needs root). Keep showing the raw IP as a fallback. Make it switchable off (e.g. `MDNS_NAME=off`) for tunnel/online use.

## Chrome on the phone: stale "Offline" pages

If Chrome thinks there's no internet it may show a **saved offline copy** of a page (address bar says "Offline"; buttons dead; old data). Causes: the page was opened before the server was up and someone tapped "Download page later". Fix: Chrome ⋮ > Downloads → delete the saved pages; open `http://127.0.0.1:PORT/...` (a different address than the saved `localhost` copy). Prevention: the start script waits for the server and opens `127.0.0.1`.

## Updating to a new version

Clean up **before** downloading (cleanup after download deletes the new ZIP): stop the app; `rm -rf ~/<app-folder>`; `rm -f ~/storage/downloads/<Name>*.zip`; download in Chrome; `unzip ~/storage/downloads/<Name>*.zip`; `npm ci` (Wi-Fi); rerun the setup script so the buttons point at the new folder. Keep the previous folder as a fallback; switching back = run its setup script.

## Reading a Termux photo

- `command not found` after a line break: the command was split across lines.
- `cd: too many arguments`: two commands typed on one line.
- `Permission denied` on a `.zip`: the path was run as a command (missing `unzip `).
- `ENOENT ... package.json`: not in the app folder (`cd` first; after a reboot Termux starts in `~`).
- `ERR_MODULE_NOT_FOUND` for a package: `npm ci` didn't run or had no internet.
- Ctrl+C doesn't release the wake lock (that's normal): `termux-wake-unlock`.
