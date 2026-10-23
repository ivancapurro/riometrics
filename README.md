# riometrics

## Accepted risk

`.github/workflows/ingest.yml` runs `npm run ingest` on a schedule and from a manual dispatch. The job passes the GitHub secret `RIO_INGEST_DATABASE_URL` to that CLI step as `DATABASE_URL`. A manual run can set `INGEST_TIMESTART` and `INGEST_TIMEEND`. An empty string is unset. The CLI uses its 7-day lookback when both are empty. When either one is set, both must be real `YYYY-MM-DD` dates.

In a private repository on the GitHub Free plan, anyone with write access can read that secret with a workflow of their own.

The real controls are least privilege, detection, and rotation.

`rio_ingest_gh` is `LOGIN` and a member of `rio_ingest` (`IN ROLE rio_ingest`, `WITH INHERIT TRUE`). `rio_ingest` can `CONNECT` to the database, `USAGE` the public schema, `SELECT` and `INSERT` into `readings`, and `UPDATE` only `level_m` and `fetched_at`. It can `INSERT` into `ingest_runs` and `rejected_readings`. It has no `USAGE` on their identity sequences, no `DELETE`, no `TRUNCATE`, no `TEMPORARY`, and no DDL.

Each finished run inserts one `ingest_runs` row (`ok`, the point counts, and `error`), so an unexpected run is visible there.

Create `rio_ingest_gh` with the commands in `db/README.md` before storing the secret. Rotate an existing password with the block below. Do not commit the password, and do not disable certificate verification.

### Rotate an existing password

When `rio_ingest_gh` already exists, set a new password without editing the login script.
The password file is created under `umask 077` and deleted after the GitHub secret is updated (section 4).
The `umask` is inside a subshell so it does not stick to the session.
This block sets `LOGIN PASSWORD` only.
`psql -1 -f -` runs the password change and the drift check in one transaction, so a drifted role rolls the password change back.

```bash
(
  umask 077
  openssl rand -hex 32 > pw.txt
)
psql "$OWNER_DATABASE_URL" -v ON_ERROR_STOP=1 -v SHOW_CONTEXT=never -1 -f - <<'SQL'
\set password `cat pw.txt`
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
END
$$;
SQL
# Now rebuild the connection string (section 4) with the password in pw.txt,
# update the GitHub secret, then: rm -f pw.txt
```

Section 4 of `db/README.md` builds `postgresql://rio_ingest_gh:PASSWORD@HOST/DATABASE?sslmode=require`. Store that string as the GitHub secret `RIO_INGEST_DATABASE_URL`, then delete `pw.txt`.
