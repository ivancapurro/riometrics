import { realpathSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { neon } from "@neondatabase/serverless";

const migrationsDir = join(dirname(fileURLToPath(import.meta.url)), "../db/migrations");

const schemaMigrationsSql = `
CREATE TABLE IF NOT EXISTS schema_migrations (
  filename text PRIMARY KEY,
  applied_at timestamptz NOT NULL
)
`;

export function splitSql(sql: string): string[] {
  const statements: string[] = [];
  let current = "";
  let index = 0;

  while (index < sql.length) {
    const char = sql[index];
    if (char === "-" && sql[index + 1] === "-") {
      const end = sql.indexOf("\n", index);
      const comment = end === -1 ? sql.slice(index) : sql.slice(index, end + 1);
      current += comment;
      index += comment.length;
      continue;
    }
    if (char === "/" && sql[index + 1] === "*") {
      const end = sql.indexOf("*/", index + 2);
      if (end === -1) {
        throw new Error("unterminated block comment in migration SQL");
      }
      current += sql.slice(index, end + 2);
      index = end + 2;
      continue;
    }
    if (char === "'") {
      const end = consumeQuoted(sql, index, "'");
      current += sql.slice(index, end);
      index = end;
      continue;
    }
    if (char === '"') {
      const end = consumeQuoted(sql, index, '"');
      current += sql.slice(index, end);
      index = end;
      continue;
    }
    if (char === "$") {
      const tag = readDollarTag(sql, index);
      if (tag !== null) {
        const end = sql.indexOf(tag, index + tag.length);
        if (end === -1) {
          throw new Error("unterminated dollar quote in migration SQL");
        }
        current += sql.slice(index, end + tag.length);
        index = end + tag.length;
        continue;
      }
    }
    if (char === ";") {
      pushStatement(statements, current);
      current = "";
      index += 1;
      continue;
    }
    current += char;
    index += 1;
  }

  pushStatement(statements, current);
  return statements;
}

export function listMigrationFilenames(names: readonly string[]): string[] {
  return names
    .filter((name) => name.endsWith(".sql"))
    .sort((left, right) => left.localeCompare(right, "en"));
}

export function assertDatabaseUrl(databaseUrl: string): void {
  let url: URL;
  try {
    url = new URL(databaseUrl);
  } catch {
    throw new Error("DATABASE_URL is not a valid URL");
  }
  if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
    throw new Error("DATABASE_URL must use the postgres or postgresql scheme");
  }
  if (url.username === "" || url.hostname === "" || url.pathname === "" || url.pathname === "/") {
    throw new Error("DATABASE_URL must include a user, host, and database name");
  }
  if (url.searchParams.get("sslmode")?.toLowerCase() === "disable") {
    throw new Error("DATABASE_URL must not disable TLS (sslmode=disable)");
  }
}

export function redactSecrets(message: string, databaseUrl: string): string {
  let redacted = databaseUrl === "" ? message : message.split(databaseUrl).join("[redacted]");
  try {
    const password = new URL(databaseUrl).password;
    if (password !== "") {
      redacted = redacted.split(password).join("[redacted]");
      try {
        const decoded = decodeURIComponent(password);
        if (decoded !== "") {
          redacted = redacted.split(decoded).join("[redacted]");
        }
      } catch {
        // The password is not percent-encoded. The raw value is already covered.
      }
    }
  } catch {
    // An invalid URL is rejected before connect and is not copied into the error.
  }
  return redacted;
}

function pushStatement(statements: string[], current: string): void {
  const trimmed = current.trim();
  if (trimmed.length > 0) {
    statements.push(trimmed);
  }
}

function consumeQuoted(sql: string, start: number, quote: "'" | '"'): number {
  let index = start + 1;
  while (index < sql.length) {
    if (sql[index] === quote && sql[index + 1] === quote) {
      index += 2;
      continue;
    }
    if (sql[index] === quote) {
      return index + 1;
    }
    index += 1;
  }
  throw new Error("unterminated string in migration SQL");
}

function readDollarTag(sql: string, start: number): string | null {
  const match = /^\$[A-Za-z0-9_]*\$/.exec(sql.slice(start));
  return match?.[0] ?? null;
}

function isDirectRun(): boolean {
  const entry = process.argv[1];
  if (entry === undefined) {
    return false;
  }
  return realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url));
}

async function main(): Promise<void> {
  if (process.env.CI === "true") {
    throw new Error("scripts/migrate.ts must not run in CI");
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (databaseUrl === undefined || databaseUrl.trim() === "") {
    throw new Error("DATABASE_URL is required");
  }
  assertDatabaseUrl(databaseUrl);

  const sql = neon(databaseUrl);
  try {
    await sql.query(schemaMigrationsSql);
    const filenames = listMigrationFilenames(await readdir(migrationsDir));
    for (const filename of filenames) {
      const found: unknown = await sql.query(
        "SELECT filename FROM schema_migrations WHERE filename = $1",
        [filename],
      );
      if (!Array.isArray(found)) {
        throw new Error(`schema_migrations lookup for ${filename} did not return rows`);
      }
      if (found.length > 0) {
        console.log(`skip ${filename}`);
        continue;
      }

      const text = await readFile(join(migrationsDir, filename), "utf8");
      const statements = splitSql(text);
      if (statements.length === 0) {
        throw new Error(`${filename} has no SQL statements`);
      }
      await sql.transaction((txn) => [
        ...statements.map((statement) => txn.query(statement)),
        txn.query("INSERT INTO schema_migrations (filename, applied_at) VALUES ($1, now())", [
          filename,
        ]),
      ]);
      console.log(`applied ${filename}`);
    }
  } catch (error) {
    throw new Error(
      redactSecrets(error instanceof Error ? error.message : String(error), databaseUrl),
    );
  }
}

if (isDirectRun()) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(message);
    process.exitCode = 1;
  });
}
