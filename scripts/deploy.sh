#!/usr/bin/env bash
# Deploys Finken on the server from this checkout: pull, build, update the
# database, switch to the new version, and check it started. If it doesn't
# start, it goes back to the version that was running.
#
#   cd /srv/finken/src && bash scripts/deploy.sh            # the latest on this branch
#   bash scripts/deploy.sh --rebuild                        # build this version again
#
# Run as the server's admin user (it uses sudo). One-time setup: docs/DEPLOY-LIGHTSAIL.md.
set -euo pipefail

NODE_BIN=${NODE_BIN:-/opt/node24/bin}
BASE=${FINKEN_BASE:-/srv/finken}
ENV_FILE=${FINKEN_ENV:-/etc/finken/api.env}
SERVICE=${FINKEN_SERVICE:-finken-api}
PORT=${FINKEN_PORT:-4000}
KEEP=${FINKEN_KEEP:-3}
export PATH="$NODE_BIN:$PATH"

cd "$(dirname "$0")/.."
say() { printf '\n== %s\n' "$*"; }

[ -x "$NODE_BIN/node" ] || { echo "Node 24 is not in $NODE_BIN (docs/DEPLOY-LIGHTSAIL.md, step 3)."; exit 1; }
sudo test -f "$ENV_FILE" || { echo "The settings file $ENV_FILE is missing (docs/DEPLOY-LIGHTSAIL.md, step 3)."; exit 1; }

say "Getting the latest code"
branch=$(git rev-parse --abbrev-ref HEAD)
git pull --ff-only origin "$branch"
R=$(git rev-parse --short HEAD)
DEST="$BASE/releases/$R"
echo "Version $R from $branch"

if [ -d "$DEST" ] && [ "${1:-}" != "--rebuild" ]; then
  echo "This version is already built."
else
  say "Building (a few minutes, at low priority so other apps stay responsive)"
  nice -n 10 npm ci --no-audit --no-fund
  NODE_OPTIONS=--max-old-space-size=1024 nice -n 10 npm run release

  say "Unpacking"
  sudo rm -rf "$DEST"
  sudo mkdir -p "$DEST"
  sudo tar --no-same-permissions -xzf "release/finken-$R.tar.gz" -C "$DEST"
  (cd "$DEST" && sudo env PATH="$PATH" npm ci -w @finken/api --omit=dev --ignore-scripts --no-audit --no-fund)
  sudo chown -R root:finken "$DEST"
  rm -f "release/finken-$R.tar.gz"
fi

if ! sudo grep -q '^FIELD_KEY=' "$ENV_FILE"; then
  say "Making the key that encrypts people's records (once)"
  printf '\n# Encrypts the free text of records in the database. Keep a copy somewhere safe: without it they cannot be read.\nFIELD_KEY=%s\n' "$(openssl rand -base64 32)" | sudo tee -a "$ENV_FILE" >/dev/null
  echo "Added FIELD_KEY to $ENV_FILE."
  echo "IMPORTANT: copy it to a password manager now (sudo grep FIELD_KEY $ENV_FILE)."
  echo "If the server and that file are lost, encrypted fields cannot be read from a backup without it."
fi

say "Updating the database (changes only ever add, so the running version keeps working)"
(cd "$DEST/apps/api" && sudo -u finken "$NODE_BIN/node" --env-file="$ENV_FILE" dist/migrate.js)

say "Switching to $R"
prev=""
[ -L "$BASE/current" ] && prev=$(readlink -f "$BASE/current")
sudo ln -sfn "$DEST" "$BASE/current"
sudo systemctl restart "$SERVICE"

say "Checking it started"
ready=""
for _ in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:$PORT/ready" >/dev/null 2>&1; then ready=1; break; fi
  sleep 1
done
if [ -z "$ready" ]; then
  echo "Finken $R did not start. Its last log lines:"
  sudo journalctl -u "$SERVICE" -n 30 --no-pager || true
  if [ -n "$prev" ] && [ "$prev" != "$DEST" ]; then
    echo "Going back to $(basename "$prev")."
    sudo ln -sfn "$prev" "$BASE/current"
    sudo systemctl restart "$SERVICE"
  fi
  exit 1
fi
echo "Finken $R is running."

say "Encrypting records saved before encryption (only the first time; quick afterwards)"
(cd "$DEST/apps/api" && sudo -u finken "$NODE_BIN/node" --env-file="$ENV_FILE" dist/encryptFields.js)

say "Tidying old versions (keeping the last $KEEP)"
cur=$(readlink -f "$BASE/current")
ls -1dt "$BASE"/releases/*/ | tail -n +$((KEEP + 1)) | while read -r d; do
  d=${d%/}
  [ "$d" = "$cur" ] || { sudo rm -rf "$d"; echo "Removed $(basename "$d")"; }
done
echo "Done."
