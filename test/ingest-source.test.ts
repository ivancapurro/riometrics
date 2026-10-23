import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { isLevelText, levelHundredths } from "../src/ingest/decimal.ts";
import { quoteValorNumbers } from "../src/ingest/ina-source.ts";

const root = new URL("..", import.meta.url);

function readRepoFile(path: string): string {
  return readFileSync(new URL(path, root), "utf8");
}

const HUNDREDTHS_OF_ONE_POINT_FIVE = 150n;

test("keeps a level whose float form would drop a trailing zero", () => {
  assert.equal(quoteValorNumbers('{"valor":4.10}'), '{"valor":"4.10"}');
  assert.equal(isLevelText("4.10"), true);
  assert.equal(levelHundredths("4.10"), 410n);
  assert.equal(levelHundredths("1.50"), HUNDREDTHS_OF_ONE_POINT_FIVE);
  assert.equal(levelHundredths("1.5"), HUNDREDTHS_OF_ONE_POINT_FIVE);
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
  assert.match(cli, /readTlsDatabaseUrl/);
  assert.doesNotMatch(cli, /fetchEndpoint/);
  assert.doesNotMatch(cli, /neonConfig/);
  assert.doesNotMatch(cli, /rejectUnauthorized/);
  assert.doesNotMatch(cli, /NODE_TLS_REJECT_UNAUTHORIZED/);
  assert.doesNotMatch(cli, /console\.(log|error|debug|info)\([^)\n]*DATABASE_URL/);
});
