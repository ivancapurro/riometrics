import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

import { SITE_ORIGIN } from "./constants";

const SELECTOR_PATH = fileURLToPath(
  new URL("../../../.github/scripts/select-production-commit.sh", import.meta.url),
);
const WORKFLOW_PATH = fileURLToPath(
  new URL("../../../.github/workflows/redeploy-diario.yml", import.meta.url),
);
const PRODUCTION_ALIAS = new URL(SITE_ORIGIN).host;
const COMMIT_SHA = "a1b2c3d4e5f6789012345678901234567890abcd";

type AliasDeployment = {
  readyState: string;
  target: string | null;
  meta: {
    githubCommitSha?: string;
  };
};

type SelectorRun = {
  status: number | null;
  stdout: string;
  stderr: string;
};

function aliasDeployment(overrides: Partial<AliasDeployment> = {}): AliasDeployment {
  return {
    readyState: "READY",
    target: "production",
    meta: { githubCommitSha: COMMIT_SHA },
    ...overrides,
  };
}

function selectCommit(body: string): SelectorRun {
  const result = spawnSync("bash", [SELECTOR_PATH, PRODUCTION_ALIAS], {
    input: body,
    encoding: "utf8",
  });

  return {
    status: result.status,
    stdout: result.stdout,
    stderr: result.stderr,
  };
}

function selectDeployment(deployment: unknown): SelectorRun {
  return selectCommit(JSON.stringify(deployment));
}

describe("select-production-commit.sh", () => {
  test("prints the commit sha of a READY production alias deployment", () => {
    const result = selectDeployment(aliasDeployment());

    expect(result.status).toBe(0);
    expect(result.stdout).toBe(`${COMMIT_SHA}\n`);
    expect(result.stderr).toBe("");
  });

  test("exits non-zero and prints no sha when the alias deployment has no githubCommitSha", () => {
    const result = selectDeployment(aliasDeployment({ meta: {} }));

    expect(result.status).not.toBe(0);
    expect(result.stdout).toBe("");
    expect(result.stderr).toContain("no se redeploya");
  });

  test("exits non-zero when githubCommitSha is empty", () => {
    const result = selectDeployment(aliasDeployment({ meta: { githubCommitSha: "" } }));

    expect(result.status).not.toBe(0);
    expect(result.stdout).toBe("");
  });

  test("exits non-zero when githubCommitSha is not a full commit sha", () => {
    const result = selectDeployment(aliasDeployment({ meta: { githubCommitSha: "4012b86" } }));

    expect(result.status).not.toBe(0);
    expect(result.stdout).toBe("");
  });

  test("exits non-zero when the alias deployment is not READY", () => {
    const result = selectDeployment(aliasDeployment({ readyState: "BUILDING" }));

    expect(result.status).not.toBe(0);
    expect(result.stdout).toBe("");
  });

  test("exits non-zero when the alias deployment is not production", () => {
    const result = selectDeployment(aliasDeployment({ target: null }));

    expect(result.status).not.toBe(0);
    expect(result.stdout).toBe("");
  });

  test("does not pick a sha from a deployment list", () => {
    const listed = {
      deployments: [aliasDeployment()],
    };
    const result = selectDeployment(listed);

    expect(result.status).not.toBe(0);
    expect(result.stdout).toBe("");
    expect(result.stdout).not.toContain(COMMIT_SHA);
  });

  test("does not call the Vercel API", () => {
    const source = readFileSync(SELECTOR_PATH, "utf8");

    expect(source).not.toMatch(/curl|api\.vercel\.com|\bPOST\b/);
  });
});

test("redeploy-diario reads the production alias and posts only that sha", () => {
  const workflow = readFileSync(WORKFLOW_PATH, "utf8");
  const selectorAt = workflow.indexOf("select-production-commit.sh");
  const postAt = workflow.indexOf('api_request POST "https://api.vercel.com/v13/deployments"');

  expect(workflow).toContain(`PRODUCTION_ALIAS: ${PRODUCTION_ALIAS}\n`);
  expect(workflow).toContain(`https://api.vercel.com/v13/deployments/\${PRODUCTION_ALIAS}`);
  expect(workflow).toContain("falló la lectura del deployment que sirve");
  expect(workflow).toContain("workflow_dispatch:");
  expect(selectorAt).toBeGreaterThan(-1);
  expect(postAt).toBeGreaterThan(selectorAt);
  expect(workflow).not.toContain("/v6/deployments");
});
