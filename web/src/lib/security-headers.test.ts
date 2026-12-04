import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

import {
  CITIES,
  INA_ORIGIN,
  OPEN_METEO_ORIGIN,
  OPENFREEMAP_ORIGIN,
  PREFECTURA_API_ORIGIN,
} from "./constants";

const EXPECTED_CITY_COUNT = 13;
const CITY_QUERY_KEY = "ciudad";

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
  expect(Object.keys(parsed).sort()).toEqual(["git", "headers", "redirects"]);
  expect(parsed.git).toEqual({ deploymentEnabled: false });
});

test("vercel.json redirects /?ciudad=<slug> to /ciudad/<slug> only for CITIES", () => {
  const parsed = readVercelJson();
  const expected = CITIES.map((city) => buildCityRedirectRule(city.slug));

  expect(expected).toHaveLength(EXPECTED_CITY_COUNT);
  expect(parsed.redirects).toEqual(expected);
});

test("no Next.js middleware file exists in web/", () => {
  expect(existsSync(fromHere("../middleware.ts"))).toBe(false);
  expect(existsSync(fromHere("../../middleware.ts"))).toBe(false);
});

type GitDeployment = {
  deploymentEnabled: boolean;
};

type QueryHasCondition = {
  type: "query";
  key: string;
  value: string;
};

type CityRedirectRule = {
  source: "/";
  has: [QueryHasCondition];
  destination: string;
  permanent: true;
};

type VercelJson = Record<string, unknown> & {
  git: GitDeployment;
  redirects?: unknown;
};

function buildCityRedirectRule(slug: string): CityRedirectRule {
  return {
    source: "/",
    has: [{ type: "query", key: CITY_QUERY_KEY, value: slug }],
    destination: `/ciudad/${slug}?${CITY_QUERY_KEY}=`,
    permanent: true,
  };
}

function readVercelJson(): VercelJson {
  const parsed: unknown = JSON.parse(readFileSync(fromHere("../../vercel.json"), "utf8"));
  if (!isVercelJson(parsed)) {
    throw new Error("vercel.json must be an object with a git deployment setting");
  }
  return parsed;
}

function fromHere(relativePath: string): string {
  return fileURLToPath(new URL(relativePath, import.meta.url));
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
