#!/data/data/com.termux/files/usr/bin/bash
# "Start Catan" home-screen shortcut (Termux:Widget). Installed by termux/setup.sh.
# Keeps the phone awake, starts the game server, and opens the admin page in Chrome.
CONF="$HOME/.catan"
PORT="${PORT:-3000}"
GAME_DIR="$(cat "$CONF/game-dir" 2>/dev/null)"
PIN="$(cat "$CONF/pin" 2>/dev/null)"
PIDFILE="$CONF/server.pid"
# 127.0.0.1 rather than localhost: Chrome may hold a stale offline copy of the localhost page
# (saved via "Download page later") and show it instead of asking the server.
open_admin() { command -v termux-open-url >/dev/null && termux-open-url "http://127.0.0.1:$PORT/admin"; }

command -v termux-wake-lock >/dev/null && termux-wake-lock
if [ -f "$PIDFILE" ] && kill -0 "$(cat "$PIDFILE")" 2>/dev/null; then
  echo "Catan is already running."
  open_admin
  exit 0
fi
if [ ! -f "$GAME_DIR/server/index.js" ]; then
  echo "Can't find the game folder ($GAME_DIR)."
  echo "Run this once from the game folder:  bash termux/setup.sh"
  read -r -p "Press Enter to close."
  exit 1
fi
cd "$GAME_DIR" || exit 1
echo $$ > "$PIDFILE"
# Open the admin page only once the server answers: on the Pixel 2 it can take several
# seconds to start, and opening Chrome too early shows a stale offline copy of the page.
(
  for _ in $(seq 1 60); do
    node -e "fetch('http://127.0.0.1:$PORT/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))" 2>/dev/null && break
    sleep 1
  done
  open_admin
) &
echo "Starting Catan. To stop: tap Stop Catan on the home screen, or press Ctrl+C here."
ADMIN_PIN="$PIN" PORT="$PORT" exec node server/index.js
