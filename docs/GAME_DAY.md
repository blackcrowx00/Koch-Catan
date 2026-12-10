# Game day on the Pixel

Once set up, a game takes two taps on the Pixel: **Hotspot** in Quick Settings, then **Start Catan** on the home screen. Everyone joins at **http://catan.local:3000** from a bookmark.

## One-time setup (home Wi-Fi on, hotspot off)

1. **Termux:Widget:** in F-Droid, search **Termux:Widget** and install it (it must come from F-Droid, like Termux).
2. **Game folder:** in Chrome on the Pixel, download the ZIP of the stable branch (`claude/stable-2026-12-10`), then in Termux:
   ```
   cd ~
   unzip ~/storage/downloads/*12-10.zip
   cd ~/*12-10
   npm ci
   bash termux/setup.sh
   ```
   It asks for an admin PIN (4 to 8 digits) and installs two shortcuts. Run `bash termux/setup.sh` again whenever you download a new build, so the shortcuts use the new folder. To change the PIN: `CATAN_PIN=123456 bash termux/setup.sh`.
3. **Widget:** long-press an empty spot on the home screen > **Widgets** > **Termux:Widget**, and drag it onto the home screen. It lists **Start Catan** and **Stop Catan**.
4. **Permission:** Settings > Apps > Termux > Advanced > **Display over other apps**: Allow. Without it, tapping Start Catan shows "Termux requires Display over other apps permission" and nothing starts. ("Stop Catan" shows as "tasks/Stop Catan" because it runs in the background.)
5. **Each iPhone, once:** on the hotspot, open **http://catan.local:3000** in Safari and bookmark it (Share > Add Bookmark). Not Add to Home Screen.

## Game day

1. Pixel: swipe down, tap **Hotspot** (Android doesn't let apps turn it on). Plug in the power bank.
2. Pixel: tap **Start Catan**. A Termux window shows the server starting, and Chrome opens the admin page (enter the PIN the first time; Chrome remembers it).
3. Everyone: join **CatanGame** Wi-Fi, open the bookmark, tap Join.
4. Admin page: pick the map and rules, then **Start game**.
5. Done playing: tap **Stop Catan** (the game is saved after every move; Start Catan resumes it).

Tapping **Start Catan** while the game is running just opens the admin page again.

If Chrome's address bar says **Offline** on the admin page, it's showing an old saved copy, and no buttons work (it may even show players from an earlier session). Fix: Chrome ⋮ > **Downloads**, delete any saved "Game host" or localhost pages, then open `http://127.0.0.1:3000/admin`. If Chrome ever says "You're offline", tap reload; never tap "Download page later". Builds from stable-2026-12-02 wait for the server before opening Chrome, and from stable-2026-12-10 they open the 127.0.0.1 address, which Chrome has no saved copy of.

## If catan.local doesn't open

Android may block the name announcements on some phones. Then:
- The admin page shows the IP address under the big link ("If that doesn't open on a phone, use http://192.168.43.xx:3000/").
- The first person to join can AirDrop the page to everyone else: in Safari, Share > AirDrop (works on a plane with no internet).
- The IP address changes whenever the hotspot or the Pixel restarts, so don't restart mid-game.

## What the shortcuts do

- **Start Catan** (`termux/start-catan.sh`): `termux-wake-lock` so Android doesn't put the server to sleep, then starts the server from the game folder with your PIN, and opens `http://127.0.0.1:3000/admin` in Chrome.
- **Stop Catan** (`termux/stop-catan.sh`): stops the server and releases the wake lock.
- Settings live in `~/.catan/` on the Pixel (game folder, PIN, and the running server's process number).
