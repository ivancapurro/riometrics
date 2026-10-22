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

const migrationFilenames = [
  "0001_init.sql",
  "0002_roles.sql",
  "0003_hardening.sql",
  "0004_guards.sql",
  "0005_guards_v2.sql",
] as const;

const driftedRoleAttributes = [
  "rolsuper",
  "rolcreatedb",
  "rolcreaterole",
  "rolreplication",
  "rolbypassrls",
] as const;

function readRepoFile(path: string): string {
  return readFileSync(new URL(path, root), "utf8");
}

function sqlStatements(path: string): string[] {
  return splitSql(readRepoFile(path));
}

test("migration files sort in filename order and split without cutting dollar quotes", () => {
  const filenames = listMigrationFilenames(readdirSync(new URL("db/migrations/", root)));
  assert.deepEqual(filenames, [...migrationFilenames]);

  const initStatements = sqlStatements("db/migrations/0001_init.sql");
  assert.equal(initStatements.length, 3);
  assert.match(initStatements[0] ?? "", /CREATE TABLE IF NOT EXISTS readings/);
  assert.match(initStatements[1] ?? "", /CREATE TABLE IF NOT EXISTS ingest_runs/);
  assert.match(initStatements[2] ?? "", /CREATE TABLE IF NOT EXISTS rejected_readings/);
});

test("0002 creates both group roles once", () => {
  const roleStatements = sqlStatements("db/migrations/0002_roles.sql");
  assert.match(roleStatements[0] ?? "", /CREATE ROLE rio_ingest NOLOGIN/);
  assert.match(roleStatements[0] ?? "", /CREATE ROLE rio_read NOLOGIN/);
  assert.ok(roleStatements.length >= 3);
  for (const statement of roleStatements.slice(1)) {
    assert.doesNotMatch(statement, /\bcreate\s+role\b/i);
  }
});

test("0003 revokes PUBLIC database access and sequence usage", () => {
  const hardening = readRepoFile("db/migrations/0003_hardening.sql");
  assert.ok(sqlStatements("db/migrations/0003_hardening.sql").length >= 4);
  assert.match(hardening, /REVOKE ALL ON DATABASE/);
  assert.match(hardening, /GRANT CONNECT ON DATABASE/);
  assert.match(hardening, /pg_get_serial_sequence\('ingest_runs', 'id'\)/);
  assert.match(hardening, /pg_get_serial_sequence\('rejected_readings', 'id'\)/);
  assert.match(hardening, /REVOKE USAGE ON SEQUENCE/);
  assert.doesNotMatch(hardening, /pg_has_role/);
  assert.doesNotMatch(hardening, /grantee = 0/);
});

test("0003 adds the finished-run and rejected-reading checks", () => {
  const hardening = readRepoFile("db/migrations/0003_hardening.sql");
  assert.match(hardening, /ALTER COLUMN finished_at SET NOT NULL/);
  assert.match(hardening, /ALTER COLUMN ok SET NOT NULL/);
  assert.match(hardening, /finished_at >= started_at/);
  assert.match(hardening, /points_inserted >= 0/);
  assert.match(hardening, /points_updated >= 0/);
  assert.match(hardening, /points_rejected >= 0/);
  assert.match(hardening, /ALTER COLUMN station_id DROP NOT NULL/);
  assert.match(hardening, /length\(reason\) <= 500/);
  assert.match(hardening, /pg_constraint/);
});

test("0004 guards require MEMBER on the owner name and read datacl directly", () => {
  const guards = readRepoFile("db/migrations/0004_guards.sql");
  const guardStatements = splitSql(guards);
  assert.equal(guardStatements.length, 2);
  assert.match(guardStatements[0] ?? "", /pg_has_role\(current_user, owner_name, 'MEMBER'\)/);
  assert.match(guardStatements[0] ?? "", /owner_name IS NULL/);
  assert.match(guardStatements[1] ?? "", /aclexplode\(database\.datacl\)/);
  assert.match(guardStatements[1] ?? "", /priv\.grantee = 0/);
  assert.doesNotMatch(guards, /acldefault/);
  assert.doesNotMatch(guards, /\b(CREATE|ALTER|DROP|GRANT|REVOKE)\b/i);
});

