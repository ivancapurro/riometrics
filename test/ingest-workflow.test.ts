import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const root = new URL("..", import.meta.url);
const WORKFLOW_PATH = ".github/workflows/ingest.yml";
const INGEST_CRON = "17 14,16,18,22 * * *";
const ACTION_SHA_LENGTH = 40;
const STEP_INDENT_SPACES = 6;
const INGEST_TIMEOUT_MINUTES = 5;
const NODE_MAJOR = "22";
const PINNED_USE = new RegExp(`^ +- uses: \\S+@[0-9a-f]{${ACTION_SHA_LENGTH}} # \\S+$`);
const STEP_START = new RegExp(`^ {${STEP_INDENT_SPACES}}- `);
const ON_KEY = /^ {2}([A-Za-z0-9_]+):/;
const TOP_LEVEL = /^\S/;
const SECRET_REFERENCE = "secrets.RIO_INGEST_DATABASE_URL";
const TOP_PERMISSIONS = "permissions: {}";
const JOB_PERMISSIONS = "    permissions:\n      contents: read\n";
const CONCURRENCY = "concurrency:\n  group: ingest\n  cancel-in-progress: false\n";
const MAIN_REF_GUARD = "if: github.ref == 'refs/heads/main'";
const PROD_INSTALL = "npm ci --omit=dev --ignore-scripts";
const SCHEDULED_TRIGGERS = ["schedule", "workflow_dispatch"];
const FORBIDDEN_TRIGGERS = ["push", "pull_request", "pull_request_target"];
const MISSING_REPO_FILE = "missing repo file";
const MEMBERSHIP_DRIFT = "rio_ingest_gh has drifted memberships";
const LOGIN_CONNECTION_LIMIT = "10";
const INGEST_COMMAND = "npm run ingest";
const RUN_INDENT_SPACES = STEP_INDENT_SPACES + 2;
const PASSWORD_FILE = '"$HOME/rio_ingest_gh.pw"';

