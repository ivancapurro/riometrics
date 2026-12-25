import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

import nextConfig from "../../next.config";
import {
  CITIES,
  CITY_REVALIDATE_SECONDS,
  CITY_SNAPSHOT_NO_DATA_TEXT,
  LOADING_TEXT,
  SATELLITE_ALL_ERROR_TEXT,
  SITE_ORIGIN,
  UNOFFICIAL_NOTICE_TEXT,
} from "./constants";
import { HOME_META_TITLE } from "./home-metadata";

const BANNED_EXPORT_TEXT = ["happy-dom", "testing-library"] as const;
const TRACE_MANIFESTS = [
  "server/app/page.js.nft.json",
  "server/app/ciudad/[slug]/page.js.nft.json",
] as const;

type PrerenderRouteEntry = {
  initialRevalidateSeconds?: number | false;
  srcRoute?: string;
};

type PrerenderManifest = {
  routes: Record<string, PrerenderRouteEntry>;
  dynamicRoutes: Record<string, { fallback?: boolean | string | null }>;
};

test("next config does not use static export", () => {
  expect(nextConfig.output).toBeUndefined();
});

test("prerender-manifest.json registers all 13 ISR city routes with 1800s revalidate and fallback false", () => {
  const manifest = readPrerenderManifest();

  expect(manifest.dynamicRoutes["/ciudad/[slug]"]?.fallback).toBe(false);
  for (const city of CITIES) {
    const route = `/ciudad/${city.slug}`;
    const entry = manifest.routes[route];
    expect(entry, `${route} missing in prerender-manifest.json`).toBeDefined();
    expect(entry?.initialRevalidateSeconds).toBe(CITY_REVALIDATE_SECONDS);
    expect(entry?.srcRoute).toBe("/ciudad/[slug]");
    expect(existsSync(join(nextRoot(), "server/app", `ciudad/${city.slug}.html`))).toBe(true);
  }
});

test("the home page is an ISR route that renews with the city pages", () => {
  const manifest = readPrerenderManifest();

  expect(manifest.routes["/"]?.initialRevalidateSeconds).toBe(CITY_REVALIDATE_SECONDS);
});

test("page.tsx revalidate literal stays in sync with CITY_REVALIDATE_SECONDS and the build manifest", () => {
  const pageSource = readFileSync(
    fileURLToPath(new URL("../app/ciudad/[slug]/page.tsx", import.meta.url)),
    "utf8",
  );
  const manifest = readPrerenderManifest();

  expect(pageSource).toContain(`export const revalidate = ${CITY_REVALIDATE_SECONDS};`);
  expect(manifest.routes["/ciudad/paso-de-la-patria"]?.initialRevalidateSeconds).toBe(
    CITY_REVALIDATE_SECONDS,
  );
});

test("client static assets and prerendered HTML do not ship the test runner", () => {
  const files = [
    ...listFiles(join(nextRoot(), "static")),
    ...listFiles(join(nextRoot(), "server/app")).filter((file) => file.endsWith(".html")),
  ];

  expect(files.length).toBeGreaterThan(0);
  for (const file of files) {
    assertFileOmitsTestRunner(file);
  }
});

test("the prerendered home page carries the satellite section and its images from the site", () => {
  const html = readFileSync(join(nextRoot(), "server/app/index.html"), "utf8");

  expect(html).toContain('data-testid="satellite-card"');
  if (!html.includes(SATELLITE_ALL_ERROR_TEXT)) {
    expect(html).toContain("/satelite/latest/paso-de-la-patria.jpg");
  }
  expect(html).not.toMatch(/https:\/\/wvs\.earthdata\.nasa\.gov/);
});

test("the prerendered home page does not eagerly reference maplibre-gl in initial HTML", () => {
  const html = readFileSync(join(nextRoot(), "server/app/index.html"), "utf8");

  expect(html).not.toContain("maplibre-gl");
});

test("the prerendered home page asks browsers to follow the phone's text size", () => {
  const html = readFileSync(join(nextRoot(), "server/app/index.html"), "utf8");

  expect(html).toContain('<meta name="text-scale" content="scale"/>');
});

test("the prerendered home page never shows a made-up height", () => {
  const html = readFileSync(join(nextRoot(), "server/app/index.html"), "utf8");

  expect(html.includes(LOADING_TEXT) || /\d,\d{2}[\u00A0 ]m/.test(html)).toBe(true);
  expect(html).not.toMatch(/[^\d]0,00[\u00A0 ]m/);
});

