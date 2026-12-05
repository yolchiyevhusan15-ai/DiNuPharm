#!/usr/bin/env bash
# Applies the migrations and the seed to a throw-away local PostgreSQL cluster and runs
# the row level security tests. Requires PostgreSQL 15+ binaries (initdb, pg_ctl, psql).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BIN="${PG_BIN:-$(dirname "$(command -v initdb 2>/dev/null || echo /usr/lib/postgresql/16/bin/initdb)")}"
DIR="$(mktemp -d)"
PORT="${PGPORT:-54329}"
run() { if [ "$(id -u)" = 0 ]; then su postgres -s /bin/bash -c "$*"; else bash -c "$*"; fi; }
[ "$(id -u)" = 0 ] && chown postgres "$DIR"
cleanup() { run "$BIN/pg_ctl -D $DIR/data -m immediate stop" >/dev/null 2>&1 || true; rm -rf "$DIR"; }
trap cleanup EXIT
run "$BIN/initdb -D $DIR/data -U postgres -A trust" >/dev/null
run "$BIN/pg_ctl -D $DIR/data -o '-p $PORT -c listen_addresses=127.0.0.1 -c unix_socket_directories=$DIR' -w start" >/dev/null
PSQL="psql -X -q -v ON_ERROR_STOP=1 -h 127.0.0.1 -p $PORT -U postgres -d postgres"
for f in "$ROOT/supabase/tests/00_local_auth_stub.sql" "$ROOT"/supabase/migrations/*.sql "$ROOT/supabase/seed.sql" "$ROOT/supabase/seed.sql" "$ROOT/supabase/tests/rls.sql"; do
  echo "→ $(basename "$f")"
  $PSQL -f "$f" 2>&1 | grep -v '^psql:.*NOTICE:  ok' || true
  test "${PIPESTATUS[0]}" = 0
done
