import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = new URL("..", import.meta.url);

function readRepoFile(path: string): string {
  return readFileSync(new URL(path, root), "utf8");
}

function ingestSource(): string {
  const dir = fileURLToPath(new URL("../src/ingest/", import.meta.url));
  return readdirSync(dir)
    .filter((name) => name.endsWith(".ts"))
    .map((name) => readFileSync(join(dir, name), "utf8"))
    .join("\n");
}

test("ingest source does not parse levels with parseFloat or Number", () => {
  const source = ingestSource();
  assert.doesNotMatch(source, /parseFloat/);
  assert.doesNotMatch(source, /Number\(/);
});

test("neon store puts upsert and rejected rows in one transaction array", () => {
  const source = readRepoFile("src/ingest/neon-store.ts");
  assert.match(source, /sql\.transaction\(\s*\[/);
  const persistStart = source.indexOf("async function persistBatch");
  const insertStart = source.indexOf("async function insertRun");
  assert.ok(persistStart >= 0 && insertStart > persistStart);
  const persist = source.slice(persistStart, insertStart);
  assert.match(persist, /sql\.transaction\(\s*\[/);
  assert.match(persist, /INSERT_REJECTED_SQL/);
  assert.doesNotMatch(persist, /ingest_runs/);
  assert.match(source.slice(insertStart), /INSERT_RUN_SQL/);
  assert.doesNotMatch(source, /forceDisablePgSSL/);
  assert.doesNotMatch(source, /rejectUnauthorized/);
  assert.doesNotMatch(source, /NODE_TLS_REJECT_UNAUTHORIZED/);
  assert.doesNotMatch(source, /sslmode=disable/);
  assert.doesNotMatch(source, /localtest\.me/);
  assert.doesNotMatch(source, /4444/);
});

test("ci db job pins the local neon http proxy by digest on ubuntu", () => {
  const workflow = readRepoFile(".github/workflows/ci.yml");
  assert.match(workflow, /ghcr\.io\/timowilhelm\/local-neon-http-proxy@sha256:[0-9a-f]{64}/);
  assert.match(workflow, /runs-on: ubuntu-latest/);
  assert.doesNotMatch(workflow, /schedule:/);
  assert.doesNotMatch(workflow, /\bcron\b/);
  assert.doesNotMatch(workflow, /sslmode=disable/);
  assert.doesNotMatch(workflow, /NODE_TLS_REJECT_UNAUTHORIZED/);
  assert.doesNotMatch(workflow, /rejectUnauthorized/);
});

test("ingest cli does not disable tls or print the database url", () => {
  const cli = readRepoFile("scripts/ingest.ts");
  assert.match(cli, /assertTlsDatabaseUrl/);
  assert.doesNotMatch(cli, /fetchEndpoint/);
  assert.doesNotMatch(cli, /neonConfig/);
  assert.doesNotMatch(cli, /rejectUnauthorized/);
  assert.doesNotMatch(cli, /NODE_TLS_REJECT_UNAUTHORIZED/);
  assert.doesNotMatch(cli, /console\.(log|error|debug|info)\([^)\n]*DATABASE_URL/);
});
