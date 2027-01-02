#!/usr/bin/env bash
# Puts the design boards on Cloudflare Pages, behind a password.
# usage: scripts/design/deploy.sh [--dry-run <folder>]
# Run build-data.mjs, ai-note.ts and shots.mjs first. Password: DESIGN_BOARD_PASSWORD in docs/design/.env
set -euo pipefail

WRANGLER_VERSION="4.173.1"
PROJECT="giants-strategy-flow"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
SOURCE="$ROOT/docs/design"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
BUNDLE="$WORK/bundle"
mkdir "$BUNDLE"

cp "$SOURCE"/{plan,system,flow,app}.html "$SOURCE"/{tokens,app,board}.css "$SOURCE"/{app,words,data,plans,plans-sim,notes}.js "$SOURCE"/logo*.svg "$BUNDLE/"
cp -R "$SOURCE/shots" "$BUNDLE/shots"
cp "$ROOT/scripts/design/_worker.js" "$BUNDLE/_worker.js"

if [ "${1:-}" = "--dry-run" ]; then
  mkdir -p "$2" && cp -R "$BUNDLE/." "$2/"
  echo "bundled to $2, not deployed"
  exit 0
fi

PASSWORD="$(sed -n 's/^DESIGN_BOARD_PASSWORD=//p' "$SOURCE/.env" 2>/dev/null | tail -1)"
[ "${#PASSWORD}" -ge 8 ] || { echo "error: DESIGN_BOARD_PASSWORD (8+ characters) missing in docs/design/.env" >&2; exit 1; }

export WRANGLER_HIDE_BANNER=true
wrangler() { (cd "$WORK" && npx --yes "wrangler@$WRANGLER_VERSION" "$@"); }
if ! wrangler pages project list | grep -q "│ $PROJECT "; then
  # --force: Pages, like the owner's other boards; without it wrangler turns to Workers
  wrangler pages project create "$PROJECT" --production-branch main --force
fi
printf '%s' "$PASSWORD" | wrangler pages secret put BOARD_PASSWORD --project-name "$PROJECT"
wrangler pages deploy "$BUNDLE" --project-name "$PROJECT" --branch main --commit-dirty=true

status() { curl -s -o /dev/null -m 20 -w '%{http_code}' "https://$PROJECT.pages.dev$1" || true; }
for path in /plan /system /flow /app /data.js /plans.js /shots/home-pc-ko.jpg; do
  # A new address takes a while to open everywhere
  for _ in $(seq 20); do
    code="$(status "$path")"
    case "$code" in 5* | 000 | 404) sleep 3 ;; *) break ;; esac
  done
  echo "lock: $path $code"
  [ "$code" = 401 ] || { echo "error: $path is not locked" >&2; exit 1; }
done
echo "https://$PROJECT.pages.dev"
