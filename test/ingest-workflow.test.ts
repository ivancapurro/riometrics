import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const root = new URL("..", import.meta.url);
const WORKFLOW_PATH = ".github/workflows/ingest.yml";
const INGEST_CRON = "17 14,16,18,22 * * *";
const ACTION_SHA_LENGTH = 40;
const PINNED_USE = /^ +- uses: \S+@[0-9a-f]{40} # \S+$/;
const STEP_START = /^ {6}- /;
const SECRET_REFERENCE = "secrets.RIO_INGEST_DATABASE_URL";
const TOP_PERMISSIONS = "permissions: {}";
const JOB_PERMISSIONS = "    permissions:\n      contents: read\n";
const CONCURRENCY = "concurrency:\n  group: ingest\n  cancel-in-progress: false\n";

function readRepoFile(path: string): string {
  try {
    return readFileSync(new URL(path, root), "utf8");
  } catch (error) {
    if (isEnoent(error)) {
      return "";
    }
    throw error;
  }
}

function isEnoent(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

function countOf(source: string, needle: string): number {
  return source.split(needle).length - 1;
}

function linesContaining(source: string, needle: string): string[] {
  return source.split("\n").filter((line) => line.includes(needle));
}

function stepsOf(source: string): string[] {
  const steps: string[] = [];
  let current: string[] = [];
  for (const line of source.split("\n")) {
    current = pushStep(steps, current, line);
  }
  if (current.length > 0) {
    steps.push(current.join("\n"));
  }
  return steps;
}

function pushStep(steps: string[], current: string[], line: string): string[] {
  if (STEP_START.test(line) && current.length > 0) {
    steps.push(current.join("\n"));
    return [line];
  }
  if (STEP_START.test(line) || current.length > 0) {
    return [...current, line];
  }
  return current;
}

function cliStep(source: string): string {
  return stepsOf(source).find((step) => step.includes("run: npm run ingest")) ?? "";
}

function actionPin(source: string, action: string): string {
  const line = source.split("\n").find((item) => item.includes(`${action}@`));
  const pin = line?.split("uses: ")[1];
  if (pin === undefined) {
    throw new Error(`missing pin for ${action}`);
  }
  return pin;
}

function section(text: string, heading: string, nextHeading: string): string {
  const start = text.indexOf(heading);
  const end = text.indexOf(nextHeading, start + heading.length);
  if (start < 0 || end < 0) {
    return "";
  }
  return text.slice(start, end);
}

function fencedBash(sectionText: string): string {
  const start = sectionText.indexOf("```bash\n");
  const end = sectionText.indexOf("```", start + "```bash\n".length);
  if (start < 0 || end < 0) {
    return "";
  }
  return sectionText.slice(start, end + "```".length);
}

test("ingest workflow permissions are empty at the top and contents read on the job", () => {
  const source = readRepoFile(WORKFLOW_PATH);

  assert.equal(countOf(source, TOP_PERMISSIONS), 1);
  assert.equal(countOf(source, "permissions:"), 2);
  assert.equal(source.includes(`${JOB_PERMISSIONS}    steps:\n`), true);
  assert.equal(source.includes("contents: write"), false);
});

test("ingest concurrency does not cancel a running job", () => {
  const source = readRepoFile(WORKFLOW_PATH);

  assert.equal(source.includes(CONCURRENCY), true);
  assert.equal(source.includes("cancel-in-progress: true"), false);
});

test("the ingest secret is referenced only in the CLI step env", () => {
  const source = readRepoFile(WORKFLOW_PATH);
  const cli = cliStep(source);
  const outside = source.replace(cli, "");

  assert.match(cli, /DATABASE_URL: \$\{\{ secrets\.RIO_INGEST_DATABASE_URL \}\}/);
  assert.equal(countOf(source, "env:"), 1);
  assert.equal(outside.includes(SECRET_REFERENCE), false);
  assert.equal(outside.includes("RIO_INGEST_DATABASE_URL"), false);
});

test("a non-zero ingest CLI fails the job", () => {
  const source = readRepoFile(WORKFLOW_PATH);

  assert.equal(cliStep(source).includes("run: npm run ingest"), true);
  assert.equal(source.includes("continue-on-error"), false);
  assert.equal(source.includes("|| true"), false);
});

test("the workflow does not print the environment", () => {
  const source = readRepoFile(WORKFLOW_PATH);

  assert.equal(cliStep(source).includes("run: npm run ingest"), true);
  assert.equal(source.includes("set -x"), false);
  assert.equal(source.includes("printenv"), false);
  assert.equal(/\becho\b/.test(source), false);
});

test("every action use is pinned to a 40-hex SHA", () => {
  const uses = linesContaining(readRepoFile(WORKFLOW_PATH), "uses:");

  assert.ok(uses.length >= 2);
  for (const line of uses) {
    assert.match(line, PINNED_USE);
    assert.equal(line.split("@")[1]?.split(" ")[0]?.length, ACTION_SHA_LENGTH);
  }
});

test("ingest reuses the checkout and setup-node SHAs from ci", () => {
  const ci = readRepoFile(".github/workflows/ci.yml");
  const ingest = readRepoFile(WORKFLOW_PATH);

  assert.equal(actionPin(ingest, "actions/checkout"), actionPin(ci, "actions/checkout"));
  assert.equal(actionPin(ingest, "actions/setup-node"), actionPin(ci, "actions/setup-node"));
});

test("setup-node does not enable a cache", () => {
  const setup = stepsOf(readRepoFile(WORKFLOW_PATH)).find((step) =>
    step.includes("actions/setup-node@"),
  );

  assert.equal(setup?.includes("cache:"), false);
  assert.equal(setup?.includes('node-version: "22"'), true);
});

test("ingest is scheduled at 14, 16, 18, and 22 UTC", () => {
  const source = readRepoFile(WORKFLOW_PATH);

  assert.equal(source.includes(`cron: "${INGEST_CRON}"`), true);
});

test("ingest runs on ubuntu-latest and stops after five minutes", () => {
  const source = readRepoFile(WORKFLOW_PATH);

  assert.equal(source.includes("runs-on: ubuntu-latest"), true);
  assert.deepEqual(linesContaining(source, "timeout-minutes:"), ["    timeout-minutes: 5"]);
  assert.equal(source.includes("windows-"), false);
  assert.equal(source.includes("macos-"), false);
});

test("manual dispatch passes optional dates straight through", () => {
  const source = readRepoFile(WORKFLOW_PATH);
  const cli = cliStep(source);

  assert.match(source, /workflow_dispatch:/);
  assert.equal(countOf(source, "required: false"), 2);
  assert.equal(countOf(source, "type: string"), 2);
  assert.match(cli, /INGEST_TIMESTART: \$\{\{ inputs\.INGEST_TIMESTART \}\}/);
  assert.match(cli, /INGEST_TIMEEND: \$\{\{ inputs\.INGEST_TIMEEND \}\}/);
});

test("npm run ingest starts scripts/ingest.ts", () => {
  const pkg = readRepoFile("package.json");

  assert.match(pkg, /"ingest": "node scripts\/ingest\.ts"/);
});

test("readme states the write-access risk and reuses the rotation block", () => {
  const readme = readRepoFile("README.md");
  const rotation = section(
    readRepoFile("db/README.md"),
    "### Rotate an existing password",
    "\n## ",
  );
  const fence = fencedBash(rotation);

  assert.match(readme, /anyone with write access can read/);
  assert.match(readme, /workflow of their own/);
  assert.match(readme, /ingest_runs/);
  assert.match(readme, /least privilege/);
  assert.equal(fence.length > 0, true);
  assert.equal(readme.includes(fence), true);
});
