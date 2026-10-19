#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

# Uses a project-owned cluster, never the system PostgreSQL service.
pg_bin="${PG_BIN:-$(pg_config --bindir)}"
data_dir="$PWD/.local/postgres"
socket_dir="$PWD/.local/postgres-socket"
if [[ ! -f "$data_dir/PG_VERSION" ]]; then
  echo 'Local database is not initialized. Follow README.md → Local development on this machine.' >&2
  exit 1
fi

case "${1:-start}" in
  start)
    if "$pg_bin/pg_ctl" -D "$data_dir" status >/dev/null 2>&1; then
      echo 'Local PostgreSQL is already running.'
    else
      mkdir -p "$socket_dir"
      chmod 700 "$socket_dir"
      "$pg_bin/pg_ctl" -D "$data_dir" -l "$PWD/.local/postgres.log" \
        -o "-h 127.0.0.1 -p 55434 -k '$socket_dir'" -w start
    fi
    ;;
  stop) "$pg_bin/pg_ctl" -D "$data_dir" -m fast -w stop ;;
  status) "$pg_bin/pg_ctl" -D "$data_dir" status ;;
  *) echo "Usage: $0 {start|stop|status}" >&2; exit 1 ;;
esac
