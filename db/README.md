# Database

Ivan applies this schema. CI does not connect to Neon. There are no database passwords or GitHub secret values in this repository. The Actions secret `RIO_INGEST_DATABASE_URL` is stored in GitHub, and `.github/workflows/ingest.yml` passes it to `scripts/ingest.ts` as `DATABASE_URL`.

The db job's client URL uses the host `db.localtest.me`. That name is public DNS published by the local-neon-http-proxy image so the proxy can set the TLS server name, and it resolves to a loopback address. The HTTP fetch does not use that name: the integration test injects `NEON_FETCH_ENDPOINT`.

The migrations are plain SQL. Paste them into the Neon SQL editor as the database owner, or apply each file in its own transaction with `psql -1 -f`. The editor is not one transaction. SQL-editor history may keep anything typed there. The migration files do not use psql meta-commands.

Future table changes go in new migration files only. Do not edit a migration that is already on main.

## 1. Create a Neon project

Create a Neon project on the Free plan and choose Postgres 17. No credit card. CI runs Postgres 17, and the login script grants membership with `WITH INHERIT` on that version.

## 2. Apply the schema as the owner

In the Neon SQL editor, connected as the owner, paste and run these files in order:
1. `db/migrations/0001_init.sql`
2. `db/migrations/0002_roles.sql`
3. `db/migrations/0003_hardening.sql`
4. `db/migrations/0004_guards.sql`
5. `db/migrations/0005_guards_v2.sql`

From `psql`, one transaction per file:

```bash
psql "$OWNER_DATABASE_URL" -v ON_ERROR_STOP=1 -v SHOW_CONTEXT=never -1 -f db/migrations/0001_init.sql
psql "$OWNER_DATABASE_URL" -v ON_ERROR_STOP=1 -v SHOW_CONTEXT=never -1 -f db/migrations/0002_roles.sql
psql "$OWNER_DATABASE_URL" -v ON_ERROR_STOP=1 -v SHOW_CONTEXT=never -1 -f db/migrations/0003_hardening.sql
psql "$OWNER_DATABASE_URL" -v ON_ERROR_STOP=1 -v SHOW_CONTEXT=never -1 -f db/migrations/0004_guards.sql
psql "$OWNER_DATABASE_URL" -v ON_ERROR_STOP=1 -v SHOW_CONTEXT=never -1 -f db/migrations/0005_guards_v2.sql
```

`0005_guards_v2.sql` replaces `0004_guards.sql`.
`0004_guards.sql` stays only because migrations already on main are not edited.

Running the files again is a no-op. Tables use `CREATE TABLE IF NOT EXISTS`, roles are created only when missing, `GRANT` / `REVOKE` can be repeated, `0003_hardening.sql` adds each new check only when that constraint name is absent, and `0004_guards.sql` only asserts that `current_user` is a member of the database owner and that `PUBLIC` has no row in `aclexplode(datacl)`.
`0005_guards_v2.sql` repeats both guards.
A NULL `datacl` means default privileges, which give `PUBLIC` `CONNECT` and `TEMP`.
`0004_guards.sql` reads `datacl` directly, so that NULL passes: the guard does not see the default `PUBLIC` grants.
`0005_guards_v2.sql` uses `aclexplode(coalesce(datacl, acldefault('d', datdba)))`, so a NULL ACL fails closed.
It uses `pg_has_role(current_user, datdba, 'USAGE')` with the owner OID so a membership with `INHERIT FALSE` does not pass.
CI applies `0001` through `0005` twice as `rio_owner`, a non-superuser role that owns the database, and checks that the catalog snapshot is unchanged. It also runs the login script twice as that owner.

`0003_hardening.sql` requires every existing `ingest_runs` row to already have `finished_at` and `ok`. The ingestor writes one complete row at the end, so a new database is empty here.

### `readings`

| Column        | Null     | Notes                                                                       |
| ------------- | -------- | --------------------------------------------------------------------------- |
| `source`      | NOT NULL | Parser field `source` (`INA` for series 18).                                |
| `station_id`  | NOT NULL | Parser field `stationId`.                                                   |
| `observed_at` | NOT NULL | Parser field `observedAt`.                                                  |
| `level_m`     | NOT NULL | Parser field `levelM`, `numeric(5,2)`. Check: `-2` through `15`, inclusive. |
| `fetched_at`  | NOT NULL | Parser field `fetchedAt`.                                                   |

Primary key: `(source, station_id, observed_at)`.

`observed_at` must be less than or equal to `fetched_at + 1 hour`.

### `ingest_runs`

