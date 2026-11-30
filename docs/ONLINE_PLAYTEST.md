# Online playtest (Phase 6)

Play with people in other cities: the game runs on your Mac, and a free Cloudflare
"quick tunnel" gives it a temporary `https://….trycloudflare.com` link that works from anywhere.
Nothing to sign up for. The link changes every time you start the tunnel.

## One-time setup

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

## Each game night
Use the stable build: download the ZIP of `claude/stable-2026-11-30b` from GitHub, unzip it in Downloads, and run `npm ci` in it once.

### 1. Start the game server (Terminal window 1)
Pick a 6-digit host PIN (the admin page is reachable through the link, so don't use 1234):
```
cd ~/Downloads/Koch-Catan-claude-stable-2026-11-30b
ADMIN_PIN=482913 caffeinate -i npm start
```

### 2. Start the tunnel (Terminal window 2)
Press **⌘N** for a second Terminal window, then:
```
cloudflared tunnel --url http://localhost:3000
```
After a few seconds it prints a box with a link like:
```
https://maple-river-tiger-plaza.trycloudflare.com
```
That is the join link. Keep **both** windows open all game.

### 3. (Optional) Show the link on the admin page
So the admin page shows the tunnel link in big text: in window 1 press **Control + C**, then restart with the link:
```
PUBLIC_URL=https://maple-river-tiger-plaza.trycloudflare.com ADMIN_PIN=482913 caffeinate -i npm start
```
(The game in progress is saved, so restarting is safe.)

### 4. Host and join
- On the Mac, open **http://localhost:3000/admin** and enter your PIN.
- Text the **https link** to everyone. They open it in **Safari** (not "Add to Home Screen"), type their name, tap **Join**, and pick a color.
- You can join from your own phone with the same link.
- On the admin page: set VP to win, check the seat order, tap **Start game**.

### 5. Afterwards
- Stop the tunnel (window 2) and the server (window 1) with **Control + C**.
- The link stops working once the tunnel stops. Next time you get a new link.

## Keep it running smoothly
- Keep the Mac **plugged in** and **awake** (the `caffeinate` in the start command handles sleep; don't close the lid).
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