test("the prerendered city page renders full HTML without loading flash or 0,00 m fallback", () => {
  const html = readFileSync(join(nextRoot(), "server/app/ciudad/paso-de-la-patria.html"), "utf8");

  expect(html).toContain(UNOFFICIAL_NOTICE_TEXT);
  expect(html.includes(CITY_SNAPSHOT_NO_DATA_TEXT) || /\d,\d{2}[\u00A0 ]m/.test(html)).toBe(true);
  if (html.includes(CITY_SNAPSHOT_NO_DATA_TEXT)) {
    expect(html).not.toMatch(/0,00[\u00A0 ]m/);
  }
  expect(html).not.toContain("Cargando la lectura del INA");
  expect(html).not.toContain(LOADING_TEXT);
});

test("prerendered city pages include canonical link, OpenGraph tags, one title, and exactly one JSON-LD script", () => {
  for (const city of CITIES) {
    const html = readFileSync(join(nextRoot(), "server/app", `ciudad/${city.slug}.html`), "utf8");
    const canonicalUrl = `${SITE_ORIGIN}/ciudad/${city.slug}`;

    expect(html).toContain(`rel="canonical"`);
    expect(html).toContain(`href="${canonicalUrl}"`);
    expect(html).toContain(`property="og:title"`);
    expect(html).toContain(`property="og:description"`);
    expect(html).toContain(`property="og:url"`);
    expect(html.match(/<script type="application\/ld\+json">/g)).toHaveLength(1);
    expect(html.match(/<title>/g)).toHaveLength(1);
  }
});

test("the prerendered home page has one general title, its own canonical, one JSON-LD script, and a link to every city", () => {
  const html = readFileSync(join(nextRoot(), "server/app/index.html"), "utf8");

  expect(html.match(/<title>[^<]*/g)).toEqual([`<title>${HOME_META_TITLE}`]);
  expect(html).toMatch(new RegExp(`rel="canonical" href="${SITE_ORIGIN}/?"`));
  expect(html.match(/<script type="application\/ld\+json">/g)).toHaveLength(1);
  for (const city of CITIES) {
    expect(html).toContain(`href="/ciudad/${city.slug}"`);
  }
});

test("robots.txt and sitemap.xml are generated in the build output", () => {
  const robotsPath = join(nextRoot(), "server/app/robots.txt.body");
  const sitemapPath = join(nextRoot(), "server/app/sitemap.xml.body");

  expect(existsSync(robotsPath)).toBe(true);
  expect(existsSync(sitemapPath)).toBe(true);

  const robotsBody = readFileSync(robotsPath, "utf8");
  const sitemapBody = readFileSync(sitemapPath, "utf8");

  expect(robotsBody).toContain(`Sitemap: ${SITE_ORIGIN}/sitemap.xml`);
  expect(sitemapBody).toContain(`<loc>${SITE_ORIGIN}/</loc>`);
  for (const city of CITIES) {
    expect(sitemapBody).toContain(`<loc>${SITE_ORIGIN}/ciudad/${city.slug}</loc>`);
  }
});

test.each(TRACE_MANIFESTS)("%s includes the satellite data and no test files", (nftFile) => {
  const nft = JSON.parse(readFileSync(join(nextRoot(), nftFile), "utf8")) as { files: string[] };

  expect(nft.files.some((file) => file.endsWith("src/lib/satellite-data.generated.json"))).toBe(
    true,
  );
  expect(nft.files.some((file) => file.includes(".test."))).toBe(false);
});

function nextRoot(): string {
  const root = fileURLToPath(new URL("../../.next", import.meta.url));
  if (!existsSync(root)) {
    throw new Error("web/.next is missing. The production build must run before this test.");
  }
  return root;
}

function readPrerenderManifest(): PrerenderManifest {
  const path = join(nextRoot(), "prerender-manifest.json");
  return JSON.parse(readFileSync(path, "utf8")) as PrerenderManifest;
}

function assertFileOmitsTestRunner(file: string): void {
  const bytes = readFileSync(file);
  for (const banned of BANNED_EXPORT_TEXT) {
    expect(bytes.includes(banned), `${file} contains ${banned}`).toBe(false);
  }
}

function listFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      files.push(...listFiles(path));
      continue;
    }
    files.push(path);
  }
  return files;
}