| Column            | Null     | Notes                                                                          |
| ----------------- | -------- | ------------------------------------------------------------------------------ |
| `id`              | NOT NULL | `bigint` identity.                                                             |
| `source`          | NOT NULL | Feed being ingested.                                                           |
| `started_at`      | NOT NULL | Set when the run starts.                                                       |
| `finished_at`     | NOT NULL | The ingestor writes the row when the run is finished. Must be `>= started_at`. |
| `ok`              | NOT NULL | True or false. Written with the finished row.                                  |
| `points_inserted` | NOT NULL | Defaults to 0. Check: `>= 0`.                                                  |
| `points_updated`  | NOT NULL | Defaults to 0. Check: `>= 0`.                                                  |
| `points_rejected` | NOT NULL | Defaults to 0. Check: `>= 0`.                                                  |
| `error`           | NULL     | Null on success. On failure, at most 2000 characters.                          |

### `rejected_readings`

| Column       | Null     | Notes                                               |
| ------------ | -------- | --------------------------------------------------- |
| `id`         | NOT NULL | `bigint` identity.                                  |
| `source`     | NOT NULL |                                                     |
| `station_id` | NULL     | Null when the rejected point has no station.        |
| `raw`        | NOT NULL | Original payload, at most 4000 characters.          |
| `reason`     | NOT NULL | Why the point was rejected. At most 500 characters. |
| `fetched_at` | NOT NULL |                                                     |

### Roles

`rio_ingest` is `NOLOGIN`. It can `CONNECT` to the database, `USAGE` the public schema, `SELECT` and `INSERT` into `readings`, and `UPDATE` only `level_m` and `fetched_at`. It can `INSERT` into `ingest_runs` and `rejected_readings`. It has no `USAGE` on their identity sequences: an `INSERT` still fills the identity column, and `nextval()` is denied. It has no `DELETE`, no `TRUNCATE`, no `TEMPORARY`, and no DDL.

`rio_read` is `NOLOGIN`. It can `CONNECT` to the database and `SELECT` from `readings` and `ingest_runs` only, plus `USAGE` on the public schema so those grants work if `PUBLIC` loses schema usage.

`REVOKE CREATE ON SCHEMA public FROM PUBLIC` removes the public schema's default create right. `0003_hardening.sql` also runs `REVOKE ALL ON DATABASE` for `PUBLIC`, then grants `CONNECT` to `rio_ingest` and `rio_read`.

### Check database privileges

After `0003_hardening.sql`, `PUBLIC` must not appear, and `rio_ingest` and `rio_read` must have `CONNECT` only. `0004_guards.sql` raises if `PUBLIC` still appears in the stored ACL, and it raises if `current_user` is not a member of the database owner.
A NULL `datacl` means default privileges, which give `PUBLIC` `CONNECT` and `TEMP`.
`0004_guards.sql` passes in that case because `aclexplode` of NULL yields no rows.
`0005_guards_v2.sql` closes that gap with `coalesce(datacl, acldefault('d', datdba))`.
It requires `pg_has_role(current_user, datdba, 'USAGE')` so a membership with `INHERIT FALSE` does not pass.

From `psql`, as the owner:

```text
\l+
```

The Neon SQL editor does not run psql meta-commands. Use this query there instead:

```sql
SELECT COALESCE(grantee.rolname, 'PUBLIC') AS grantee,
       priv.privilege_type
FROM pg_database AS database
CROSS JOIN LATERAL aclexplode(coalesce(database.datacl, acldefault('d', database.datdba))) AS priv
LEFT JOIN pg_roles AS grantee ON grantee.oid = priv.grantee
WHERE database.datname = current_database()
ORDER BY grantee, priv.privilege_type;
```

## 3. Create the login role

Create the login role with `psql`, as the database owner, by running `db/manual/create_login_roles.sql`. Do not paste that script into the Neon SQL editor. The SQL editor is only for pasting the migrations in section 2. SQL-editor history may keep anything typed there, including a password.

Do not create login roles from the Neon Console, the Neon CLI, or the Neon API. Roles created that way are members of `neon_superuser`.

Generate a password for `rio_ingest_gh`. Do not commit it, and do not put it in this pull request. The password is the 64 hex characters (32 random bytes). Do not include a trailing newline in the connection string.

```bash
openssl rand -hex 32
```

Windows PowerShell 5.1:

```powershell
$b=New-Object byte[] 32;[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b);-join($b|%{$_.ToString('x2')})
```

Copy `db/manual/create_login_roles.sql` to a private file outside any git working tree.
Create that copy with `umask 077` and `chmod 600` before writing the password into it.
Editor swap and backup files, such as a vim `~` file or a `.swp` file, sit next to that password. Remove those too.
Replace the `REPLACE_WITH_GENERATED_PASSWORD` assignment (`pwd_gh`) with that password.
Leave the guard alone. The script stops if the placeholder is still there.
Run the private copy with `psql` as the owner. The `umask` is inside a subshell so it does not stick to the session:

