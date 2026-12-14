import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

type Workflow = {
  name: string;
  text: string;
};

const WORKFLOWS_DIR = fileURLToPath(new URL("../../../.github/workflows", import.meta.url));
const WORKFLOW_FILE = /\.ya?ml$/;
const CHECKOUT_USES = /uses:\s*actions\/checkout@/;
const PERSIST_FALSE = /persist-credentials:\s*false/g;
const USES_LINE = /uses:\s*(\S+)/g;
const PINNED_USES = /^[^@\s]+@[0-9a-f]{40}$/;
const STEP_START = /^\s*- /m;
const FORBIDDEN_TRIGGERS = [
  { name: "pull_request_target", pattern: /pull_request_target/ },
  { name: "schedule:", pattern: /\bschedule:/ },
];
const SECRET_ACCESS_DOT = /secrets\.([A-Z0-9_]+)/g;
const SECRET_ACCESS_BRACKETS = /secrets\[['"]([^'"]+)['"]\]/g;

const DEFAULT_ALLOWED_PERMISSIONS: readonly string[] = ["contents: read"];
const WORKFLOW_ALLOWED_PERMISSIONS: Record<string, readonly string[]> = {
  "ina-sin-dato.yml": ["contents: read", "issues: write"],
  "codeql.yml": ["contents: read", "security-events: write", "actions: read"],
};

const workflows = loadWorkflows();

test("finds the CI workflows under .github/workflows", () => {
  expect(workflows.length).toBeGreaterThan(0);
});

describe.each(workflows)("$name", (workflow) => {
  test("grants only read access, except ina-sin-dato.yml may write issues and codeql.yml may write security-events and read actions", () => {
    const permissions = topLevelPermissions(workflow.text);
    const allowedPermissions =
      WORKFLOW_ALLOWED_PERMISSIONS[workflow.name] ?? DEFAULT_ALLOWED_PERMISSIONS;

    expect(permissions).toContain("contents: read");
    expect(permissions.filter((entry) => !allowedPermissions.includes(entry))).toEqual([]);
  });

  test("sets persist-credentials: false exactly once in each checkout step", () => {
    const checkouts = stepsMatching(workflow.text, CHECKOUT_USES);

    for (const checkout of checkouts) {
      expect(countMatches(checkout, PERSIST_FALSE)).toBe(1);
    }
  });

  test("pins every uses reference to a full 40-character commit SHA", () => {
    const references = usesReferences(workflow.text);

    expect(references.filter((reference) => !PINNED_USES.test(reference))).toEqual([]);
  });

  test("never uses pull_request_target, secrets. or schedule:", () => {
    const forbiddenTriggers =
      workflow.name === "redeploy-diario.yml" || workflow.name === "ina-sin-dato.yml"
        ? FORBIDDEN_TRIGGERS.filter(({ name }) => name !== "schedule:")
        : FORBIDDEN_TRIGGERS;

    const found = forbiddenTriggers
      .filter(({ pattern }) => pattern.test(workflow.text))
      .map(({ name }) => name);

    expect(found).toEqual([]);
  });

  test("only allows VERCEL_TOKEN secrets in redeploy-diario.yml", () => {
    const allowedSecrets = workflow.name === "redeploy-diario.yml" ? ["VERCEL_TOKEN"] : [];
    const found = secretAccessNames(workflow.text).filter((name) => !allowedSecrets.includes(name));

    expect(found).toEqual([]);
  });
});

test("detects bracket secret access", () => {
  expect(secretAccessNames(`env: \${{ secrets['X'] }}`)).toEqual(["X"]);
});

test("rejects issues: write in workflows other than ina-sin-dato.yml", () => {
  const permissions = topLevelPermissions("permissions:\n  contents: read\n  issues: write\n");

  expect(permissions.filter((entry) => entry === "issues: write")).toHaveLength(1);
  expect(permissions.filter((entry) => !["contents: read"].includes(entry))).toEqual([
    "issues: write",
  ]);
});

function loadWorkflows(): Workflow[] {
  return readdirSync(WORKFLOWS_DIR)
    .filter((file) => WORKFLOW_FILE.test(file))
    .map((file) => ({ name: file, text: readFileSync(join(WORKFLOWS_DIR, file), "utf8") }));
}

function topLevelPermissions(text: string): string[] {
  const lines = text.split("\n");
  const header = lines.findIndex((line) => /^permissions:\s*$/.test(line));
  if (header === -1) {
    return [];
  }

  const entries: string[] = [];
  for (const line of lines.slice(header + 1)) {
    if (/^\S/.test(line)) {
      break;
    }
    if (line.trim() !== "") {
      entries.push(line.trim());
    }
  }
  return entries;
}

function stepsMatching(text: string, pattern: RegExp): string[] {
  return text.split(STEP_START).filter((step) => pattern.test(step));
}

function usesReferences(text: string): string[] {
  return [...text.matchAll(USES_LINE)].map(([, reference = ""]) => reference);
}

function countMatches(text: string, pattern: RegExp): number {
  return text.match(pattern)?.length ?? 0;
}

function secretAccessNames(text: string): string[] {
  return [
    ...Array.from(text.matchAll(SECRET_ACCESS_DOT), ([, name = ""]) => name),
    ...Array.from(text.matchAll(SECRET_ACCESS_BRACKETS), ([, name = ""]) => name),
  ];
}
