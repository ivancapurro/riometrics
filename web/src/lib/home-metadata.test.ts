import { expect, test } from "vitest";

import { buildCityMetadata } from "./city-metadata";
import { CITIES, SITE_ORIGIN, UNOFFICIAL_NOTICE_TEXT } from "./constants";
import { buildHomeJsonLd } from "./home-jsonld";
import { buildHomeMetadata, HOME_META_TITLE } from "./home-metadata";

test("the home metadata names the three rivers, keeps the unofficial notice, and is canonical to /", () => {
  const metadata = buildHomeMetadata();

  for (const river of ["Paraná", "Paraguay", "Uruguay"]) {
    expect(HOME_META_TITLE).toContain(river);
    expect(metadata.description).toContain(river);
  }
  expect(metadata.description).toContain(UNOFFICIAL_NOTICE_TEXT);
  expect(metadata.alternates?.canonical).toBe(`${SITE_ORIGIN}/`);
});

test("no two indexable pages share a title or a description", () => {
  const cityPages = CITIES.map((city) => buildCityMetadata(city));
  const titles = [HOME_META_TITLE, ...cityPages.map((page) => page.title)];
  const descriptions = [buildHomeMetadata(), ...cityPages].map((page) => page.description);

  expect(new Set(titles).size).toBe(CITIES.length + 1);
  expect(new Set(descriptions).size).toBe(CITIES.length + 1);
});

test("the home JSON-LD links the WebSite to its Organization and invents no profiles", () => {
  const [website, organization] = buildHomeJsonLd()["@graph"];

  expect(website).toMatchObject({ "@type": "WebSite", name: "Riometrics", url: `${SITE_ORIGIN}/` });
  expect(website?.publisher).toEqual({ "@id": organization?.["@id"] });
  expect(organization).toMatchObject({ "@type": "Organization", logo: `${SITE_ORIGIN}/icon.png` });
  expect(organization).not.toHaveProperty("sameAs");
});
