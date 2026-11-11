import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

import { PREFECTURA_API_BASE_URL } from "./constants";

const PREFECTURA_API_HOST = "riometrics-server.vercel.app";
const sourceRoot = fileURLToPath(new URL("..", import.meta.url));
const constantsPath = fileURLToPath(new URL("./constants.ts", import.meta.url));

test("PREFECTURA_API_BASE_URL is the only production source of the Prefectura API hostname", () => {
  // Arrange
  expect(PREFECTURA_API_BASE_URL).toBe(`https://${PREFECTURA_API_HOST}`);
  const files = listProductionSources(sourceRoot);

  // Act
  const filesWithHost = files.filter((file) =>
    readFileSync(file, "utf8").includes(PREFECTURA_API_HOST),
  );

  // Assert
  expect(filesWithHost).toEqual([constantsPath]);
});

function listProductionSources(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      files.push(...listProductionSources(path));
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