```bash
(
  umask 077
  cp db/manual/create_login_roles.sql "$HOME/create_login_roles.sql"
  chmod 600 "$HOME/create_login_roles.sql"
)
# edit pwd_gh in "$HOME/create_login_roles.sql" now
psql "$OWNER_DATABASE_URL" -v ON_ERROR_STOP=1 -v SHOW_CONTEXT=never -f "$HOME/create_login_roles.sql"
```

Running it again sets the password with `ALTER ROLE ... LOGIN PASSWORD`, sets `CONNECTION LIMIT 2`, and sets `statement_timeout` to `30s`. It does not set `NOSUPERUSER`, `NOCREATEDB`, `NOCREATEROLE`, `NOREPLICATION`, or `NOBYPASSRLS`, so a non-superuser owner can rotate the password.
After that create-or-alter branch the script raises if `rio_ingest_gh` has `rolsuper`, `rolcreatedb`, `rolcreaterole`, `rolreplication`, or `rolbypassrls`, or if its memberships have drifted.
If the login script fails after the password is already set, the password stays in Neon's logs (`SHOW_CONTEXT=never` does not remove it), so rotate it.
Delete the private copy after the connection string in the next section is stored.

`rio_ingest_gh` is `LOGIN` and a member of `rio_ingest` (`IN ROLE rio_ingest`, `WITH INHERIT TRUE`).

Neon does not accept a hashed password. Pass this hex text in the `PASSWORD` clause and let Postgres hash it. Do not put a SCRAM verifier in the script or in the connection string.

### psql `:'password'` variant

This variant does not edit the login script and has no placeholder guard. It only creates the role. When the role already exists, use the rotation block below.
That block runs `ALTER ROLE rio_ingest_gh WITH LOGIN PASSWORD :'password'`.

Create the password file with `umask 077`. `\set` reads it from inside the heredoc, so the password is not a `psql` process argument. `\set` strips the trailing newline. Delete the file after the connection string is stored.
The `umask` is inside a subshell so it does not stick to the session.

```bash
(
  umask 077
  openssl rand -hex 32 > "$HOME/rio_ingest_gh.pw"
)
psql "$OWNER_DATABASE_URL" -v ON_ERROR_STOP=1 -v SHOW_CONTEXT=never <<'SQL'
\set password `cat "$HOME/rio_ingest_gh.pw"`
CREATE ROLE rio_ingest_gh LOGIN PASSWORD :'password' IN ROLE rio_ingest;
SQL
```

### Rotate an existing password

When `rio_ingest_gh` already exists, set a new password without editing the login script.
The password file is created under `umask 077` and deleted after the GitHub secret is updated (section 4).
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

## 4. Build the GitHub connection string later

The ingest connection string is for `rio_ingest_gh`, with `sslmode=require`. Use the same hex password:

```text
postgresql://rio_ingest_gh:PASSWORD@HOST/DATABASE?sslmode=require
```

`HOST` and `DATABASE` come from the Neon dashboard's owner connection string. Use the direct host, the one whose name does not contain `-pooler`. Do not disable certificate verification. Delete the private SQL file, and delete `"$HOME/rio_ingest_gh.pw"` if a psql variant created it, once the string is stored somewhere else:

```bash
rm -f "$HOME/create_login_roles.sql" "$HOME/rio_ingest_gh.pw"
```

That string goes to GitHub as a secret later, through a secure form. It does not belong in this pull request, and this repository does not create the secret.

## Upsert

`src/db/upsert-readings.sql` inserts a batch with `unnest` of five parallel arrays (`source`, `station_id`, `observed_at`, `level_m`, `fetched_at`). The arrays must be the same length.

`ON CONFLICT (source, station_id, observed_at) DO UPDATE` sets `level_m` and `fetched_at` only when `level_m` is distinct. `RETURNING (xmax = 0) AS inserted` returns written rows:
- `inserted` = returned rows where `inserted` is true
- `updated` = returned rows where `inserted` is false
- `unchanged` = input row count minus returned row count

An unchanged level does not bump `fetched_at` and does not return a row.

## Migration runner

`scripts/migrate.ts` is for local or owner use. It reads `DATABASE_URL` and applies `db/migrations/*.sql` in filename order, `0001` through `0005`. It records each file in `schema_migrations (filename primary key, applied_at)` and skips filenames that are already there. Each file commits in one transaction together with that row, including `CREATE ROLE`.

CI does not run this script. The script refuses to start when `CI=true`, so it cannot be pointed at Neon from GitHub Actions.

```bash
DATABASE_URL="postgresql://OWNER:PASSWORD@HOST/DATABASE?sslmode=require" npm run migrate
```

Use the owner role. `rio_ingest_gh` cannot create tables or roles. Do not set `sslmode=disable`.