test("0005 guards require USAGE of the owner and expand a NULL datacl", () => {
  const guards = readRepoFile("db/migrations/0005_guards_v2.sql");
  const guardStatements = splitSql(guards);
  assert.equal(guardStatements.length, 2);
  assert.match(guardStatements[0] ?? "", /usage_privilege constant text := 'USAGE'/);
  assert.match(guardStatements[0] ?? "", /pg_has_role\(current_user, datdba, usage_privilege\)/);
  assert.doesNotMatch(guardStatements[0] ?? "", /owner_name IS NULL/);
  assert.doesNotMatch(guards, /'MEMBER'/);
  assert.match(guardStatements[1] ?? "", /database_acl_kind constant "char" := 'd'/);
  assert.match(guardStatements[1] ?? "", /public_grantee constant oid := 0/);
  assert.match(guardStatements[1] ?? "", /acldefault\(database_acl_kind, database\.datdba\)/);
  assert.match(guardStatements[1] ?? "", /priv\.grantee = public_grantee/);
  assert.match(guards, /A NULL datacl means default privileges/);
  assert.doesNotMatch(guards, /\b(CREATE|ALTER|DROP|GRANT|REVOKE)\b/i);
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
  assert.doesNotMatch(sql, /rio_ingest_vercel/);
  assert.doesNotMatch(sql, /pwd_vercel/);
  assert.doesNotMatch(sql, /rio_read/);
  assert.doesNotMatch(sql, /base64/);
  assert.doesNotMatch(sql, /postgres(ql)?:\/\//);
});

test("login script raises when rio_ingest_gh attributes have drifted", () => {
  const sql = readRepoFile("db/manual/create_login_roles.sql");
  for (const attribute of driftedRoleAttributes) {
    assert.match(sql, new RegExp(attribute));
  }
  assert.match(sql, /rio_ingest_gh has drifted attributes/);
});

test("readme lists migrations from 0001 through 0005", () => {
  const readme = readRepoFile("db/README.md");
  let position = -1;
  for (const name of migrationFilenames) {
    const next = readme.indexOf(name);
    assert.ok(next > position, name);
    position = next;
  }
  assert.match(readme, /SQL-editor history may keep anything typed there/);
});

test("readme explains that a NULL datacl still grants PUBLIC", () => {
  const readme = readRepoFile("db/README.md");
  const nullDatacl =
    "A NULL `datacl` means default privileges, which give `PUBLIC` `CONNECT` and `TEMP`";
  assert.match(readme, new RegExp(nullDatacl));
  assert.match(
    readme,
    /aclexplode\(coalesce\(database\.datacl, acldefault\('d', database\.datdba\)\)\)/,
  );
  assert.match(readme, /pg_has_role\(current_user, datdba, 'USAGE'\)/);
});

test("readme rotation block keeps the password file private", () => {
  const readme = readRepoFile("db/README.md");
  assert.match(readme, /outside any git working tree/);
  assert.match(readme, /chmod 600/);
  assert.match(readme, /umask 077/);
  assert.match(readme, /\\set password `cat pw\.txt`/);
  assert.match(readme, /use the rotation block below/);
  assert.match(readme, /ALTER ROLE rio_ingest_gh WITH LOGIN PASSWORD :'password'/);
  assert.match(readme, /rm -f pw\.txt/);
  assert.match(
    readme,
    /psql "\$OWNER_DATABASE_URL" -v ON_ERROR_STOP=1 -v SHOW_CONTEXT=never -f "\$HOME\/create_login_roles\.sql"/,
  );
});

test("readme psql commands hide error context", () => {
  const readme = readRepoFile("db/README.md");
  const psqlCommands = readme.match(/^psql .+$/gm) ?? [];
  const commandsBeyondMigrations = 3;
  assert.ok(psqlCommands.length >= migrationFilenames.length + commandsBeyondMigrations);
  for (const command of psqlCommands) {
    assert.match(command, /SHOW_CONTEXT=never/);
  }
});

test("ci read login is created only in the db tests", () => {
  const check = readRepoFile("db/tests/check.sh");
  const manual = readRepoFile("db/manual/create_login_roles.sql");
  const readTest = readRepoFile("db/tests/as_read.sql");
  assert.match(check, /rio_read_ci/);
  assert.match(readTest, /rio_read_ci/);
  assert.doesNotMatch(manual, /rio_read_ci/);
  assert.doesNotMatch(readTest, /rio_ingest_vercel/);
  assert.match(check, /psql_as rio_read_ci/);
  assert.match(check, /CREATE ROLE rio_owner LOGIN CREATEDB CREATEROLE NOSUPERUSER/);
  assert.match(check, /psql_as rio_owner/);
  assert.match(check, /db\/migrations\/0004_guards\.sql/);
  assert.match(check, /login script applied twice as rio_owner/);
});

test("ci workflow pins postgres 17 and stays read-only", () => {
  const workflow = readRepoFile(".github/workflows/ci.yml");
  const credentialOptOuts = 2;
  assert.equal(workflow.split("persist-credentials: false").length - 1, credentialOptOuts);
  assert.match(workflow, /image: postgres:17@sha256:[0-9a-f]{64} # postgres:17/);
  assert.doesNotMatch(workflow, /apt-get/);
  assert.doesNotMatch(workflow, /postgresql-client/);
  assert.match(workflow, /permissions:\n {2}contents: read/);
});

test("check.sh rejects a NULL datacl and a drifted login role", () => {
  const check = readRepoFile("db/tests/check.sh");
  const snapshot = readRepoFile("db/tests/snapshot.sql");
  assert.match(check, /db\/migrations\/0005_guards_v2\.sql/);
  assert.match(check, /0004 alone passes/);
  assert.match(check, /datacl IS NULL/);
  assert.match(check, /drifted attributes/);
  assert.match(check, /ALTER ROLE rio_ingest_gh WITH NOCREATEDB/);
  assert.match(snapshot, /'rio_ingest', 'rio_read', 'rio_ingest_gh'/);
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
