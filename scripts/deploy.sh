#!/usr/bin/env bash
# Update and restart the weather app on the home server (no Docker).
#
#   ./scripts/deploy.sh                    pull main, build, restart, check it's up
#   ./scripts/deploy.sh --install-systemd  also create a systemd service (run once, needs sudo)
#
# Reads settings from .env next to package.json (BETTER_AUTH_URL,
# BETTER_AUTH_SECRET, PGLITE_DATA_DIR, PORT). Restarts whichever way the app
# is already run: the systemd service "weather", the pm2 process "weather", or
# else a background process this script manages (pid in .weather.pid).
set -euo pipefail

# Everything runs inside main(), so bash has read the whole file before
# `git pull` can replace it.
main() {

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# QUORUM_SERVICE is the older name for WEATHER_SERVICE.
SERVICE="${WEATHER_SERVICE:-${QUORUM_SERVICE:-weather}}"
BRANCH="${WEATHER_BRANCH:-${QUORUM_BRANCH:-main}}"
cd "$APP_DIR"

say() { printf '\n==> %s\n' "$*"; }
die() { printf '\nERROR: %s\n' "$*" >&2; exit 1; }

# --- checks ------------------------------------------------------------------
has_service=false
if systemctl list-unit-files "$SERVICE.service" 2>/dev/null | grep -q "^$SERVICE.service"; then
  has_service=true
fi
if [ -f .env ]; then
  for key in BETTER_AUTH_URL BETTER_AUTH_SECRET PGLITE_DATA_DIR; do
    grep -Eq "^${key}=.+" .env || die "$key is not set in .env."
  done
  PORT="$(grep -E '^PORT=' .env | tail -1 | cut -d= -f2- || true)"
elif $has_service && [ "${1:-}" != "--install-systemd" ]; then
  # Settings live in the systemd service (Environment= lines or a drop-in).
  echo "No .env; using the settings of the systemd service '$SERVICE'."
  PORT="$(systemctl show "$SERVICE" -p Environment --value | tr ' ' '\n' | sed -n 's/^PORT=//p' | tail -1)"
else
  die ".env is missing in $APP_DIR (see SELF_HOSTING.md)."
fi
PORT="${PORT:-3000}"

node_major="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"
[ "$node_major" -ge 22 ] || die "Node.js 22 or newer is required (found: $(node -v 2>/dev/null || echo none))."
NODE_BIN="$(command -v node)"

# --- optional: create the systemd service --------------------------------------
if [ "${1:-}" = "--install-systemd" ]; then
  say "Creating systemd service '$SERVICE'"
  sudo tee "/etc/systemd/system/$SERVICE.service" >/dev/null <<EOF
[Unit]
Description=Weather app
After=network-online.target
Wants=network-online.target

[Service]
User=$(id -un)
WorkingDirectory=$APP_DIR
ExecStart=$NODE_BIN --env-file=$APP_DIR/.env $APP_DIR/.output/server/index.mjs
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF
  sudo systemctl daemon-reload
  sudo systemctl enable "$SERVICE" >/dev/null
  # Hand over from a process this script started earlier, if any.
  if [ -f .weather.pid ] && kill -0 "$(cat .weather.pid)" 2>/dev/null; then
    kill "$(cat .weather.pid)" && rm -f .weather.pid
  fi
fi

# --- update ---------------------------------------------------------------------
[ -z "$(git status --porcelain --untracked-files=no)" ] ||
  die "There are local changes to tracked files; commit or discard them first (git status)."

say "Pulling $BRANCH"
before="$(git rev-parse HEAD)"
git fetch origin "$BRANCH"
git checkout -q "$BRANCH"
git merge --ff-only "origin/$BRANCH"
after="$(git rev-parse HEAD)"
if [ "$before" = "$after" ]; then
  echo "Already up to date ($(git log -1 --format='%h %s'))."
else
  git log --oneline "$before..$after"
fi

say "Installing dependencies"
npm ci --no-audit --no-fund

say "Building"
npm run build:server

# --- restart --------------------------------------------------------------------
say "Restarting"
if $has_service || [ "${1:-}" = "--install-systemd" ]; then
  sudo systemctl restart "$SERVICE"
  echo "Restarted systemd service '$SERVICE'."
elif command -v pm2 >/dev/null && pm2 describe "$SERVICE" >/dev/null 2>&1; then
  pm2 restart "$SERVICE" --update-env
  echo "Restarted pm2 process '$SERVICE'."
else
  if [ -f .weather.pid ] && kill -0 "$(cat .weather.pid)" 2>/dev/null; then
    kill "$(cat .weather.pid)"
    sleep 1
  fi
  nohup "$NODE_BIN" --env-file=.env .output/server/index.mjs >>weather.log 2>&1 &
  echo $! >.weather.pid
  echo "Started in the background (pid $(cat .weather.pid), log: $APP_DIR/weather.log)."
  echo "It won't come back after a reboot; run '$0 --install-systemd' once to fix that."
fi

# --- health check -----------------------------------------------------------------
say "Checking it's up on port $PORT"
for _ in $(seq 1 30); do
  if curl -fs -o /dev/null "http://127.0.0.1:$PORT/login"; then
    echo "The app is up: $(git log -1 --format='%h %s')"
    exit 0
  fi
  sleep 1
done
die "The app didn't answer on port $PORT within 30 seconds. Check the logs (journalctl -u $SERVICE, pm2 logs $SERVICE, or weather.log)."
}

main "$@"
