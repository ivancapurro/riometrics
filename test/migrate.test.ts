import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

import {
  assertDatabaseUrl,
  listMigrationFilenames,
  redactSecrets,
  splitSql,
} from "../scripts/migrate.ts";

const root = new URL("..", import.meta.url);

function readRepoFile(path: string): string {
  return readFileSync(new URL(path, root), "utf8");
}

test("migration files sort in filename order and split without cutting dollar quotes", () => {
  const filenames = listMigrationFilenames(readdirSync(new URL("db/migrations/", root)));
  assert.deepEqual(filenames, [
    "0001_init.sql",
    "0002_roles.sql",
    "0003_hardening.sql",
    "0004_guards.sql",
  ]);

  const initStatements = splitSql(readRepoFile("db/migrations/0001_init.sql"));
  assert.equal(initStatements.length, 3);
  assert.match(initStatements[0] ?? "", /CREATE TABLE IF NOT EXISTS readings/);
  assert.match(initStatements[1] ?? "", /CREATE TABLE IF NOT EXISTS ingest_runs/);
  assert.match(initStatements[2] ?? "", /CREATE TABLE IF NOT EXISTS rejected_readings/);

  const roleStatements = splitSql(readRepoFile("db/migrations/0002_roles.sql"));
  assert.match(roleStatements[0] ?? "", /CREATE ROLE rio_ingest NOLOGIN/);
  assert.match(roleStatements[0] ?? "", /CREATE ROLE rio_read NOLOGIN/);
  assert.ok(roleStatements.length >= 3);
  for (const statement of roleStatements.slice(1)) {
    assert.doesNotMatch(statement, /\bcreate\s+role\b/i);
  }

  const hardening = readRepoFile("db/migrations/0003_hardening.sql");
  const hardeningStatements = splitSql(hardening);
  assert.ok(hardeningStatements.length >= 4);
  assert.match(hardening, /REVOKE ALL ON DATABASE/);
  assert.match(hardening, /GRANT CONNECT ON DATABASE/);
  assert.match(hardening, /pg_get_serial_sequence\('ingest_runs', 'id'\)/);
  assert.match(hardening, /pg_get_serial_sequence\('rejected_readings', 'id'\)/);
  assert.match(hardening, /REVOKE USAGE ON SEQUENCE/);
  assert.match(hardening, /ALTER COLUMN finished_at SET NOT NULL/);
  assert.match(hardening, /ALTER COLUMN ok SET NOT NULL/);
  assert.match(hardening, /finished_at >= started_at/);
  assert.match(hardening, /points_inserted >= 0/);
  assert.match(hardening, /points_updated >= 0/);
  assert.match(hardening, /points_rejected >= 0/);
  assert.match(hardening, /ALTER COLUMN station_id DROP NOT NULL/);
  assert.match(hardening, /length\(reason\) <= 500/);
  assert.match(hardening, /pg_constraint/);
  assert.doesNotMatch(hardening, /pg_has_role/);
  assert.doesNotMatch(hardening, /grantee = 0/);

  const guards = readRepoFile("db/migrations/0004_guards.sql");
  const guardStatements = splitSql(guards);
  assert.equal(guardStatements.length, 2);
  assert.match(guardStatements[0] ?? "", /pg_has_role\(current_user, owner_name, 'MEMBER'\)/);
  assert.match(guardStatements[0] ?? "", /pg_database/);
  assert.match(guardStatements[0] ?? "", /datdba/);
  assert.match(guardStatements[1] ?? "", /aclexplode\(database\.datacl\)/);
  assert.match(guardStatements[1] ?? "", /priv\.grantee = 0/);
  assert.doesNotMatch(guards, /\b(CREATE|ALTER|DROP|GRANT|REVOKE)\b/);
});

