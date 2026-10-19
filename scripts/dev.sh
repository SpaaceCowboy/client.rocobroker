#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

for package in backend frontend; do
  if [[ ! -f "$package/.env" || ! -d "$package/node_modules" ]]; then
    echo "Missing $package/.env or dependencies. Follow README.md setup first." >&2
    exit 1
  fi
done

# dotenv does not override exported variables, so check the effective backend config.
node <<'JS'
const fs = require('node:fs');
const dotenv = require('./backend/node_modules/dotenv');
const env = { ...dotenv.parse(fs.readFileSync('backend/.env')), ...process.env };
const url = new URL(env.DATABASE_URL);
if (env.NODE_ENV !== 'development' || env.HOST !== '127.0.0.1' || env.PORT !== '4000' ||
    url.protocol !== 'postgresql:' || url.hostname !== '127.0.0.1' || url.port !== '55434' || url.pathname !== '/roco_kyc_dev') {
  throw new Error('Local launcher requires the development database on 127.0.0.1:55434/roco_kyc_dev and API on 127.0.0.1:4000. Check backend/.env and exported variables.');
}
JS
bash scripts/dev-db.sh start

backend_pid=''
frontend_pid=''
cleanup() {
  trap - EXIT INT TERM
  [[ -z "$backend_pid" ]] || kill -- "-$backend_pid" 2>/dev/null || true
  [[ -z "$frontend_pid" ]] || kill -- "-$frontend_pid" 2>/dev/null || true
  wait || true
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

# Separate process groups let Ctrl+C stop npm and its watcher/server children.
setsid npm --prefix backend run dev &
backend_pid=$!
setsid npm --prefix frontend run dev -- --hostname 127.0.0.1 --port 3002 &
frontend_pid=$!
echo 'Frontend: http://localhost:3002 | API: http://localhost:4000'
echo 'Ctrl+C stops the app. PostgreSQL stays running; stop it with bash scripts/dev-db.sh stop.'
wait -n "$backend_pid" "$frontend_pid"
