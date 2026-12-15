---
name: device-setup-instructions
description: Use when writing step-by-step instructions for a semi-technical person to install, update, or run something on a phone (Android/Termux, iPhone) or a PC (Windows Command Prompt, Mac Terminal) — setup guides, update steps, test steps, troubleshooting replies to a screenshot. Prevents the common failures: split or merged commands, file names with spaces, cleanup that deletes the new download, nested ZIP folders, wrong shell.
---

# Writing device setup instructions

The person follows numbered steps well and sends photos of errors. What goes wrong is almost
never understanding; it's typing and platform quirks. Write so a mistyped step is unlikely and
obvious.

## Rules

1. **One command per line, in its own code block, and say "press Enter after each".** Never put two commands on one line (`cd ~ unzip ...` → "too many arguments") and never let one wrap into two.
2. **Order matters: cleanup before download.** A `rm`/`del` of old ZIPs run after downloading deletes the new one. Label it "do this before downloading", and say "don't run it again after".
3. **No exact file names that the browser may change.** Downloads get renamed `Name (1).zip`, `Name (5).zip`. Use a wildcard: `unzip ~/storage/downloads/Name*.zip`. Avoid instructions that need quotes and spaces on a phone keyboard.
4. **Say where every symbol is** on a phone keyboard when it matters (`*` is under ?123 then =\<; Ctrl is on Termux's extra-keys row).
5. **After each stage, a check with the expected output:** "`dir package.json` should show the file", "it should end with `# fail 0`", "the lobby should say Game version X". Then: "if it shows anything else, send a photo."
6. **Say which network each step needs.** Installs (`pkg`, `npm ci`) need internet; a phone hotspot with no SIM has none. Running the app may need the hotspot instead.
7. **Fallbacks are part of the steps:** how to go back to the previous version; what to do if a name like `name.local` doesn't open (use the IP shown on the page).
8. **Keep the person's existing setup safe:** test builds go in a separate folder and are started by hand, so the production one-tap button keeps working.

## Platform notes

- **Windows:** use **Command Prompt**, not PowerShell (PowerShell may block `npm` scripts). Right-click **Extract All** creates `Name\Name\` (folder inside a folder); prefer `tar -xf Name.zip` (built into Windows 10/11), or tell them to `cd` one level deeper. Environment variables: `set NAME=value` on its own line, no spaces around `=`, no quotes. Firewall prompt: allow on **Private networks** if phones must reach the PC. Ctrl+C then `Y` to stop.
- **Mac:** Terminal; `NAME=value command` on one line; `caffeinate -i` to stay awake.
- **Android/Termux:** see the `android-node-host` skill (pkg upgrade, storage permission, F-Droid, widget permissions).
- **iPhone:** Safari only; bookmark the page (Share > Add Bookmark), **not** Add to Home Screen (separate storage, loses saved logins); Auto-Lock Never and Low Power Mode off during long sessions; airplane mode then Wi-Fi on for an offline hotspot.

## Answering a screenshot of an error

Read the exact command they typed (shown before the error) before guessing. Most errors are: split/merged lines, a missing character (`*`, `$`, a space after `unzip`), wrong folder, or a step done out of order. Quote the one-line fix, explain the cause in one sentence, and give the next step.
