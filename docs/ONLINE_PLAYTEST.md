# Online playtest (Phase 6)

Play with people in other cities: the game runs on your computer, and a free Cloudflare
"quick tunnel" gives it a temporary `https://….trycloudflare.com` link that works from anywhere.
Nothing to sign up for. The link changes every time you start the tunnel.

**Windows PC:** the next section. **Mac:** skip to "Mac: one-time setup".

## Windows PC

### One-time setup (about 15 minutes)
1. **Node.js:** go to **nodejs.org**, download the **LTS** "Windows Installer (.msi)", run it, and click Next through the defaults.
2. **cloudflared (the tunnel tool, only for online games):** open **Command Prompt** (Start menu, type `cmd`, press Enter) and run:
   ```
   winget install --id Cloudflare.cloudflared
   ```
   Accept the prompts. Without winget: from **github.com/cloudflare/cloudflared/releases/latest** download `cloudflared-windows-amd64.msi` and run it.
3. **Close Command Prompt and open a new one** (so it sees the new programs), then check: `node -v` (v22 or newer) and `cloudflared --version`.
4. **Keep the PC awake during games:** Settings > System > **Power** (Windows 11: Power & battery > Screen and sleep; Windows 10: Power & sleep): **When plugged in, put my device to sleep after: Never.**
5. Pick a 6-digit host PIN (for online games the admin page is reachable through the link, so don't use 1234).

### Get the game (and each time you update)
1. In Command Prompt, clear the old copy first (it's fine if these say "cannot find"):
   ```
   cd %USERPROFILE%\Downloads
   rmdir /s /q Koch-Catan-main
   del Koch-Catan-main*.zip
   ```
2. In your browser, on GitHub: **Code > Download ZIP** (`main`). Wait until it finishes.
3. Back in Command Prompt:
   ```
   tar -xf Koch-Catan-main.zip
   cd Koch-Catan-main
   dir package.json
   npm ci
   npm test
   ```
   `tar` (built into Windows 10 and 11) extracts without the folder-inside-a-folder that right-click **Extract All** makes. If you used Extract All, `cd` one level deeper. `npm test` ends with `# fail 0` (the Pixel-script tests are skipped on Windows).

### Play at home (everyone on your Wi-Fi, no tunnel)
```
cd %USERPROFILE%\Downloads\Koch-Catan-main
set ADMIN_PIN=482913
npm start
```
If Windows Firewall asks about Node.js, tick **Private networks** and **Allow** (phones need to reach the PC). Open **http://localhost:3000/admin**; phones open the link shown there (`http://catan.local:3000/`, or the IP under it). Solo with computer players: **http://localhost:3000/?pass**.

### Each online game night (everyone at home)
1. Plug the PC in.
2. **Command Prompt window 1 (the tunnel):**
   ```
   cloudflared tunnel --url http://localhost:3000
   ```
   After a few seconds it prints a link like `https://maple-river-tiger-plaza.trycloudflare.com`. Copy it (select it with the mouse and press **Ctrl+C**, or right-click > Copy).
3. **Command Prompt window 2 (the game):** one line at a time, with your own link (right-click pastes) and PIN. No spaces around the `=`, no quotes:
   ```
   cd %USERPROFILE%\Downloads\Koch-Catan-main
   set PUBLIC_URL=https://maple-river-tiger-plaza.trycloudflare.com
   set MDNS_NAME=off
   set ADMIN_PIN=482913
   npm start
   ```
4. Open **http://localhost:3000/admin** in your browser and enter your PIN. The big join link must be the `trycloudflare.com` link.
5. Text that link. Everyone opens it in **Safari** (not "Add to Home Screen"), types a name, taps **Join**, and picks a color. Then set the rules and tap **Start game** on the admin page.
6. Keep **both** windows open all game. Afterwards, press **Ctrl+C** in each (answer `Y` if it asks "Terminate batch job?").

## Mac: one-time setup

### 1. Check your Mac's chip
Apple menu  → **About This Mac**. It says **Chip: Apple M…** (Apple Silicon) or **Processor: Intel**.

### 2. Install `cloudflared` (the tunnel tool)
Easiest, with Homebrew:
1. If you don't have Homebrew: go to **brew.sh**, copy the install command shown there, paste it into Terminal, press Return, and follow the prompts (it asks for your Mac password; typing shows nothing, that's normal).
2. Then:
   ```
   brew install cloudflared
   ```

Without Homebrew: in Safari go to **github.com/cloudflare/cloudflared/releases/latest**, download
`cloudflared-darwin-arm64.tgz` (Apple chip) or `cloudflared-darwin-amd64.tgz` (Intel), double-click it in
Downloads to unpack, then in Terminal:
```
sudo mv ~/Downloads/cloudflared /usr/local/bin/
```

Check it worked:
```
cloudflared --version
```

## Mac: each game night
Use the stable build: download the ZIP of `main` from GitHub, unzip it in Downloads, and run `npm ci` in it once.

### 1. Start the tunnel (Terminal window 1)
```
cloudflared tunnel --url http://localhost:3000
```
After a few seconds it prints a box with a link like:
```
https://maple-river-tiger-plaza.trycloudflare.com
```
That is the join link. Copy it. (The tunnel can start before the game; it connects once the game is running.)

### 2. Start the game with the link (Terminal window 2)
Press **⌘N** for a second Terminal window. Pick a 6-digit host PIN (the admin page is reachable through the link, so don't use 1234), and put your link after `PUBLIC_URL=`:
```
cd ~/Downloads/Koch-Catan-main
PUBLIC_URL=https://maple-river-tiger-plaza.trycloudflare.com MDNS_NAME=off ADMIN_PIN=482913 caffeinate -i npm start
```
`PUBLIC_URL` makes the admin page show the tunnel link as the join link. `MDNS_NAME=off` turns off catan.local, which only works on the Pixel's hotspot, not for people in other homes. Keep **both** windows open all game.

### 3. Check the admin page
The big join link on the admin page must be the `trycloudflare.com` link. If it shows `catan.local` or a `192.168…` address, stop window 2 with **Control + C** and start it again with `PUBLIC_URL=` as above (the game is saved, so restarting is safe).

### 4. Host and join
- On the Mac, open **http://localhost:3000/admin** and enter your PIN.
- Text the **https link** to everyone. They open it in **Safari** (not "Add to Home Screen"), type their name, tap **Join**, and pick a color.
- You can join from your own phone with the same link.
- On the admin page: set VP to win, check the seat order, tap **Start game**.

### 5. Afterwards
- Stop the game (window 2) and the tunnel (window 1) with **Control + C**.
- The link stops working once the tunnel stops. Next time you get a new link.

## Keep it running smoothly
- Keep the computer **plugged in** and **awake**: on a Mac the `caffeinate` in the start command handles sleep (don't close the lid); on Windows set sleep to Never when plugged in (setup step 7).
- Everyone: phone **Auto-Lock** set to Never (or long) during the game; if a phone locks, the game reconnects when it's unlocked.
- Don't post the link publicly: anyone with it can open the lobby (they still can't join a running game or reach the admin page without the PIN).

## Troubleshooting
| What you see | What to do |
|---|---|
| `cloudflared` prints "failed to request quick tunnel" | Wait a minute and run it again. |
| Friends see "Reconnecting..." for a long time | Check both Terminal windows are still running and the Mac is awake and online. |
| The link stopped working | The tunnel was restarted or stopped. Start it again and text the new link. |
| "This page is out of date" banner | Tap **Reload**. |
| Someone's phone lost its seat (e.g. cleared Safari data) | They open the link, tap **I'm (name)**, and you tap **Approve** on the admin page. |

## What to write down during the playtest
- Bugs: what happened, on which device, and what you expected.
- Rule questions: these go into `docs/RULES.md` under "Open items".
- Anything slow or confusing.
