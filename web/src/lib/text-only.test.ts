import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

const sourceRoot = fileURLToPath(new URL("..", import.meta.url));

test("the sample page module is gone", () => {
  const sample = fileURLToPath(new URL("./sample-page.ts", import.meta.url));
  expect(existsSync(sample)).toBe(false);
});

test("production source renders text and has no server entrypoints", () => {
  const files = listSources(sourceRoot);
  const source = files.map((file) => readFileSync(file, "utf8")).join("\n");

  expect(source).not.toContain("dangerouslySetInnerHTML");
  expect(source).not.toContain("innerHTML");
  expect(source).not.toContain("use server");
  expect(source).not.toContain("SAMPLE_");
  expect(source).not.toContain("Datos de ejemplo");
  expect(source).not.toContain(".then(");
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
