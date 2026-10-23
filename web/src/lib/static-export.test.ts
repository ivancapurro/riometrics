import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

import nextConfig from "../../next.config";

const BANNED_EXPORT_TEXT = ["happy-dom", "testing-library"] as const;
const EXPORTED_TEXT_EXTENSIONS = [".html", ".js", ".css", ".json", ".txt", ".map"] as const;

test("next build exports a fully static site", () => {
  expect(nextConfig.output).toBe("export");
});

test("the static export does not ship the test runner", () => {
  const files = listExportedText(exportedSiteRoot());

  expect(files.length).toBeGreaterThan(0);
  for (const file of files) {
    assertExportOmitsTestRunner(file);
  }
});

function exportedSiteRoot(): string {
  const root = fileURLToPath(new URL("../../out", import.meta.url));
  if (!existsSync(root)) {
    throw new Error("web/out is missing. The static export must run before this test.");
  }
  return root;
}

function assertExportOmitsTestRunner(file: string): void {
  const source = readFileSync(file, "utf8");
  for (const banned of BANNED_EXPORT_TEXT) {
    expect(source, `${file} contains ${banned}`).not.toContain(banned);
  }
}

function listExportedText(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      files.push(...listExportedText(path));
      continue;
    }
    if (isExportedText(path)) {
      files.push(path);
    }
  }
  return files;
}

function isExportedText(path: string): boolean {
  return EXPORTED_TEXT_EXTENSIONS.some((extension) => path.endsWith(extension));
}
