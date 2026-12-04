import { expect, test } from "vitest";

import { CITIES, SITE_ORIGIN } from "../lib/constants";
import sitemap from "./sitemap";

test("lists / and all 13 city routes from CITIES with no duplicates or lastModified", () => {
  const entries = sitemap();
  const urls = entries.map((entry) => entry.url);
  const expected = [
    `${SITE_ORIGIN}/`,
    ...CITIES.map((city) => `${SITE_ORIGIN}/ciudad/${city.slug}`),
  ];

  expect(entries).toHaveLength(14);
  expect(new Set(urls).size).toBe(14);
  expect(urls).toEqual(expected);
  for (const entry of entries) {
    expect(entry.lastModified).toBeUndefined();
  }
});
