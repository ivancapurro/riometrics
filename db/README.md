# Database

Ivan applies this schema. Nothing in this repository connects to Neon, and there are no database passwords or GitHub secrets here.

The migrations are plain SQL. Paste them into the Neon SQL editor as the database owner. They do not use psql meta-commands.

## 1. Create a Neon project

Create a Neon project on the Free plan. No credit card.

## 2. Apply the schema as the owner

In the Neon SQL editor, connected as the owner role:
1. Paste `db/migrations/0001_init.sql` and run it.
2. Paste `db/migrations/0002_roles.sql` and run it.

Running either file again is a no-op. Tables use `CREATE TABLE IF NOT EXISTS`, roles are created only when missing, and `GRANT` / `REVOKE` can be repeated. CI applies both files twice and checks that the catalog snapshot is unchanged.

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

| Column            | Null     | Notes                                                                   |
| ----------------- | -------- | ----------------------------------------------------------------------- |
| `id`              | NOT NULL | `bigint` identity.                                                      |
| `source`          | NOT NULL | Feed being ingested.                                                    |
| `started_at`      | NOT NULL | Set when the run starts.                                                |
| `finished_at`     | NULL     | Null while the run is in progress.                                      |
| `ok`              | NULL     | Null while the run is in progress. True or false once it has finished.  |
| `points_inserted` | NOT NULL | Defaults to 0.                                                          |
| `points_updated`  | NOT NULL | Defaults to 0.                                                          |
| `points_rejected` | NOT NULL | Defaults to 0.                                                          |
| `error`           | NULL     | Null while running and on success. On failure, at most 2000 characters. |

### `rejected_readings`

| Column       | Null     | Notes                                      |
| ------------ | -------- | ------------------------------------------ |
| `id`         | NOT NULL | `bigint` identity.                         |
| `source`     | NOT NULL |                                            |
| `station_id` | NOT NULL |                                            |
| `raw`        | NOT NULL | Original payload, at most 4000 characters. |
| `reason`     | NOT NULL | Why the point was rejected.                |
| `fetched_at` | NOT NULL |                                            |

### Roles

`rio_ingest` is `NOLOGIN`. It can `USAGE` the public schema, `SELECT` and `INSERT` into `readings`, and `UPDATE` only `level_m` and `fetched_at`. It can `INSERT` into `ingest_runs` and `rejected_readings`, including `USAGE` on their identity sequences. It has no `DELETE`, no `TRUNCATE`, and no DDL.

`rio_read` is `NOLOGIN`. It can `SELECT` from `readings` and `ingest_runs` only, plus `USAGE` on the public schema so those grants work if `PUBLIC` loses schema usage.

`REVOKE CREATE ON SCHEMA public FROM PUBLIC` removes the public schema's default create right.

## 3. Create the login roles

Generate a separate password for each login role. Do not reuse a password. Do not commit either password, and do not put them in this pull request.

```bash
openssl rand -base64 32 | tr -d '\n'
```

Open `db/manual/create_login_roles.sql`. Replace the two `REPLACE_WITH_GENERATED_PASSWORD` assignments (`pwd_gh` and `pwd_vercel`) with those passwords. Leave the guard alone. The script stops if a placeholder is still there. Run it in the SQL editor as the owner. Running it again updates the passwords and memberships.

`rio_ingest_gh` is `LOGIN` and a member of `rio_ingest` (`IN ROLE rio_ingest`).

`rio_ingest_vercel` is `LOGIN` and a member of `rio_read` (`IN ROLE rio_read`).

### Open question

`rio_ingest_vercel`'s privileges were not specified. This script only makes it a login member of `rio_read`. Whether it should instead inherit `rio_ingest`, both roles, or neither is undecided.

### psql `:'password'` variant

The Neon SQL editor does not expand psql variables. From `psql`, as the owner, you can create one login role without editing the file. Run it once per role, with a new password each time:

```bash
psql "$OWNER_DATABASE_URL" -v ON_ERROR_STOP=1 \
  -v password="$(openssl rand -base64 32 | tr -d '\n')" \
  <<'SQL'
CREATE ROLE rio_ingest_gh LOGIN PASSWORD :'password' IN ROLE rio_ingest;
SQL
```

Use another generated password for `rio_ingest_vercel` ... `IN ROLE rio_read`. This variant has no placeholder guard.

## 4. Build the GitHub connection string later

The ingest connection string is for `rio_ingest_gh`, with `sslmode=require`:

```text
postgresql://rio_ingest_gh:PASSWORD@HOST/DATABASE?sslmode=require
```

`HOST` and `DATABASE` come from the Neon dashboard's owner connection string. Do not disable certificate verification.

That string goes to GitHub as a secret later, through a secure form. It does not belong in this pull request, and this repository does not create the secret.

## Upsert

`src/db/upsert-readings.sql` inserts a batch with `unnest` of five parallel arrays (`source`, `station_id`, `observed_at`, `level_m`, `fetched_at`). The arrays must be the same length.

`ON CONFLICT (source, station_id, observed_at) DO UPDATE` sets `level_m` and `fetched_at` only when `level_m` is distinct. `RETURNING (xmax = 0) AS inserted` returns written rows:
- `inserted` = returned rows where `inserted` is true
- `updated` = returned rows where `inserted` is false
- `unchanged` = input row count minus returned row count

An unchanged level does not bump `fetched_at` and does not return a row.

## Migration runner

`scripts/migrate.ts` is for local or owner use. It reads `DATABASE_URL` and applies `db/migrations/*.sql` in filename order. It records each file in `schema_migrations (filename primary key, applied_at)` and skips filenames that are already there. Each file commits in one transaction together with that row, including `CREATE ROLE`.

CI does not run this script. The script refuses to start when `CI=true`, so it cannot be pointed at Neon from GitHub Actions.

```bash
DATABASE_URL="postgresql://OWNER:PASSWORD@HOST/DATABASE?sslmode=require" npm run migrate
```

Use the owner role. `rio_ingest_gh` cannot create tables or roles. Do not set `sslmode=disable`.