function readRepoFile(path: string): string {
  try {
    return readFileSync(new URL(path, root), "utf8");
  } catch (error) {
    if (!isEnoent(error)) {
      throw error;
    }
    throw new Error(`${MISSING_REPO_FILE}: ${path}`, { cause: error });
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

function keysUnder(source: string, heading: string): string[] {
  const lines = source.split("\n");
  const start = lines.indexOf(heading);
  if (start < 0) {
    return [];
  }
  return collectKeys(lines.slice(start + 1));
}

function collectKeys(lines: readonly string[]): string[] {
  const keys: string[] = [];
  for (const line of lines) {
    if (TOP_LEVEL.test(line)) {
      return keys;
    }
    const key = ON_KEY.exec(line)?.[1];
    if (key !== undefined) {
      keys.push(key);
    }
  }
  return keys;
}

function mentionsWord(source: string, word: string): boolean {
  return new RegExp(`\\b${word}\\b`).test(source);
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

  assert.equal(cliStep(source).includes(`run: ${INGEST_COMMAND}`), true);
  assert.equal(source.includes("continue-on-error"), false);
  assert.equal(source.includes("|| true"), false);
  assert.equal(source.includes("exit 0"), false);
});

test("the ingest step runs exactly npm run ingest", () => {
  const cli = cliStep(readRepoFile(WORKFLOW_PATH));
  const runLine = `${" ".repeat(RUN_INDENT_SPACES)}run: ${INGEST_COMMAND}`;

  assert.deepEqual(linesContaining(cli, "run:"), [runLine]);
  assert.equal(cli.includes("|| :"), false);
  assert.equal(cli.includes("set +e"), false);
});

test("the workflow does not print the environment", () => {
  const source = readRepoFile(WORKFLOW_PATH);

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

test("setup-node uses Node 22 and does not enable a cache", () => {
  const setup = stepsOf(readRepoFile(WORKFLOW_PATH)).find((step) =>
    step.includes("actions/setup-node@"),
  );

  assert.equal(setup?.includes("cache:"), false);
  assert.equal(setup?.includes(`node-version: "${NODE_MAJOR}"`), true);
});

test("ingest triggers are only the schedule and a manual dispatch", () => {
  const source = readRepoFile(WORKFLOW_PATH);

  assert.deepEqual(keysUnder(source, "on:"), SCHEDULED_TRIGGERS);
  assert.equal(linesContaining(source, "cron:").length, 1);
  for (const trigger of FORBIDDEN_TRIGGERS) {
    assert.equal(mentionsWord(source, trigger), false);
  }
});

test("every checkout drops persisted credentials", () => {
  const source = readRepoFile(WORKFLOW_PATH);

  assert.equal(countOf(source, "persist-credentials: false"), countOf(source, "actions/checkout@"));
});

test("the word secrets appears only in the ingest step", () => {
  const source = readRepoFile(WORKFLOW_PATH);
  const cli = cliStep(source);
  const outside = source.replace(cli, "");

  assert.equal(outside.includes("secrets"), false);
  assert.equal(cli.includes("secrets"), true);
});

test("ingest is scheduled at 14, 16, 18, and 22 UTC", () => {
  const source = readRepoFile(WORKFLOW_PATH);

  assert.equal(source.includes(`cron: "${INGEST_CRON}"`), true);
});

test("ingest runs on main, on ubuntu-latest, for at most five minutes", () => {
  const source = readRepoFile(WORKFLOW_PATH);

  assert.equal(source.includes("runs-on: ubuntu-latest"), true);
  assert.equal(source.includes(MAIN_REF_GUARD), true);
  assert.deepEqual(linesContaining(source, "timeout-minutes:"), [
    `    timeout-minutes: ${INGEST_TIMEOUT_MINUTES}`,
  ]);
  assert.equal(source.includes("windows-"), false);
  assert.equal(source.includes("macos-"), false);
});

test("ingest installs production dependencies without lifecycle scripts", () => {
  const ingest = readRepoFile(WORKFLOW_PATH);
  const ci = readRepoFile(".github/workflows/ci.yml");

  assert.equal(ingest.includes(PROD_INSTALL), true);
  assert.equal(ci.includes(PROD_INSTALL), true);
  assert.equal(ci.includes("DATABASE_URL is required"), true);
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

test("readRepoFile names a missing file", () => {
  const missing = "does-not-exist.yml";

  assert.throws(
    () => readRepoFile(missing),
    (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.equal(error.message, `${MISSING_REPO_FILE}: ${missing}`);
      return true;
    },
  );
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
  assert.equal(readme.includes("`db/README.md` section 4"), true);
});

test("password files stay outside the repo", () => {
  const ignore = readRepoFile(".gitignore");
  const dbReadme = readRepoFile("db/README.md");

  assert.equal(ignore.includes("\npw.txt\n"), true);
  assert.equal(ignore.includes("\n*.pw\n"), true);
  assert.equal(dbReadme.includes(PASSWORD_FILE), true);
  assert.equal(dbReadme.includes("> pw.txt"), false);
  assert.equal(readRepoFile("README.md").includes("> pw.txt"), false);
});

test("rio_ingest_gh connection limit is 10 and CI leaves that limit in place", () => {
  const login = readRepoFile("db/manual/create_login_roles.sql");
  const check = readRepoFile("db/tests/check.sh");
  const limit = `CONNECTION LIMIT ${LOGIN_CONNECTION_LIMIT}`;

  assert.equal(login.includes(`NOBYPASSRLS ${limit} PASSWORD`), true);
  assert.equal(login.includes(`ALTER ROLE rio_ingest_gh ${limit};`), true);
  assert.equal(check.includes(`INGEST_CONNECTION_LIMIT=${LOGIN_CONNECTION_LIMIT}`), true);
  assert.equal(check.includes("allow_http_proxy_idle_sessions"), false);
  assert.equal(readRepoFile("db/README.md").includes(limit), true);
  assert.equal(readRepoFile("README.md").includes(limit), true);
  assert.equal(login.includes("Postgres 16"), true);
});

test("rio_ingest_gh rejects a drifted membership in the login script and both rotation blocks", () => {
  const login = readRepoFile("db/manual/create_login_roles.sql");
  const dbReadme = readRepoFile("db/README.md");
  const readme = readRepoFile("README.md");

  for (const source of [login, dbReadme, readme]) {
    assert.equal(source.includes(MEMBERSHIP_DRIFT), true);
    assert.equal(source.includes("count(DISTINCT roleid)"), true);
    assert.equal(source.includes("inherit_option"), true);
    assert.equal(source.includes("admin_option"), true);
    assert.equal(source.includes("'rio_ingest'::regrole"), true);
  }
});
