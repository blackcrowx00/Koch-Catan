#!/data/data/com.termux/files/usr/bin/bash
# One-time setup on the host phone: "Start Catan", "Stop Catan" and "Update Catan" home-screen shortcuts
# (needs the Termux:Widget app from F-Droid). Run it from the game folder:
#   bash termux/setup.sh
# Run it again after downloading a build by hand, so the shortcuts use the new folder (Update Catan does it for you).
# To change the admin PIN: CATAN_PIN=123456 bash termux/setup.sh
set -e
GAME_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CONF="$HOME/.catan"
mkdir -p "$CONF" "$HOME/.shortcuts/tasks"
chmod 700 "$HOME/.shortcuts"
echo "$GAME_DIR" > "$CONF/game-dir"

PIN="${CATAN_PIN:-}"
if [ -z "$PIN" ] && [ -f "$CONF/pin" ]; then
  PIN="$(cat "$CONF/pin")"
  echo "Keeping your admin PIN ($PIN)."
fi
until [[ "$PIN" =~ ^[0-9]{4,8}$ ]]; do
  [ -n "$PIN" ] && echo "The PIN must be 4 to 8 digits."
  read -r -p "Pick an admin PIN (4 to 8 digits): " PIN
done
echo "$PIN" > "$CONF/pin"
chmod 600 "$CONF/pin"

cp "$GAME_DIR/termux/start-catan.sh" "$HOME/.shortcuts/Start Catan"
cp "$GAME_DIR/termux/stop-catan.sh" "$HOME/.shortcuts/tasks/Stop Catan"
cp "$GAME_DIR/termux/update-catan.sh" "$HOME/.shortcuts/Update Catan"
chmod 700 "$HOME/.shortcuts/Update Catan" "$HOME/.shortcuts/Start Catan" "$HOME/.shortcuts/tasks/Stop Catan"

echo
echo "Done. Game folder: $GAME_DIR"
echo "Admin PIN: $PIN"
echo "Next: long-press the home screen > Widgets > Termux:Widget, and place it."
echo "It lists Start Catan, Stop Catan and Update Catan. If one is missing, tap the widget's refresh arrow."
