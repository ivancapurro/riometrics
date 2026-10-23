import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

import { SERIES_18_ORIGIN } from "./constants";

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "connect-src https://alerta.ina.gob.ar",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join("; ");

test("vercel.json pins the CSP and Referrer-Policy", () => {
  const path = fileURLToPath(new URL("../../vercel.json", import.meta.url));
  const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
  const headers = headerGroup(parsed);

  expect(headers).toEqual([
    { key: "Content-Security-Policy", value: CSP },
    { key: "Referrer-Policy", value: "no-referrer" },
    { key: "X-Content-Type-Options", value: "nosniff" },
  ]);
  expect(CSP).toContain(`connect-src ${SERIES_18_ORIGIN}`);
  expect(CSP).not.toContain("*");
  expect(CSP).not.toContain("http://");
});

function headerGroup(parsed: unknown): unknown {
  if (!isRecord(parsed) || !Array.isArray(parsed.headers) || parsed.headers.length !== 1) {
    throw new Error("vercel.json must declare one header group");
  }
  const group = parsed.headers[0];
  if (!isRecord(group) || group.source !== "/(.*)") {
    throw new Error("vercel.json headers must target /(.*)");
  }
  return group.headers;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
