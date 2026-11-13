import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const SERVER_INA = dirname(fileURLToPath(import.meta.url));
const WEB_LIB = join(SERVER_INA, "../../../web/src/lib");

const SERVER_OWNED = new Set([
  "constants.ts",
  "daily-from-series.ts",
  "errors.ts",
  "fetch-paso.ts",
  "paso-url.ts",
  "types.ts",
]);

const DROPPED_DECLARATIONS = [
  "morningAnchor",
  "isArtMidnight",
  "formatArtStamp",
  "formatDayMonthYear",
  "formatMonthAbbreviation",
  "isMissingDayBetween",
  "formatHeightMeters",
  "artStamp",
  "MONTH_ABBREVIATIONS_ES",
  "NEXT_CALENDAR_DAY",
];

describe("server INA copy", () => {
  test("matches web/src/lib aside from imports and the dropped declarations", () => {
    const copied = readdirSync(SERVER_INA).filter(
      (name) => name.endsWith(".ts") && !name.endsWith(".test.ts") && !SERVER_OWNED.has(name),
    );

    expect(copied.length).toBeGreaterThan(0);
    expect(copied).not.toContain("number-unit.ts");

    for (const name of copied) {
      const serverSource = readFileSync(join(SERVER_INA, name), "utf8");
      const webSource = readFileSync(join(WEB_LIB, name), "utf8");
      expect(normalize(serverSource), name).toBe(withoutDropped(normalize(webSource)));
    }
  });
});

function withoutDropped(source: string): string {
  let text = source;
  for (const name of DROPPED_DECLARATIONS) {
    text = dropDeclaration(text, name);
  }
  return collapseBlankLines(text);
}

function normalize(source: string): string {
  return collapseBlankLines(stripImports(source));
}

function stripImports(source: string): string {
  const lines = source.split("\n");
  const kept: string[] = [];
  let skipping = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (!skipping && trimmed.startsWith("import ")) {
      skipping = !trimmed.includes(" from ");
      continue;
    }
    if (skipping) {
      skipping = !trimmed.includes(" from ");
      continue;
    }
    kept.push(line);
  }
  return kept.join("\n").trim();
}

function dropDeclaration(source: string, name: string): string {
  const start = declarationStart(source, name);
  if (start === -1) {
    return source;
  }
  const end = statementEnd(source, start);
  return source.slice(0, start) + source.slice(end);
}

function declarationStart(source: string, name: string): number {
  const patterns = [
    new RegExp(`(?:export )?function ${name}\\b`),
    new RegExp(`(?:export )?const ${name}\\b`),
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(source);
    if (match !== null && match.index !== undefined) {
      return match.index;
    }
  }
  return -1;
}

function statementEnd(source: string, start: number): number {
  if (/^(?:export\s+)?function\s/.test(source.slice(start, start + 40))) {
    return functionEnd(source, start);
  }
  return constEnd(source, start);
}

function functionEnd(source: string, start: number): number {
  const open = source.indexOf("{", start);
  let depth = 0;
  for (let index = open; index < source.length; index += 1) {
    const char = source[index];
    if (char === '"' || char === "'" || char === "`") {
      index = skipString(source, index);
      continue;
    }
    if (char === "{") {
      depth += 1;
    } else if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        return index + 1;
      }
    }
  }
  return source.length;
}

function constEnd(source: string, start: number): number {
  let brace = 0;
  let paren = 0;
  let bracket = 0;
  for (let index = start; index < source.length; index += 1) {
    const char = source[index];
    if (char === '"' || char === "'" || char === "`") {
      index = skipString(source, index);
      continue;
    }
    if (char === "{") {
      brace += 1;
    } else if (char === "}") {
      brace -= 1;
    } else if (char === "(") {
      paren += 1;
    } else if (char === ")") {
      paren -= 1;
    } else if (char === "[") {
      bracket += 1;
    } else if (char === "]") {
      bracket -= 1;
    } else if (char === ";" && brace === 0 && paren === 0 && bracket === 0) {
      return index + 1;
    }
  }
  return source.length;
}

function skipString(source: string, start: number): number {
  const quote = source[start];
  for (let index = start + 1; index < source.length; index += 1) {
    if (source[index] === "\\") {
      index += 1;
      continue;
    }
    if (source[index] === quote) {
      return index;
    }
  }
  return source.length;
}

function collapseBlankLines(source: string): string {
  return source
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
