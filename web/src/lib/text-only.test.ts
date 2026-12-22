import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

const sourceRoot = fileURLToPath(new URL("..", import.meta.url));

const JSON_LD_COMPONENT_SUFFIX = "/components/json-ld.tsx";
const MCP_ROUTE_SUFFIX = "/app/mcp/route.ts";
const ROUTE_FILE = /\/route\.tsx?$/;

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

test("production source renders text and its only server entrypoint is the MCP route", () => {
  const files = listSources(sourceRoot);

  for (const file of files) {
    const content = readFileSync(file, "utf8");
    for (const banned of BANNED_SOURCE) {
      // Narrow exception: JsonLd is the single component allowed to emit JSON-LD via dangerouslySetInnerHTML.
      if (banned === "dangerouslySetInnerHTML" && file.endsWith(JSON_LD_COMPONENT_SUFFIX)) {
        continue;
      }
      expect(content, `${file} contains ${banned}`).not.toContain(banned);
    }
  }
  const routes = files.filter((file) => ROUTE_FILE.test(file));
  expect(routes).toHaveLength(1);
  expect(routes[0]?.endsWith(MCP_ROUTE_SUFFIX)).toBe(true);
});

test("only src/components/json-ld.tsx may contain application/ld+json or dangerouslySetInnerHTML, using serializeJsonLd", () => {
  const files = listSources(sourceRoot);
  const jsonLdFiles = files.filter((file) => file.endsWith(JSON_LD_COMPONENT_SUFFIX));
  const filesWithLdJson = files.filter((file) =>
    readFileSync(file, "utf8").includes("application/ld+json"),
  );
  const filesWithDangerousHtml = files.filter((file) =>
    readFileSync(file, "utf8").includes("dangerouslySetInnerHTML"),
  );

  const [jsonLdFile] = jsonLdFiles;
  expect(jsonLdFiles).toHaveLength(1);
  expect(filesWithLdJson).toEqual(jsonLdFiles);
  expect(filesWithDangerousHtml).toEqual(jsonLdFiles);
  expect(readFileSync(jsonLdFile ?? "", "utf8")).toContain("serializeJsonLd");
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
