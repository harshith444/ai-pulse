#!/bin/bash
# Pulse laptop refresh: runs in the background when the Mac is on.
# Waits 5 minutes after it starts, then (at most once every 3 hours):
#   1. fetches the news with your GitHub login (no rate limits),
#   2. asks your own Claude Code (subscription, not the paid API) to write simple-English notes
#      for the top 15 stories that don't have them yet, plus new daily bites,
#   3. pushes the edition; GitHub rebuilds the site. The cloud robot then reuses these notes for free.
# Claude is only allowed to Read and Write files (no shell, no web). Logs: ~/Library/Logs/pulse-refresh.log
# It only runs from its own clone in ~/.pulse/ai-pulse: macOS blocks background jobs from the Desktop folder,
# and each run resets that clone to match GitHub. Install or remove it with scripts/install-laptop-helper.sh

export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
# long-lived Claude Code token for unattended runs, kept in the macOS Keychain (made with: claude setup-token)
TOKEN="$(security find-generic-password -s pulse-claude-token -w 2>/dev/null)"
[ -n "$TOKEN" ] && export CLAUDE_CODE_OAUTH_TOKEN="$TOKEN"
REPO="$(cd "$(dirname "$0")/.." && pwd)"
STAMP="$HOME/.pulse-refresh-last"
LOCK="/tmp/pulse-refresh.lock"
WORK="$REPO/pipeline/.laptop"
MIN_GAP=$((3 * 3600))

log() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*"; }

# each run discards local changes, so never run inside a folder someone edits
case "$REPO" in "$HOME/.pulse/"*) ;; *) log "run scripts/install-laptop-helper.sh first; this only runs from ~/.pulse"; exit 1 ;; esac

mkdir "$LOCK" 2>/dev/null || { log "already running, skip"; exit 0; }
trap '[ -n "$WATCHDOG" ] && kill "$WATCHDOG" 2>/dev/null; rmdir "$LOCK" 2>/dev/null' EXIT

[ -z "$PULSE_NO_WAIT" ] && sleep 300                      # let the laptop settle after waking

last=$(cat "$STAMP" 2>/dev/null || echo 0)
now=$(date +%s)
if [ $((now - last)) -lt $MIN_GAP ] && [ -z "$PULSE_FORCE" ]; then log "refreshed recently, skip"; exit 0; fi
# any answer means online; api.github.com is no good here, it returns 403 when its hourly limit is used up
curl -s -o /dev/null --max-time 10 https://github.com || { log "offline, skip"; exit 0; }

# hard stop after 4 minutes, whatever happens
( sleep 240; log "time limit reached, stopping"; pkill -P $$ 2>/dev/null ) & WATCHDOG=$!

cd "$REPO" || exit 1
# start clean: an interrupted run can leave a half-written edition that would block every later update
git fetch -q origin main && git reset -q --hard origin/main && git clean -fdq public/data pipeline || { log "could not sync with GitHub"; exit 1; }

log "fetching news"
GITHUB_TOKEN="$(gh auth token 2>/dev/null)" ANTHROPIC_API_KEY= python3 pipeline/fetch.py >/dev/null 2>>"$WORK.err" || { log "fetch failed"; exit 1; }

mkdir -p "$WORK"
python3 pipeline/fetch.py --laptop-todo="$WORK"
if [ "$(python3 -c "import json;print(len(json.load(open('$WORK/todo.json'))))")" != "0" ]; then
  log "asking Claude for notes"
  date +%s > "$STAMP"   # count the attempt, so a failure is retried in 3 hours, not every 30 minutes
  (cd "$WORK" && claude -p "Read instructions.md and todo.json in this folder. Follow the instructions exactly and write the result as pure JSON to notes.json in this folder: {\"stories\": [...], \"bites\": [...]}. Do nothing else." \
      --model haiku --allowedTools "Read" "Write" --max-turns 8 >/dev/null 2>>"$WORK.err")
  if [ -s "$WORK/notes.json" ]; then
    python3 - "$WORK/notes.json" <<'PY'
import json, sys, datetime, pathlib
notes = json.loads(pathlib.Path(sys.argv[1]).read_text())
notes["date"] = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d")
pathlib.Path("pipeline/editorial.json").write_text(json.dumps(notes, ensure_ascii=False, indent=1))
PY
    python3 pipeline/fetch.py --reapply
  else
    log "Claude wrote no notes (logged out, or out of time). Nothing pushed. Check with: claude auth status"
    rm -rf "$WORK"
    exit 0
  fi
fi
rm -rf "$WORK"

date -u +%Y-%m-%dT%H:%M:%S+00:00 > pipeline/laptop_active.txt   # tells the cloud robot: no paid API needed
git add public/data pipeline/laptop_active.txt
for f in pipeline/editorial.json pipeline/bites_history.json; do [ -f "$f" ] && git add "$f"; done
if git diff --cached --quiet; then log "nothing new"; else
  git commit -qm "Laptop edition $(date -u +%F' '%H:%M)" && git pull -q --rebase && git push -q && log "pushed new edition"
fi
date +%s > "$STAMP"
