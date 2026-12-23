#!/data/data/com.termux/files/usr/bin/bash
# "Update Catan" home-screen shortcut (Termux:Widget). Installed by termux/setup.sh.
# Gets the newest build from GitHub, checks that it starts, then switches to it. Your PIN and saved
# game come along. Until the new build is ready, the current one isn't touched.
# To get the button without a ZIP, download this file and run it (docs/GAME_DAY.md).
CONF="$HOME/.catan"
URL="${CATAN_URL:-https://codeload.github.com/blackcrowx00/Koch-Catan/tar.gz/refs/heads/main}"
PORT_TEST="${CATAN_TEST_PORT:-3999}"
WORK="$CONF/update-$$" # one folder per run, so two runs can never mix
LOCK="$CONF/updating"  # holds the process number of the update that is running
MARK=".installed-by-update" # only folders with this file are ever cleaned up
PIDFILE="$CONF/server.pid"

version_of() { sed -n "s/^export const VERSION = '\([0-9.-]*\)'.*/\1/p" "$1/shared/version.js" 2>/dev/null; }
is_alive() { [ -n "$1" ] && kill -0 "$1" 2>/dev/null && grep -qa "$2" "/proc/$1/cmdline" 2>/dev/null; }
# After a restart, another program can have the server's old number, so look at what it is too.
running() { is_alive "$(cat "$PIDFILE" 2>/dev/null)" "server/index.js"; }
close() {
  rm -rf "$WORK" "$LOCK"
  running || { command -v termux-wake-unlock >/dev/null && termux-wake-unlock; }
  read -r -p "Press Enter to close."
  exit "$1"
}
fail() {
  echo
  echo "Not updated: $1"
  echo "You still have version ${OLD:-from before}, with your saved game."
  [ -n "$STOPPED" ] && echo "The game was stopped. Tap Start Catan to keep playing."
  close 1
}

# Everything is in one function, so bash has read the whole script before setup replaces this file.
main() {
  mkdir -p "$CONF"
  if ! mkdir "$LOCK" 2>/dev/null; then
    [ -s "$LOCK/pid" ] || sleep 1 # it may have started this instant
    if is_alive "$(cat "$LOCK/pid" 2>/dev/null)" "bash"; then
      echo "Catan is already updating in another window. Let that one finish."
      read -r -p "Press Enter to close."
      exit 0
    fi
    rm -rf "$LOCK" # left by a window that was closed
    mkdir "$LOCK" 2>/dev/null || { echo "Couldn't start. Is the phone full?"; read -r -p "Press Enter to close."; exit 1; }
  fi
  echo $$ > "$LOCK/pid"
  rm -rf "$CONF"/update-* # left by a window that was closed
  command -v termux-wake-lock >/dev/null && termux-wake-lock
  OLD_DIR="$(cat "$CONF/game-dir" 2>/dev/null)"
  OLD="$(version_of "$OLD_DIR")"
  echo "Your version: ${OLD:-unknown}"
  echo "1 of 4: Getting the newest version..."
  mkdir -p "$WORK/new" || fail "the phone couldn't make a folder. Is it full?"
  node -e "
    fetch(process.argv[1], { signal: AbortSignal.timeout(120000) })
      .then(async (r) => { if (!r.ok) throw r.status; require('fs').writeFileSync(process.argv[2], Buffer.from(await r.arrayBuffer())); })
      .catch(() => process.exit(1));" "$URL" "$WORK/new.tar.gz" || fail "couldn't reach GitHub. Is home Wi-Fi on, and the hotspot off? (Or the phone is full.)"
  tar -xzf "$WORK/new.tar.gz" -C "$WORK/new" --strip-components=1 2>/dev/null || fail "the download was cut off, or the phone is full. Try again."
  NEW="$(version_of "$WORK/new")"
  [[ "$NEW" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}\.[0-9]+$ && -f "$WORK/new/server/index.js" ]] || fail "the download doesn't look like the game."
  if [ "$NEW" = "$OLD" ] && [ -d "$OLD_DIR/node_modules/ws" ]; then
    echo
    echo "You already have the newest version ($OLD)."
    close 0
  fi

  echo "2 of 4: Installing $NEW..."
  NPM="$(command -v npm)"
  RUN=()
  head -n 1 "$NPM" 2>/dev/null | grep -q node && RUN=(node) # npm's own first line may not work from the home screen
  (cd "$WORK/new" && "${RUN[@]}" "$NPM" ci --omit=dev --no-audit --no-fund >"$WORK/npm.log" 2>&1) && [ -d "$WORK/new/node_modules/ws" ] ||
    fail "the install didn't finish. Check the Wi-Fi, or the phone is full. Then try again."

  echo "3 of 4: Checking that it starts..."
  PORT="$PORT_TEST" SAVE_DIR="$WORK/test-saves" MDNS_NAME=off ADMIN_PIN=0000 node "$WORK/new/server/index.js" >"$WORK/test.log" 2>&1 &
  TEST_PID=$!
  UP=
  for _ in $(seq 1 60); do
    kill -0 "$TEST_PID" 2>/dev/null || break
    node -e "fetch('http://127.0.0.1:$PORT_TEST/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))" 2>/dev/null && { UP=1; break; }
    sleep 1
  done
  kill -0 "$TEST_PID" 2>/dev/null || UP= # something else answered on that port
  kill "$TEST_PID" 2>/dev/null
  wait "$TEST_PID" 2>/dev/null
  [ -n "$UP" ] || fail "the new version didn't start. Tell Claude about this one."

  echo "4 of 4: Switching over..."
  if running; then
    kill "$(cat "$PIDFILE")"
    for _ in $(seq 1 20); do running || break; sleep 0.5; done
    running && fail "the game wouldn't stop. Tap Stop Catan, then try again."
    rm -f "$PIDFILE"
    STOPPED=1
    echo "Stopped the game. It's saved."
  fi
  KEPT="No saved game was found to bring along."
  if [ -n "$OLD_DIR" ] && [ -d "$OLD_DIR/saves" ]; then
    cp -R "$OLD_DIR/saves" "$WORK/new/saves" || fail "couldn't copy your saved game. Is the phone full?"
    KEPT="Your saved game came along."
  fi
  touch "$WORK/new/$MARK"
  DIR="$HOME/Catan-$NEW"
  N=2
  while [ -e "$DIR" ]; do DIR="$HOME/Catan-$NEW-$N"; N=$((N + 1)); done
  mv "$WORK/new" "$DIR" || fail "couldn't put the new version in place."
  # Without a PIN yet (a first install), setup asks for one.
  bash "$DIR/termux/setup.sh" || {
    rm -rf "$DIR" # first, so there is room to write
    echo "$OLD_DIR" > "$CONF/game-dir"
    fail "couldn't set up the buttons."
  }
  # Keep the version you had, in case you want to go back. Clear out older ones this button installed,
  # but never one with a newer saved game than the one that came along.
  for OLDER in "$HOME"/Catan-*; do
    [ "$OLDER" != "$DIR" ] && [ "$OLDER" != "$OLD_DIR" ] && [ -f "$OLDER/$MARK" ] || continue
    [ "$OLDER/saves/state.json" -nt "$OLD_DIR/saves/state.json" ] && continue
    rm -rf "$OLDER"
  done

  echo
  echo "Updated to $NEW. $KEPT"
  echo "Tap Start Catan to play, then reload the page on every phone."
  close 0
}
main
