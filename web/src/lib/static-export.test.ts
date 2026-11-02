import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

import nextConfig from "../../next.config";
import { OG_TITLE, SITE_URL } from "./constants";

const BANNED_EXPORT_TEXT = ["happy-dom", "testing-library"] as const;
const OPEN_GRAPH_META = /<meta property="(og:[^"]*)" content="([^"]*)"/g;
const HEIGHT_TEXT = /\d,\d{2}\s?m/;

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

test("the static page previews a fixed card with no height in its og tags", () => {
  const html = readFileSync(join(exportedSiteRoot(), "index.html"), "utf8");

  expect(openGraphContent(html, "og:title")).toBe(OG_TITLE);
  expect(openGraphContent(html, "og:image")).toBe(`${SITE_URL}/og.png`);
  for (const match of html.matchAll(OPEN_GRAPH_META)) {
    expect(match[2] ?? "").not.toMatch(HEIGHT_TEXT);
  }
});

function openGraphContent(html: string, property: string): string | undefined {
  return [...html.matchAll(OPEN_GRAPH_META)].find((match) => match[1] === property)?.[2];
}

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
