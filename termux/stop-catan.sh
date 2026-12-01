#!/data/data/com.termux/files/usr/bin/bash
# "Stop Catan" home-screen shortcut (Termux:Widget, runs in the background).
# Stops the game server (the game is saved after every move) and lets the phone sleep.
PIDFILE="$HOME/.catan/server.pid"
if [ -f "$PIDFILE" ] && kill -0 "$(cat "$PIDFILE")" 2>/dev/null; then
  kill "$(cat "$PIDFILE")"
  echo "Catan stopped. The game is saved."
else
  echo "Catan wasn't running."
fi
rm -f "$PIDFILE"
command -v termux-wake-unlock >/dev/null && termux-wake-unlock
exit 0
