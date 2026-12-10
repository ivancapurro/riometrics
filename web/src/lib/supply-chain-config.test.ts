import { existsSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const DEPENDABOT_PATH = fileURLToPath(new URL("../../../.github/dependabot.yml", import.meta.url));
const CI_WORKFLOW_PATH = fileURLToPath(
  new URL("../../../.github/workflows/ci.yml", import.meta.url),
);
const PRE_COMMIT_HOOK_PATH = fileURLToPath(
  new URL("../../../.githooks/pre-commit", import.meta.url),
);
const GITLEAKS_IGNORE_PATH = fileURLToPath(new URL("../../../.gitleaksignore", import.meta.url));
const MAX_OPEN_PRS = 2;
const EXECUTABLE_BIT_MASK = 0o111;

const DEPENDABOT_TARGETS = [
  { ecosystem: "npm", directory: "/web", group: "npm-web-weekly" },
  { ecosystem: "npm", directory: "/server", group: "npm-server-weekly" },
  { ecosystem: "github-actions", directory: "/", group: "github-actions-weekly" },
];

function jobBlock(workflow: string, jobName: string): string {
  const start = workflow.indexOf(`\n  ${jobName}:\n`);
  if (start === -1) {
    throw new Error(`Missing job ${jobName}`);
  }
  const rest = workflow.slice(start + 1);
  const nextJob = rest.slice(1).search(/\n {2}[a-z0-9_-]+:\n/);
  return nextJob === -1 ? rest : rest.slice(0, nextJob + 1);
}

describe("supply-chain configuration", () => {
  test("dependabot schedules weekly grouped updates for web, server and github-actions", () => {
    const dependabot = readFileSync(DEPENDABOT_PATH, "utf8");
    const blocks = dependabot.split(/\n\s*-\s+package-ecosystem:\s*/).slice(1);

    expect(blocks).toHaveLength(DEPENDABOT_TARGETS.length);
    for (const target of DEPENDABOT_TARGETS) {
      const block = blocks.find(
        (entry) =>
          entry.startsWith(target.ecosystem) && entry.includes(`directory: ${target.directory}`),
      );
      expect(block).toBeDefined();
      expect(block).toContain("interval: weekly");
      expect(block).toContain(`${target.group}:`);
      expect(block).toContain('patterns:\n          - "*"');
      expect(block).toContain('update-types:\n          - "minor"\n          - "patch"');
      expect(block).toContain("cooldown:");
      expect(block).toContain("default-days: 3");
      expect(block).toContain("semver-patch-days: 3");
      expect(block).toContain("semver-minor-days: 7");
      expect(block).toContain("semver-major-days: 14");

      const limitMatch = block?.match(/open-pull-requests-limit:\s*(\d+)/);
      expect(limitMatch).not.toBeNull();
      expect(Number(limitMatch?.[1])).toBeLessThanOrEqual(MAX_OPEN_PRS);
    }
  });

  test("ci audits web and server dependencies at high severity after npm ci", () => {
    const workflow = readFileSync(CI_WORKFLOW_PATH, "utf8");

    for (const jobName of ["web", "server"]) {
      const block = jobBlock(workflow, jobName);
      const ciIndex = block.indexOf("run: npm ci");
      const auditIndex = block.indexOf("run: npm audit --audit-level=high");

      expect(ciIndex).toBeGreaterThan(-1);
      expect(auditIndex).toBeGreaterThan(ciIndex);
    }
  });

  test("ci installs with npm ci and never npm install", () => {
    const workflow = readFileSync(CI_WORKFLOW_PATH, "utf8");

    expect(workflow).not.toMatch(/npm\s+install\b/);
  });

  test("ci scans PR commits with a checksum-pinned gitleaks binary", () => {
    const workflow = readFileSync(CI_WORKFLOW_PATH, "utf8");
    const block = jobBlock(workflow, "gitleaks");

    expect(block).toContain('GITLEAKS_VERSION: "8.30.1"');
    expect(block).toContain("sha256sum -c -");
    expect(block).toMatch(/--log-opts="\$\{BASE_SHA\}\.\.\$\{HEAD_SHA\}"/);
    expect(block).not.toContain("gitleaks-action");
  });

  test("pre-commit hook and gitleaksignore protect local commits and full-history scans", () => {
    // Arrange
    const hookExists = existsSync(PRE_COMMIT_HOOK_PATH);
    const ignoreExists = existsSync(GITLEAKS_IGNORE_PATH);

    // Act
    const hookContent = readFileSync(PRE_COMMIT_HOOK_PATH, "utf8");
    const hookMode = statSync(PRE_COMMIT_HOOK_PATH).mode;

    // Assert
    expect(hookExists).toBe(true);
    expect(ignoreExists).toBe(true);
    expect(hookMode & EXECUTABLE_BIT_MASK).toBeGreaterThan(0);
    expect(hookContent).toContain("gitleaks protect --staged --no-banner --redact");
  });
});
