#!/usr/bin/env bash
# Proves the migrations, checks, upsert, and role grants against a local Postgres.
# Uses psql only. Does not connect to Neon and does not read DATABASE_URL.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

export PGHOST="${PGHOST:-127.0.0.1}"
export PGPORT="${PGPORT:-5432}"
export PGUSER="${PGUSER:-postgres}"
export PGDATABASE="${PGDATABASE:-riometrics}"
export PGPASSWORD="${PGPASSWORD:-postgres}"

# Throwaway passwords for this ephemeral database. They are not credentials.
export INGEST_PASSWORD="${INGEST_PASSWORD:-ci-only-not-a-secret-gh}"
export READ_PASSWORD="${READ_PASSWORD:-ci-only-not-a-secret-vercel}"

psql_as() {
  local user="$1"
  local password="$2"
  shift 2
  PGPASSWORD="$password" psql -X -v ON_ERROR_STOP=1 -U "$user" -h "$PGHOST" -p "$PGPORT" -d "$PGDATABASE" "$@"
}

psql_admin() {
  psql_as "$PGUSER" "$PGPASSWORD" "$@"
}

if grep -nE '^[[:space:]]*\\' db/migrations/*.sql db/manual/*.sql; then
  echo "owner SQL files must not contain psql meta-commands" >&2
  exit 1
fi

for _ in 1 2 3 4 5 6 7 8 9 10; do
  if psql_admin -c "SELECT 1" >/dev/null 2>&1; then
    break
  fi
  sleep 1
done
psql_admin -c "SELECT current_database(), current_setting('server_version')"

guard_log="$(mktemp)"
if psql_admin -f db/manual/create_login_roles.sql >"$guard_log" 2>&1; then
  echo "placeholder guard did not fail" >&2
  cat "$guard_log" >&2
  exit 1
fi
if ! grep -q "replace the password placeholder" "$guard_log"; then
  echo "placeholder guard failed for an unexpected reason:" >&2
  cat "$guard_log" >&2
  exit 1
fi
echo "placeholder guard rejects an unedited password"

psql_admin -v ON_ERROR_STOP=1 -f db/migrations/0001_init.sql
psql_admin -v ON_ERROR_STOP=1 -f db/migrations/0002_roles.sql

snapshot_dir="$(mktemp -d)"
psql_admin -At -f db/tests/snapshot.sql >"$snapshot_dir/before.txt"

psql_admin -v ON_ERROR_STOP=1 -f db/migrations/0001_init.sql
psql_admin -v ON_ERROR_STOP=1 -f db/migrations/0002_roles.sql
psql_admin -At -f db/tests/snapshot.sql >"$snapshot_dir/after.txt"

if ! diff -u "$snapshot_dir/before.txt" "$snapshot_dir/after.txt"; then
  echo "second migration apply changed the catalog" >&2
  exit 1
fi
echo "second migration apply is a no-op"

python3 - "$ROOT/db/manual/create_login_roles.sql" "$snapshot_dir/login.sql" <<'PY'
import os
import sys
from pathlib import Path

source = Path(sys.argv[1]).read_text()
destination = Path(sys.argv[2])
replacements = {
    "pwd_gh text := 'REPLACE_WITH_GENERATED_PASSWORD';": (
        f"pwd_gh text := '{os.environ['INGEST_PASSWORD']}';"
    ),
    "pwd_vercel text := 'REPLACE_WITH_GENERATED_PASSWORD';": (
        f"pwd_vercel text := '{os.environ['READ_PASSWORD']}';"
    ),
}
for old, new in replacements.items():
    if source.count(old) != 1:
        raise SystemExit(f"expected exactly one assignment line: {old}")
    source = source.replace(old, new, 1)
if "REPLACE_WITH_GENERATED_PASSWORD" in source:
    raise SystemExit("login script still contains the placeholder after substitution")
destination.write_text(source)
PY

psql_admin -v ON_ERROR_STOP=1 -f "$snapshot_dir/login.sql"
psql_admin -v ON_ERROR_STOP=1 -f "$snapshot_dir/login.sql"
echo "login roles created (second run succeeded)"

psql_admin -c "TRUNCATE readings, ingest_runs, rejected_readings RESTART IDENTITY"

psql_as rio_ingest_gh "$INGEST_PASSWORD" -f db/tests/checks.sql
echo "checks reject both level_m ends and a late observed_at; boundaries pass"

{
  cat <<'SQL'
CREATE OR REPLACE FUNCTION apply_upsert(
  text[],
  integer[],
  timestamptz[],
  numeric[],
  timestamptz[]
) RETURNS TABLE (inserted boolean)
LANGUAGE sql
AS $fn$
SQL
  cat src/db/upsert-readings.sql
  cat <<'SQL'
$fn$;
SQL
} | psql_admin -f -

psql_as rio_ingest_gh "$INGEST_PASSWORD" -f db/tests/upsert.sql
echo "upsert inserts, leaves equal values untouched, and counts updates"

psql_as rio_ingest_gh "$INGEST_PASSWORD" -f db/tests/as_ingest.sql
echo "rio_ingest_gh cannot DELETE, update observed_at, CREATE TABLE, or DELETE/TRUNCATE ingest_runs"

psql_as rio_ingest_vercel "$READ_PASSWORD" -f db/tests/as_read.sql
echo "rio_read login can SELECT readings and ingest_runs; INSERT fails"

psql_admin -c "DROP FUNCTION IF EXISTS apply_upsert(text[], integer[], timestamptz[], numeric[], timestamptz[])"
echo "db checks passed"
