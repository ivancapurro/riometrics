import { expect, test } from "vitest";

import { requireCity } from "../test/builders";
import { buildCityMetadata } from "./city-metadata";
import { BRAND_NAME, CITIES, SITE_ORIGIN, UNOFFICIAL_NOTICE_TEXT } from "./constants";

test("builds title with city name, river, and Riometrics", () => {
  const city = requireCity("paso-de-la-patria");

  const metadata = buildCityMetadata(city);

  expect(metadata.title).toContain(city.name);
  expect(metadata.title).toContain(city.river);
  expect(metadata.title).toContain(BRAND_NAME);
});

test("builds Spanish description containing the exact unofficial notice text", () => {
  const city = requireCity("rosario");

  const metadata = buildCityMetadata(city);

  expect(metadata.description).toContain("No es una alerta oficial");
  expect(metadata.description).toContain(UNOFFICIAL_NOTICE_TEXT);
  expect(metadata.description).toContain(city.name);
  expect(metadata.description).toContain(city.river);
});

test("sets absolute canonical URL without query string and matching OpenGraph metadata", () => {
  const city = requireCity("concepcion-del-uruguay");
  const expectedUrl = `${SITE_ORIGIN}/ciudad/${city.slug}`;

  const metadata = buildCityMetadata(city);

  expect(metadata.alternates?.canonical).toBe(expectedUrl);
  expect(expectedUrl).not.toContain("?");
  expect(metadata.openGraph).toEqual({
    title: metadata.title,
    description: metadata.description,
    url: expectedUrl,
    siteName: BRAND_NAME,
    locale: "es_AR",
    type: "website",
  });
});

test("produces unique canonical URLs for all 13 catalog cities", () => {
  const canonicals = CITIES.map((city) => buildCityMetadata(city).alternates?.canonical);

  expect(canonicals).toHaveLength(13);
  expect(new Set(canonicals).size).toBe(13);
});