test("login script keeps a placeholder guard and does not embed a real password", () => {
  const sql = readRepoFile("db/manual/create_login_roles.sql");
  assert.equal(sql.split("REPLACE_WITH_GENERATED_PASSWORD").length - 1, 1);
  assert.match(sql, /'REPLACE_WITH_' \|\| 'GENERATED_PASSWORD'/);
  assert.match(sql, /CREATE ROLE rio_ingest_gh LOGIN/);
  assert.match(sql, /ALTER ROLE rio_ingest_gh WITH LOGIN PASSWORD %L/);
  assert.doesNotMatch(sql, /ALTER ROLE rio_ingest_gh WITH[^']*NOSUPERUSER/);
  assert.doesNotMatch(sql, /ALTER ROLE rio_ingest_gh WITH[^']*NOCREATEDB/);
  assert.doesNotMatch(sql, /ALTER ROLE rio_ingest_gh WITH[^']*NOCREATEROLE/);
  assert.match(sql, /IN ROLE rio_ingest/);
  assert.match(sql, /openssl rand -hex 32/);
  const readme = readRepoFile("db/README.md");
  let position = -1;
  for (const name of ["0001_init.sql", "0002_roles.sql", "0003_hardening.sql", "0004_guards.sql"]) {
    const next = readme.indexOf(name);
    assert.ok(next > position, name);
    position = next;
  }
  assert.match(readme, /SQL-editor history may keep anything typed there/);
  assert.match(readme, /umask 077/);
  assert.match(readme, /\\set password `cat pw\.txt`/);
  assert.match(readme, /psql "\$OWNER_DATABASE_URL" -v ON_ERROR_STOP=1 -f create_login_roles\.sql/);
  assert.doesNotMatch(sql, /rio_ingest_vercel/);
  assert.doesNotMatch(sql, /pwd_vercel/);
  assert.doesNotMatch(sql, /rio_read/);
  assert.doesNotMatch(sql, /base64/);
  assert.doesNotMatch(sql, /postgres(ql)?:\/\//);
});

test("ci read login is created only in the db tests", () => {
  const check = readRepoFile("db/tests/check.sh");
  const manual = readRepoFile("db/manual/create_login_roles.sql");
  const readTest = readRepoFile("db/tests/as_read.sql");
  const workflow = readRepoFile(".github/workflows/ci.yml");
  assert.match(check, /rio_read_ci/);
  assert.match(readTest, /rio_read_ci/);
  assert.doesNotMatch(manual, /rio_read_ci/);
  assert.doesNotMatch(readTest, /rio_ingest_vercel/);
  assert.match(check, /psql_as rio_read_ci/);
  assert.match(check, /CREATE ROLE rio_owner LOGIN CREATEDB CREATEROLE NOSUPERUSER/);
  assert.match(check, /psql_as rio_owner/);
  assert.match(check, /db\/migrations\/0004_guards\.sql/);
  assert.match(check, /login script applied twice as rio_owner/);
  assert.equal(workflow.split("persist-credentials: false").length - 1, 2);
  assert.match(workflow, /image: postgres:17@sha256:[0-9a-f]{64} # postgres:17/);
  assert.doesNotMatch(workflow, /apt-get/);
  assert.doesNotMatch(workflow, /postgresql-client/);
  assert.match(workflow, /permissions:\n {2}contents: read/);
});

test("upsert SQL matches the conflict and count contract", () => {
  const sql = readRepoFile("src/db/upsert-readings.sql");
  assert.match(sql, /ON CONFLICT \(source, station_id, observed_at\) DO UPDATE/);
  assert.match(sql, /level_m = EXCLUDED\.level_m/);
  assert.match(sql, /fetched_at = EXCLUDED\.fetched_at/);
  assert.match(sql, /WHERE readings\.level_m IS DISTINCT FROM EXCLUDED\.level_m/);
  assert.match(sql, /RETURNING \(xmax = 0\) AS inserted/);
  assert.match(sql, /unchanged = number of input rows minus number of returned rows/);
});

test("DATABASE_URL checks reject disabled TLS without echoing the secret", () => {
  assert.throws(() => assertDatabaseUrl("https://example.test/db"), /postgres/);
  assert.throws(
    () =>
      assertDatabaseUrl("postgresql://user:supersecret@db.example.test/riometrics?sslmode=disable"),
    /must not disable TLS/,
  );
  assert.doesNotThrow(() =>
    assertDatabaseUrl("postgresql://user:supersecret@db.example.test/riometrics?sslmode=require"),
  );

  const databaseUrl = "postgresql://user:supersecret@db.example.test/riometrics?sslmode=require";
  const redacted = redactSecrets(
    `failed for ${databaseUrl} with password supersecret`,
    databaseUrl,
  );
  assert.equal(redacted.includes("supersecret"), false);
  assert.equal(redacted.includes(databaseUrl), false);
  assert.match(redacted, /\[redacted\]/);
});
