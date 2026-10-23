import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

const sourceRoot = fileURLToPath(new URL("..", import.meta.url));

const BANNED_SOURCE = [
  "dangerouslySetInnerHTML",
  "innerHTML",
  "use server",
  "SAMPLE_",
  "Datos de ejemplo",
  ".then(",
  "new Function",
  "insertAdjacentHTML",
  "outerHTML",
  "document.write",
  "srcDoc",
  "javascript:",
  'setTimeout("',
];

test("the sample page module is gone", () => {
  const sample = fileURLToPath(new URL("./sample-page.ts", import.meta.url));
  expect(existsSync(sample)).toBe(false);
});

test("production source renders text and has no server entrypoints", () => {
  const files = listSources(sourceRoot);
  const source = files.map((file) => readFileSync(file, "utf8")).join("\n");

  for (const banned of BANNED_SOURCE) {
    expect(source).not.toContain(banned);
  }
  expect(files.some((file) => file.endsWith("/route.ts") || file.endsWith("/route.tsx"))).toBe(
    false,
  );
});

function listSources(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      files.push(...listSources(path));
      continue;
    }
    if (isProductionSource(path)) {
      files.push(path);
    }
  }
  return files;
}

function isProductionSource(path: string): boolean {
  if (path.endsWith(".test.ts") || path.endsWith(".test.tsx")) {
    return false;
  }
  return path.endsWith(".ts") || path.endsWith(".tsx");
}
