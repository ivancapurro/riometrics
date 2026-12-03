import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

import {
  INA_ORIGIN,
  OPEN_METEO_ORIGIN,
  OPENFREEMAP_ORIGIN,
  PREFECTURA_API_ORIGIN,
} from "./constants";

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self'",
  `img-src 'self' ${OPENFREEMAP_ORIGIN}`,
  "worker-src 'self' blob:",
  `connect-src ${INA_ORIGIN} ${OPEN_METEO_ORIGIN} ${PREFECTURA_API_ORIGIN} ${OPENFREEMAP_ORIGIN}`,
  "object-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join("; ");

test("vercel.json pins the CSP and Referrer-Policy", () => {
  const headers = headerGroup(readVercelJson());

  expect(headers).toEqual([
    { key: "Content-Security-Policy", value: CSP },
    { key: "Referrer-Policy", value: "no-referrer" },
    { key: "X-Content-Type-Options", value: "nosniff" },
  ]);
  expect(CSP).toContain(
    `connect-src ${INA_ORIGIN} ${OPEN_METEO_ORIGIN} ${PREFECTURA_API_ORIGIN} ${OPENFREEMAP_ORIGIN}`,
  );
  expect(CSP).toContain(`img-src 'self' ${OPENFREEMAP_ORIGIN}`);
  expect(CSP).toContain("worker-src 'self' blob:");
  expect(CSP).toContain("style-src 'self'");
  expect(CSP).not.toContain("style-src 'self' 'unsafe-inline'");
  expect(CSP).not.toContain("*");
  expect(CSP).not.toContain("http://");
});

test("vercel.json keeps Git auto-deploy off and only known keys", () => {
  const parsed = readVercelJson();
  expect(Object.keys(parsed).sort()).toEqual(["git", "headers"]);
  expect(parsed.git).toEqual({ deploymentEnabled: false });
});

type GitDeployment = {
  deploymentEnabled: boolean;
};

type VercelJson = Record<string, unknown> & {
  git: GitDeployment;
};

function readVercelJson(): VercelJson {
  const parsed: unknown = JSON.parse(readFileSync(vercelJsonPath(), "utf8"));
  if (!isVercelJson(parsed)) {
    throw new Error("vercel.json must be an object with a git deployment setting");
  }
  return parsed;
}

function vercelJsonPath(): string {
  return fileURLToPath(new URL("../../vercel.json", import.meta.url));
}

function isVercelJson(value: unknown): value is VercelJson {
  return isRecord(value) && isGitDeployment(value.git);
}

function isGitDeployment(value: unknown): value is GitDeployment {
  return isRecord(value) && typeof value.deploymentEnabled === "boolean";
}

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
