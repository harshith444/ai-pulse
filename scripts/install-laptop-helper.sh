#!/bin/bash
# Installs (or removes) the optional Mac background helper. See "Laptop helper" in README.md.
#   bash scripts/install-laptop-helper.sh            install or update
#   bash scripts/install-laptop-helper.sh --remove   stop it and delete its clone
set -e
LABEL="com.pulse.laptop-refresh"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
CLONE="$HOME/.pulse/ai-pulse"
DOMAIN="gui/$(id -u)"

[ "$(uname)" = "Darwin" ] || { echo "This helper is for macOS only."; exit 1; }

if [ "$1" = "--remove" ]; then
  launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null || true
  rm -f "$PLIST" "$HOME/.pulse-refresh-last"
  rm -rf "$CLONE"
  echo "Removed. The website keeps updating from GitHub."
  exit 0
fi

for tool in git gh python3 claude; do
  command -v "$tool" >/dev/null || { echo "Missing: $tool. See README.md for what to install."; exit 1; }
done
gh auth status >/dev/null 2>&1 || { echo "Run this first: gh auth login"; exit 1; }

URL="$(git -C "$(dirname "$0")/.." remote get-url origin)"

# stop a running copy before touching its clone
launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null || true
sleep 1
rmdir /tmp/pulse-refresh.lock 2>/dev/null || true

if [ -d "$CLONE/.git" ]; then
  git -C "$CLONE" remote set-url origin "$URL"
  git -C "$CLONE" fetch -q origin main
  git -C "$CLONE" reset -q --hard origin/main
  git -C "$CLONE" clean -fdq public/data pipeline
else
  mkdir -p "$(dirname "$CLONE")"
  git clone -q "$URL" "$CLONE"
fi
# commit with GitHub's private address, so your real email is never published
git -C "$CLONE" config user.name "$(gh api user --jq '.name // .login')"
git -C "$CLONE" config user.email "$(gh api user --jq '"\(.id)+\(.login)@users.noreply.github.com"')"

mkdir -p "$(dirname "$PLIST")" "$HOME/Library/Logs"
cat > "$PLIST" <<PLIST_END
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key>
  <array><string>/bin/bash</string><string>$CLONE/scripts/laptop-refresh.sh</string></array>
  <key>RunAtLoad</key><true/>
  <key>StartInterval</key><integer>1800</integer>
  <key>StandardOutPath</key><string>$HOME/Library/Logs/pulse-refresh.log</string>
  <key>StandardErrorPath</key><string>$HOME/Library/Logs/pulse-refresh.log</string>
  <key>LowPriorityIO</key><true/>
  <key>Nice</key><integer>10</integer>
</dict>
</plist>
PLIST_END
plutil -lint -s "$PLIST"
launchctl bootstrap "$DOMAIN" "$PLIST"
echo "Installed. The first refresh starts in about 5 minutes. Log: ~/Library/Logs/pulse-refresh.log"
