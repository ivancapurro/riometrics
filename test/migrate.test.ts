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

const driftPredicate =
  /IF EXISTS \([\s\S]*?rolname = 'rio_ingest_gh'[\s\S]*?OR rolbypassrls[\s\S]*?\) THEN\s+RAISE EXCEPTION/;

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
  assert.equal(roleStatements.length, 9);
  for (const statement of roleStatements.slice(1)) {
    assert.doesNotMatch(statement, /\bcreate\s+role\b/i);
  }
});

test("0003 revokes PUBLIC database access and sequence usage", () => {
  const hardening = readRepoFile("db/migrations/0003_hardening.sql");
  assert.equal(sqlStatements("db/migrations/0003_hardening.sql").length, 6);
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
  assert.match(guardStatements[0] ?? "", /pg_has_role\(current_user, owner_oid, 'USAGE'\)/);
  assert.match(
    guardStatements[0] ?? "",
    /cannot act as the database owner % \(needs a membership with INHERIT TRUE\)/,
  );
  assert.doesNotMatch(guardStatements[0] ?? "", /owner_name IS NULL/);
  assert.doesNotMatch(guardStatements[0] ?? "", /usage_privilege/);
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
  assert.match(
    sql,
    /CREATE ROLE rio_ingest_gh LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS/,
  );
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
  const found = sql.match(driftPredicate);
  assert.ok(found);
  const predicateSql = found[0] ?? "";
  for (const attribute of driftedRoleAttributes) {
    assert.match(predicateSql, new RegExp(attribute));
  }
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
  assert.match(readme, /`0005_guards_v2\.sql` replaces `0004_guards\.sql`/);
  assert.match(readme, /migrations already on main are not edited/);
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

test("readme says a failed login script leaves the password in Neon logs", () => {
  const readme = readRepoFile("db/README.md");
  assert.match(readme, /password stays in Neon's logs \(`SHOW_CONTEXT=never` does not remove it\)/);
});

test("private login-script copy is chmod 600 and outside git", () => {
  const readme = readRepoFile("db/README.md");
  assert.match(readme, /outside any git working tree/);
  assert.match(readme, /chmod 600/);
  assert.match(readme, /umask 077/);
  assert.match(readme, /edit pwd_gh in "\$HOME\/create_login_roles\.sql" now/);
  assert.match(
    readme,
    /psql "\$OWNER_DATABASE_URL" -v ON_ERROR_STOP=1 -v SHOW_CONTEXT=never -f "\$HOME\/create_login_roles\.sql"/,
  );
});

test("readme rotation block points at section 4 and rolls back drift", () => {
  const readme = readRepoFile("db/README.md");
  const start = readme.indexOf("### Rotate an existing password");
  const end = readme.indexOf("\n## ", start);
  const rotation = readme.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(rotation, /deleted after the GitHub secret is updated \(section 4\)/);
  assert.match(rotation, /rebuild the connection string \(section 4\)/);
  assert.doesNotMatch(rotation, /^rm -f pw\.txt$/m);
  assert.match(rotation, /-1 -f - <</);
  assert.match(rotation, /ALTER ROLE rio_ingest_gh WITH LOGIN PASSWORD :'password'/);
  assert.match(rotation, driftPredicate);
});

test("password creation and rotation set umask 077 inside a subshell", () => {
  const readme = readRepoFile("db/README.md");
  const creationStart = readme.indexOf("### psql `:'password'` variant");
  const rotationStart = readme.indexOf("### Rotate an existing password");
  const rotationEnd = readme.indexOf("\n## ", rotationStart);
  const privateUmask =
    /\(\n {2}umask 077\n {2}openssl rand -hex 32 > "\$HOME\/rio_ingest_gh\.pw"\n\)/;
  const blocks = [
    readme.slice(creationStart, rotationStart),
    readme.slice(rotationStart, rotationEnd),
  ];
  for (const block of blocks) {
    assert.match(block, privateUmask);
  }
});

test("readme single-transaction stdin uses psql -1 -f -", () => {
  const readme = readRepoFile("db/README.md");
  const commands = readme.match(/^psql .*-1 .*<<.+$/gm) ?? [];
  assert.equal(commands.length, 1);
  for (const command of commands) {
    assert.match(command, /-1 -f - <</);
  }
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
  assert.match(check, /drifted_attribute="CREATEDB"/);
  assert.match(check, /ALTER ROLE rio_ingest_gh WITH NO\$\{drifted_attribute\}/);
  assert.match(snapshot, /'rio_ingest', 'rio_read', 'rio_ingest_gh'/);
  assert.match(snapshot, /rolreplication::text, rolbypassrls::text/);
});

test("check.sh shows 0004 passing INHERIT FALSE and 0005 failing it", () => {
  const check = readRepoFile("db/tests/check.sh");
  const nonMember = check.indexOf('expect_failure \\\n  "0005 non-member"');
  const grant = check.indexOf("GRANT rio_owner TO rio_not_owner WITH INHERIT FALSE");
  const pass0004 = check.indexOf(
    'psql_as rio_not_owner "ci-only-not-a-secret-not-owner" -f db/migrations/0004_guards.sql\necho "0004 passes for an INHERIT FALSE member while datacl is NULL"',
  );
  const inheritFalse = check.indexOf('expect_failure \\\n  "0005 INHERIT FALSE member"');
  assert.ok(nonMember >= 0 && grant > nonMember && pass0004 > grant && inheritFalse > pass0004);
  assert.match(check, /owner_usage_error="cannot act as the database owner"/);
  assert.doesNotMatch(check, /owner_usage_error="[^"]*is not a member/);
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
