import { expect, test } from "vitest";

import { requireCity } from "../test/builders";
import { buildCityJsonLd, serializeJsonLd } from "./city-jsonld";
import {
  BRAND_NAME,
  CITY_SNAPSHOT_NO_DATA_TEXT,
  INA_ORIGIN,
  PREFECTURA_SOURCE,
  SITE_ORIGIN,
  UNOFFICIAL_NOTICE_TEXT,
} from "./constants";
import type { CitySnapshot } from "./load-city-snapshot";
import type { EmptyPageView, ReadingPageView } from "./types";

function readingView(overrides: Partial<ReadingPageView> = {}): ReadingPageView {
  return {
    kind: "reading",
    primarySource: "ina",
    measurement: {
      centimeters: 727,
      calendarDate: "2026-11-03",
      observedAtUtc: "2026-11-03T12:00:00.000Z",
    },
    observedAt: new Date("2026-11-03T12:00:00.000Z"),
    heightLabel: "7,27\u00A0m",
    heightBand: null,
    status: null,
    sourceLine: "INA · 03/11 09:00 (ART)",
    morningReadingLine: null,
    trendLine: null,
    prefecturaTrendLine: null,
    referenceLevelsLine: null,
    verificationLine: null,
    staleWarning: null,
    notice: null,
    clockSkewMs: null,
    ...overrides,
  };
}

function emptyView(): EmptyPageView {
  return {
    kind: "empty",
    emptyMessage: CITY_SNAPSHOT_NO_DATA_TEXT,
    referenceLevelsLine: null,
    verificationLine: null,
  };
}

function snapshotFactory(overrides: Partial<CitySnapshot> = {}): CitySnapshot {
  return {
    city: requireCity("paso-de-la-patria"),
    view: readingView(),
    prefecturaLine: null,
    prefectura: { kind: "none" },
    ...overrides,
  };
}

test("builds schema.org @graph with Place and Dataset for an INA reading", () => {
  const snapshot = snapshotFactory();

  const jsonLd = buildCityJsonLd(snapshot);

  expect(jsonLd["@context"]).toBe("https://schema.org");
  expect(jsonLd["@graph"]).toHaveLength(2);

  const [place, dataset] = jsonLd["@graph"];
  expect(place).toMatchObject({
    "@type": "Place",
    name: "Paso de la Patria",
    url: `${SITE_ORIGIN}/ciudad/paso-de-la-patria`,
    address: {
      "@type": "PostalAddress",
      addressRegion: "Corrientes",
      addressCountry: "AR",
    },
    containedInPlace: {
      "@type": "Place",
      name: "Río Paraná",
    },
  });
  expect(dataset).toMatchObject({
    "@type": "Dataset",
    url: `${SITE_ORIGIN}/ciudad/paso-de-la-patria`,
    dateModified: "2026-11-03T12:00:00.000Z",
    publisher: { "@type": "Organization", name: BRAND_NAME, url: SITE_ORIGIN },
    creator: {
      "@type": "Organization",
      name: "Instituto Nacional del Agua (INA)",
      url: INA_ORIGIN,
    },
    isBasedOn: INA_ORIGIN,
    variableMeasured: {
      "@type": "PropertyValue",
      name: "Altura del río",
      value: 7.27,
      unitCode: "MTR",
      unitText: "m",
    },
  });
  expect(String(dataset.description)).toContain(UNOFFICIAL_NOTICE_TEXT);
});

test("uses Prefectura Naval Argentina and never mixes INA when primarySource is prefectura", () => {
  const snapshot = snapshotFactory({
    view: readingView({
      primarySource: "prefectura",
      heightLabel: "4,12\u00A0m",
      observedAt: new Date("2026-11-03T11:00:00.000Z"),
    }),
  });

  const jsonLd = buildCityJsonLd(snapshot);
  const [, dataset] = jsonLd["@graph"];

  expect(dataset.creator).toEqual({
    "@type": "Organization",
    name: PREFECTURA_SOURCE,
  });
  expect(dataset.isBasedOn).toBeUndefined();
  expect(JSON.stringify(dataset)).not.toContain("INA");
  expect(JSON.stringify(dataset)).not.toContain(INA_ORIGIN);
  expect(dataset.variableMeasured).toMatchObject({ value: 4.12 });
});

test("parses negative and zero heights in meters", () => {
  const negative = buildCityJsonLd(
    snapshotFactory({ view: readingView({ heightLabel: "-0,15\u00A0m" }) }),
  );
  const zero = buildCityJsonLd(
    snapshotFactory({ view: readingView({ heightLabel: "0,00\u00A0m" }) }),
  );

  expect(negative["@graph"][1].variableMeasured).toMatchObject({ value: -0.15 });
  expect(zero["@graph"][1].variableMeasured).toMatchObject({ value: 0 });
});

test("omits level, dateModified, and source reading when view is empty (sin dato)", () => {
  const snapshot = snapshotFactory({ view: emptyView() });

  const jsonLd = buildCityJsonLd(snapshot);
  const [place, dataset] = jsonLd["@graph"];

  expect(place.name).toBe("Paso de la Patria");
  expect(dataset["@type"]).toBe("Dataset");
  expect(dataset.dateModified).toBeUndefined();
  expect(dataset.variableMeasured).toBeUndefined();
  expect(dataset.creator).toBeUndefined();
  expect(dataset.isBasedOn).toBeUndefined();
});

test("serializeJsonLd escapes < and line/paragraph separators and round-trips via JSON.parse", () => {
  const payload = {
    note: "</script><script>alert(1)</script>\u2028\u2029",
  };

  const serialized = serializeJsonLd(payload);

  expect(serialized).not.toContain("</script>");
  expect(serialized).not.toContain("<");
  expect(serialized).toContain("\\u003c/script>");
  expect(serialized).not.toContain("\u2028");
  expect(serialized).not.toContain("\u2029");
  expect(JSON.parse(serialized)).toEqual(payload);
});
