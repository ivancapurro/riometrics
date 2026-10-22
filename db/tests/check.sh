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
export READ_PASSWORD="${READ_PASSWORD:-ci-only-not-a-secret-read}"

# ubuntu-latest may already have psql. If it does not, run the client that
# ships in the Postgres service container. -f paths stay on the runner: the
# wrapper feeds those files to psql on stdin.
if ! command -v psql >/dev/null 2>&1; then
  if ! command -v docker >/dev/null 2>&1; then
    echo "psql is not installed and docker is not available" >&2
    exit 1
  fi
  container_ids="$(docker ps -q --filter publish="${PGPORT}")"
  container_id="${container_ids%%$'\n'*}"
  if [[ -z "$container_id" ]]; then
    echo "psql is not installed and no container is publishing ${PGPORT}" >&2
    docker ps >&2
    exit 1
  fi
  wrap_dir="$(mktemp -d)"
  cat >"$wrap_dir/psql" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
container_id="${RIO_PSQL_CONTAINER:?}"
args=()
sql_file=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    -f)
      if [[ $# -lt 2 ]]; then
        echo "psql wrapper: -f needs a path" >&2
        exit 2
      fi
      sql_file="$2"
      shift 2
      ;;
    *)
      args+=("$1")
      shift
      ;;
  esac
done
docker_env=()
for name in PGPASSWORD PGUSER PGDATABASE PGHOST PGPORT PGOPTIONS; do
  if [[ -n "${!name+x}" ]]; then
    docker_env+=(-e "$name")
  fi
done
if [[ -n "$sql_file" && "$sql_file" != "-" ]]; then
  exec docker exec -i "${docker_env[@]}" "$container_id" psql "${args[@]}" <"$sql_file"
fi
exec docker exec -i "${docker_env[@]}" "$container_id" psql "${args[@]}"
EOF
  chmod 700 "$wrap_dir/psql"
  export RIO_PSQL_CONTAINER="$container_id"
  export PATH="$wrap_dir:$PATH"
fi

echo "psql: $(command -v psql)"
psql --version

psql_as() {
  local user="$1"
  local password="$2"
  shift 2
  PGPASSWORD="$password" psql -X -v ON_ERROR_STOP=1 -U "$user" -h "$PGHOST" -p "$PGPORT" -d "$PGDATABASE" "$@"
}

psql_admin() {
  psql_as "$PGUSER" "$PGPASSWORD" "$@"
}

apply_migrations() {
  psql_admin -v ON_ERROR_STOP=1 -f db/migrations/0001_init.sql
  psql_admin -v ON_ERROR_STOP=1 -f db/migrations/0002_roles.sql
  psql_admin -v ON_ERROR_STOP=1 -f db/migrations/0003_hardening.sql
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

apply_migrations

snapshot_dir="$(mktemp -d)"
psql_admin -At -f db/tests/snapshot.sql >"$snapshot_dir/before.txt"

apply_migrations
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
old = "pwd_gh text := 'REPLACE_WITH_GENERATED_PASSWORD';"
new = f"pwd_gh text := '{os.environ['INGEST_PASSWORD']}';"
if source.count(old) != 1:
    raise SystemExit(f"expected exactly one assignment line: {old}")
source = source.replace(old, new, 1)
if "REPLACE_WITH_GENERATED_PASSWORD" in source:
    raise SystemExit("login script still contains the placeholder after substitution")
if "rio_ingest_vercel" in source or "pwd_vercel" in source:
    raise SystemExit("login script still mentions rio_ingest_vercel")
destination.write_text(source)
PY

psql_admin -v ON_ERROR_STOP=1 -f "$snapshot_dir/login.sql"
psql_admin -v ON_ERROR_STOP=1 -f "$snapshot_dir/login.sql"
echo "login role rio_ingest_gh created (second run succeeded)"

python3 - "$snapshot_dir/read_role.sql" <<'PY'
import os
import sys
from pathlib import Path

password = os.environ["READ_PASSWORD"].replace("'", "''")
Path(sys.argv[1]).write_text(
    f"""
DO $$
DECLARE
  pwd text := '{password}';
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rio_read_ci') THEN
    EXECUTE format(
      'CREATE ROLE rio_read_ci LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD %L IN ROLE rio_read',
      pwd
    );
  ELSE
    EXECUTE format(
      'ALTER ROLE rio_read_ci WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD %L',
      pwd
    );
  END IF;
END
$$;
GRANT rio_read TO rio_read_ci WITH INHERIT TRUE;
"""
)
PY

psql_admin -v ON_ERROR_STOP=1 -f "$snapshot_dir/read_role.sql"
echo "CI-only login rio_read_ci created"

public_log="$(mktemp)"
psql_admin -v ON_ERROR_STOP=1 -c "CREATE ROLE rio_public_only LOGIN PASSWORD 'ci-only-not-a-secret-public' NOSUPERUSER NOCREATEDB NOCREATEROLE"
if psql_as rio_public_only "ci-only-not-a-secret-public" -c "SELECT 1" >"$public_log" 2>&1; then
  echo "a login outside rio_ingest and rio_read was allowed to connect" >&2
  cat "$public_log" >&2
  exit 1
fi
if ! grep -q "permission denied for database" "$public_log"; then
  echo "expected permission denied for database, got:" >&2
  cat "$public_log" >&2
  exit 1
fi
psql_admin -v ON_ERROR_STOP=1 -c "DROP ROLE rio_public_only"
echo "PUBLIC has no CONNECT on the database"

psql_admin -c "TRUNCATE readings, ingest_runs, rejected_readings RESTART IDENTITY"

psql_as rio_ingest_gh "$INGEST_PASSWORD" -f db/tests/checks.sql
echo "checks reject bad levels, a late observed_at, an early finished_at, negative counters, and a long reason; NULL station_id is stored"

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
echo "rio_ingest_gh inserts run and reject rows; DELETE, UPDATE outside level_m and fetched_at, DDL, TEMP, SET ROLE, and nextval fail"

psql_as rio_read_ci "$READ_PASSWORD" -f db/tests/as_read.sql
echo "rio_read_ci can SELECT readings and ingest_runs; INSERT, UPDATE, DELETE, and TRUNCATE fail"

psql_admin -c "DROP FUNCTION IF EXISTS apply_upsert(text[], integer[], timestamptz[], numeric[], timestamptz[])"
echo "db checks passed"
