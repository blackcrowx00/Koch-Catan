# Game day on the Pixel

Once set up, a game takes two taps on the Pixel: **Hotspot** in Quick Settings, then **Start Catan** on the home screen. Everyone joins at **http://catan.local:3000** from a bookmark.

## One-time setup (home Wi-Fi on, hotspot off)

1. **Termux:Widget:** in F-Droid, search **Termux:Widget** and install it (it must come from F-Droid, like Termux).
2. **Game folder:** in Chrome on the Pixel, open the repo on GitHub and tap **Code > Download ZIP** (`main`, the default branch). Then in Termux, one line at a time:
   ```
   cd ~
   unzip ~/storage/downloads/Koch-Catan-main*.zip
   cd ~/Koch-Catan-main
   npm ci
   bash termux/setup.sh
   ```
   It asks for an admin PIN (4 to 8 digits) and installs three shortcuts. Run `bash termux/setup.sh` again whenever you download a new build, so the shortcuts use the new folder. To change the PIN: `CATAN_PIN=123456 bash termux/setup.sh`.
3. **Widget:** long-press an empty spot on the home screen > **Widgets** > **Termux:Widget**, and drag it onto the home screen. It lists **Start Catan**, **Stop Catan** and **Update Catan**.
4. **Permission:** Settings > Apps > Termux > Advanced > **Display over other apps**: Allow. Without it, tapping Start Catan shows "Termux requires Display over other apps permission" and nothing starts. ("Stop Catan" shows as "tasks/Stop Catan" because it runs in the background.)
5. **Each iPhone, once:** on the hotspot, open **http://catan.local:3000** in Safari and bookmark it (Share > Add Bookmark). Not Add to Home Screen.

## Game day

1. Pixel: swipe down, tap **Hotspot** (Android doesn't let apps turn it on). Plug in the power bank.
2. Pixel: tap **Start Catan**. A Termux window shows the server starting, and Chrome opens the admin page (enter the PIN the first time; Chrome remembers it).
3. Everyone: join **CatanGame** Wi-Fi, open the bookmark, tap Join. This is the main lobby: chat and vote for a game (Catan for 3-4, Leadville-opoly for 2-4).
4. Admin page: tap **Kocher Catan** to open it on every phone. Then pick the map, check the family rules (✓ Pot rule, ✓ City walls) and the **Look** (theme), then **Start game**. During the game, tap another player's name at the top to chat privately.
5. Done playing: tap **Stop Catan** (the game is saved after every move; Start Catan resumes it).

Tapping **Start Catan** while the game is running just opens the admin page again.

If Chrome's address bar says **Offline** on the admin page, it's showing an old saved copy, and no buttons work (it may even show players from an earlier session). Fix: Chrome ⋮ > **Downloads**, delete any saved "Game host" or localhost pages, then open `http://127.0.0.1:3000/admin`. If Chrome ever says "You're offline", tap reload; never tap "Download page later". Builds from stable-2026-12-02 wait for the server before opening Chrome, and from stable-2026-12-10 they open the 127.0.0.1 address, which Chrome has no saved copy of.

## Updating to a new build

**With the button** (Pixel builds from 2026-12-23.3 on): home Wi-Fi on, hotspot off, tap **Update Catan**, and leave the window open until it says "Updated to ..." or "You already have the newest version". Then hotspot on, tap **Start Catan**, and reload the page on every phone. Your PIN and saved game come along. If anything goes wrong it says why, and the version you had still works.

Not on the widget? Tap the widget's refresh arrow.

**To get the button the first time** (no ZIP needed): home Wi-Fi on, hotspot off. Open this page in Chrome on the Pixel, copy this line, paste it into Termux (long-press > Paste), and press Enter:

```
curl -fL https://raw.githubusercontent.com/blackcrowx00/Koch-Catan/main/termux/update-catan.sh -o u.sh && bash u.sh
```

When it says "Updated to ...", press Enter, then tap the widget's refresh arrow.

**To go back to the version you had:** tap **Stop Catan** first. In Termux, `ls ~` shows the folders: `Koch-Catan-main` is one you installed by hand, and `Catan-<version>` is from the button. Then, with that folder's name:

```
cd ~/Koch-Catan-main
bash termux/setup.sh
```

A game you played on the newer version stays in the newer version's folder; it doesn't come back with you. If you then play on the older version and update again, only the game from the older version is kept.

**By hand** (only if the button and the line above don't work):

Home Wi-Fi on, hotspot off. Clean up **before** downloading (the cleanup would delete a fresh download):
1. Tap **Stop Catan**.
2. In Termux: `rm -rf ~/Koch-Catan-main` and `rm -f ~/storage/downloads/*Catan-main*.zip` (this removes the old copy and its saved lobby; your PIN in `~/.catan/` stays).
3. Download the ZIP in Chrome (GitHub > **Code > Download ZIP**).
4. In Termux: `cd ~`, `unzip ~/storage/downloads/Koch-Catan-main*.zip`, `cd ~/Koch-Catan-main`, `npm ci`, `bash termux/setup.sh` ("Keeping your admin PIN"). The `*` matches the name even when Chrome saves it as `Koch-Catan-main (5).zip`; it needs only one main ZIP in Downloads, which step 2 makes sure of. Don't run step 2 again after downloading: it would delete the new ZIP.
5. Hotspot on, tap **Start Catan**; phones reload their bookmark and check the version in the lobby.

To go back to the frozen flight build (kept on the Pixel): `cd ~/*12-10` then `bash termux/setup.sh`, and tap **Start Catan**.

Termux typing tips: one command per line (press Enter after each); `*` is under **?123** then **=\<**; if a file isn't found, `ls ~/storage/downloads` shows the exact names; "Permission denied" on Downloads: run `termux-setup-storage` and tap Allow.

## If catan.local doesn't open

Android may block the name announcements on some phones. Then:
- The admin page shows the IP address under the big link ("If that doesn't open on a phone, use http://192.168.43.xx:3000/").
- The first person to join can AirDrop the page to everyone else: in Safari, Share > AirDrop (works on a plane with no internet).
- The IP address changes whenever the hotspot or the Pixel restarts, so don't restart mid-game.

## What the shortcuts do

- **Start Catan** (`termux/start-catan.sh`): `termux-wake-lock` so Android doesn't put the server to sleep, then starts the server from the game folder with your PIN, and opens `http://127.0.0.1:3000/admin` in Chrome.
- **Stop Catan** (`termux/stop-catan.sh`): stops the server and releases the wake lock.
- **Update Catan** (`termux/update-catan.sh`): downloads `main` from GitHub, installs it in a new folder (`~/Catan-<version>`), checks that it starts, then stops the game, copies the saves, and points the shortcuts at the new folder. It keeps the version you had and removes older ones that it installed itself. It needs the repo to stay public.
- Settings live in `~/.catan/` on the Pixel (game folder, PIN, and the running server's process number).
