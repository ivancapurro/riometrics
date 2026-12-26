import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const SCRIPT_PATH = fileURLToPath(
  new URL("../../../.github/scripts/warn-missing-spec.sh", import.meta.url),
);
const WARNING_LEAD = "::warning title=Specs sin actualizar::";
const SOURCE_FILE = "web/src/components/river-live.tsx";

function warnFor(changedFiles: readonly string[]) {
  const input = changedFiles.map((file) => `${file}\n`).join("");
  const { status, stdout } = spawnSync("bash", [SCRIPT_PATH], { input, encoding: "utf8" });
  return { status, stdout };
}

describe("warn-missing-spec.sh", () => {
  test.each([SOURCE_FILE, "server/src/parse-prefectura.ts", "server/vercel.json"])(
    "warns without failing when only %s changes",
    (file) => {
      const result = warnFor([file]);

      expect(result.status).toBe(0);
      expect(result.stdout).toContain(WARNING_LEAD);
    },
  );

  test("stays quiet when the PR also updates a spec", () => {
    const result = warnFor([SOURCE_FILE, "specs/001-lectura-ina/spec.md"]);

    expect(result).toEqual({ status: 0, stdout: "" });
  });

  test.each([
    ["tests", ["web/src/lib/trend.test.ts", "server/src/test/builders.ts"]],
    ["dependencies", ["web/package.json", "server/package-lock.json"]],
    ["docs and workflows", ["docs/architecture.md", ".github/workflows/ci.yml"]],
    ["nothing", []],
  ])("stays quiet when the PR only changes %s", (_kind, files) => {
    const result = warnFor(files);

    expect(result).toEqual({ status: 0, stdout: "" });
  });
});
