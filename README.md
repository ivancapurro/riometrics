# riometrics

## Accepted risk

`.github/workflows/ingest.yml` runs `npm run ingest` on a schedule and from a manual dispatch. The job passes the GitHub secret `RIO_INGEST_DATABASE_URL` to that CLI step as `DATABASE_URL`. A manual run can set `INGEST_TIMESTART` and `INGEST_TIMEEND`. An empty string is unset. The CLI uses its 7-day lookback when both are empty. When either one is set, both must be real `YYYY-MM-DD` dates.

Cursor agents that push to this repository do so as Ivan. In a private repository on the GitHub Free plan, anyone with write access can read that secret with a workflow of their own. That includes anyone who can start one of those agents, and any collaborator.

The real controls are least privilege, detection, and rotation. Rotate when agent or collaborator access changes, or on any suspicion. Rotate away from the :17 runs, or with the workflow disabled.

`rio_ingest_gh` is `LOGIN` with `CONNECTION LIMIT 10` and `statement_timeout` of `30s`, and a member of `rio_ingest` (`IN ROLE rio_ingest`, `WITH INHERIT TRUE`). The login script requires Postgres 16 or newer. Neon is on 17. `rio_ingest` can `CONNECT` to the database, `USAGE` the public schema, `SELECT` and `INSERT` into `readings`, and `UPDATE` only `level_m` and `fetched_at`. It can `INSERT` into `ingest_runs` and `rejected_readings`. It has no `USAGE` on their identity sequences, no `DELETE`, no `TRUNCATE`, no `TEMPORARY`, and no DDL.

A stolen secret can insert or overwrite readings and fill the 0.5 GB. It cannot delete rows or change the schema. That direct use leaves no row in `ingest_runs`. Detection is the Actions run history plus Neon monitoring.

Create `rio_ingest_gh` with the commands in `db/README.md` before storing the secret. Rotate an existing password with the block below. Do not commit the password, and do not disable certificate verification.

### Rotate an existing password

When `rio_ingest_gh` already exists, set a new password without editing the login script.
The password file is created under `umask 077` and deleted after the GitHub secret is updated (`db/README.md` section 4).
The `umask` is inside a subshell so it does not stick to the session.
This block sets `LOGIN PASSWORD` only.
`psql -1 -f -` runs the password change and the drift check in one transaction, so a drifted role rolls the password change back.

```bash
(
  umask 077
  openssl rand -hex 32 > "$HOME/rio_ingest_gh.pw"
)
psql "$OWNER_DATABASE_URL" -v ON_ERROR_STOP=1 -v SHOW_CONTEXT=never -1 -f - <<'SQL'
\set password `cat "$HOME/rio_ingest_gh.pw"`
ALTER ROLE rio_ingest_gh WITH LOGIN PASSWORD :'password';
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_roles
    WHERE rolname = 'rio_ingest_gh'
      AND (
        rolsuper
        OR rolcreatedb
        OR rolcreaterole
        OR rolreplication
        OR rolbypassrls
      )
  ) THEN
    RAISE EXCEPTION
      'rio_ingest_gh has drifted attributes (rolsuper, rolcreatedb, rolcreaterole, rolreplication, or rolbypassrls)';
  END IF;
  IF (
    (SELECT count(DISTINCT roleid)
     FROM pg_auth_members
     WHERE member = 'rio_ingest_gh'::regrole) <> 1
    OR NOT EXISTS (
      SELECT 1
      FROM pg_auth_members
      WHERE member = 'rio_ingest_gh'::regrole
        AND roleid = 'rio_ingest'::regrole
        AND inherit_option
        AND NOT admin_option
    )
    OR EXISTS (
      SELECT 1
      FROM pg_auth_members
      WHERE member = 'rio_ingest_gh'::regrole
        AND admin_option
    )
  ) THEN
    RAISE EXCEPTION 'rio_ingest_gh has drifted memberships';
  END IF;
END
$$;
SQL
# Now rebuild the connection string (section 4) with the password in "$HOME/rio_ingest_gh.pw",
# update the GitHub secret, then: rm -f "$HOME/rio_ingest_gh.pw"
```

`db/README.md` section 4 builds `postgresql://rio_ingest_gh:PASSWORD@HOST/DATABASE?sslmode=require`. `HOST` is the direct Neon host, the one whose name does not contain `-pooler`.

The URL can be piped straight into GitHub so it never touches disk or the clipboard:

```bash
printf '%s' "postgresql://rio_ingest_gh:$(cat "$HOME/rio_ingest_gh.pw")@HOST/DATABASE?sslmode=require" | gh secret set RIO_INGEST_DATABASE_URL
```

Then delete `"$HOME/rio_ingest_gh.pw"`.
