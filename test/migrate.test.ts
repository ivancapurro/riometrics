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
  assert.deepEqual(filenames, ["0001_init.sql", "0002_roles.sql"]);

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
});

test("login script keeps a placeholder guard and does not embed a real password", () => {
  const sql = readRepoFile("db/manual/create_login_roles.sql");
  assert.equal(sql.split("REPLACE_WITH_GENERATED_PASSWORD").length - 1, 2);
  assert.match(sql, /'REPLACE_WITH_' \|\| 'GENERATED_PASSWORD'/);
  assert.match(sql, /IN ROLE rio_ingest/);
  assert.match(sql, /IN ROLE rio_read/);
  assert.doesNotMatch(sql, /postgres(ql)?:\/\//);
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
