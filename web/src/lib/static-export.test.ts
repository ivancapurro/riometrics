import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

import nextConfig from "../../next.config";

const BANNED_EXPORT_TEXT = ["happy-dom", "testing-library"] as const;

test("next build exports a fully static site", () => {
  expect(nextConfig.output).toBe("export");
});

test("the static export does not ship the test runner", () => {
  const files = listExportedFiles(exportedSiteRoot());

  expect(files.length).toBeGreaterThan(0);
  for (const file of files) {
    assertFileOmitsTestRunner(file);
  }
});

test("the exported home page carries the satellite section, its images from the site, and its Worldview credit", () => {
  const html = readFileSync(join(exportedSiteRoot(), "index.html"), "utf8");

  expect(html).toContain('data-testid="satellite-card"');
  expect(html).toContain("/satelite/latest/paso-de-la-patria.png");
  expect(html).toContain('rel="noopener noreferrer"');
  expect(html).not.toMatch(/https:\/\/wvs\.earthdata\.nasa\.gov/);
});

test("the exported home page does not eagerly reference maplibre-gl in initial HTML", () => {
  const html = readFileSync(join(exportedSiteRoot(), "index.html"), "utf8");

  expect(html).not.toContain("maplibre-gl");
});

function exportedSiteRoot(): string {
  const root = fileURLToPath(new URL("../../out", import.meta.url));
  if (!existsSync(root)) {
    throw new Error("web/out is missing. The static export must run before this test.");
  }
  return root;
}

function assertFileOmitsTestRunner(file: string): void {
  const bytes = readFileSync(file);
  for (const banned of BANNED_EXPORT_TEXT) {
    expect(bytes.includes(banned), `${file} contains ${banned}`).toBe(false);
  }
}

function listExportedFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      files.push(...listExportedFiles(path));
      continue;
    }
    files.push(path);
  }
  return files;
}
