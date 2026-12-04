import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import {
  BRAND_NAME,
  CITIES,
  CITY_OFFICIAL_REFERRAL_TEXT,
  CITY_REVALIDATE_SECONDS,
  CITY_SNAPSHOT_NO_DATA_TEXT,
  LOADING_TEXT,
  MS_PER_HOUR,
  MS_PER_MINUTE,
  NEXT_BUILD_PHASE,
  PREFECTURA_API_PATH,
  PREFECTURA_PRIMARY_SOURCE_LABEL,
  PREFECTURA_SOURCE,
  PREFECTURA_STALE_AFTER_HOURS,
  SITE_ORIGIN,
  STALE_READING_AFTER_HOURS,
  STALE_WARNING_LEAD,
  STATUS_EVACUATION_TEXT,
  UNOFFICIAL_NOTICE_TEXT,
} from "../../../lib/constants";
import { CitySnapshotUnavailableError } from "../../../lib/errors";
import { formatReferenceLevelsLine } from "../../../lib/reference-levels";
import { rawObservation, rawSeries, requireCity } from "../../../test/builders";
import inaObs18 from "../../../test/fixtures/ina-observaciones-18.json";
import CityRoutePage, {
  dynamicParams,
  generateMetadata,
  generateStaticParams,
  revalidate,
} from "./page";

const { notFoundMock } = vi.hoisted(() => ({
  notFoundMock: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

vi.mock("next/navigation", () => ({
  notFound: notFoundMock,
}));

const FRESH_OBS_NOW = new Date("2026-11-03T12:00:00.000Z");

type StubFetchOptions = {
  inaBody?: string;
  inaStatus?: number;
  inaFail?: boolean;
  prefecturaStations?: Record<string, unknown>;
  prefecturaStatus?: number;
  prefecturaFail?: boolean;
};

function stubGlobalFetch(options: StubFetchOptions): void {
  vi.stubGlobal("fetch", async (input: string) => {
    if (input.includes(PREFECTURA_API_PATH)) {
      if (options.prefecturaFail) {
        throw new TypeError("prefectura down");
      }
      return new Response(
        JSON.stringify({
          stations: options.prefecturaStations ?? {},
          source: PREFECTURA_SOURCE,
        }),
        { status: options.prefecturaStatus ?? 200 },
      );
    }
    if (input.includes("alerta.ina.gob.ar")) {
      if (options.inaFail) {
        throw new TypeError("ina down");
      }
      return new Response(options.inaBody ?? "[]", { status: options.inaStatus ?? 200 });
    }
    throw new TypeError("noaa down");
  });
}

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  notFoundMock.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("route config exports literal revalidate 1800, dynamicParams false, and all 13 slugs", () => {
  const source = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");

  expect(revalidate).toBe(CITY_REVALIDATE_SECONDS);
  expect(source).toContain(`export const revalidate = ${CITY_REVALIDATE_SECONDS};`);
  expect(dynamicParams).toBe(false);
  expect(generateStaticParams()).toEqual(CITIES.map((city) => ({ slug: city.slug })));
  expect(generateStaticParams()).toHaveLength(13);
});

test("unknown slug calls notFound()", async () => {
  await expect(
    CityRoutePage({ params: Promise.resolve({ slug: "ciudad-inexistente" }) }),
  ).rejects.toThrow("NEXT_NOT_FOUND");
  expect(notFoundMock).toHaveBeenCalledTimes(1);
});

test("generateMetadata returns per-city title, unofficial notice, canonical, and OpenGraph without fetching", async () => {
  const fetchSpy = vi.fn();
  vi.stubGlobal("fetch", fetchSpy);
  const city = requireCity("rosario");

  const metadata = await generateMetadata({ params: Promise.resolve({ slug: city.slug }) });

  expect(fetchSpy).not.toHaveBeenCalled();
  expect(metadata.title).toContain(city.name);
  expect(metadata.title).toContain(city.river);
  expect(metadata.title).toContain(BRAND_NAME);
  expect(metadata.description).toContain("No es una alerta oficial");
  expect(metadata.alternates?.canonical).toBe(`${SITE_ORIGIN}/ciudad/${city.slug}`);
  expect(metadata.openGraph).toMatchObject({
    url: `${SITE_ORIGIN}/ciudad/${city.slug}`,
    siteName: BRAND_NAME,
    locale: "es_AR",
    type: "website",
  });
});

test("generateMetadata returns empty object for unknown slug", async () => {
  const metadata = await generateMetadata({
    params: Promise.resolve({ slug: "ciudad-inexistente" }),
  });

  expect(metadata).toEqual({});
});

test("propagates CitySnapshotUnavailableError during revalidate when both sources fail", async () => {
  stubGlobalFetch({ inaFail: true, prefecturaFail: true });

  await expect(
    CityRoutePage({ params: Promise.resolve({ slug: "paso-de-la-patria" }) }),
  ).rejects.toBeInstanceOf(CitySnapshotUnavailableError);
});

test("renders Sin dato without 0,00 m when both sources fail during build phase", async () => {
  vi.stubEnv("NEXT_PHASE", NEXT_BUILD_PHASE);
  stubGlobalFetch({ inaFail: true, prefecturaFail: true });

  const html = renderToStaticMarkup(
    await CityRoutePage({ params: Promise.resolve({ slug: "paso-de-la-patria" }) }),
  );

  expect(html).toContain(CITY_SNAPSHOT_NO_DATA_TEXT);
  expect(html).not.toContain("0,00");
  expect(html).not.toContain(LOADING_TEXT);
});

test("renders full server HTML for INA reading with height, (ART), source, trend, thresholds, status, notice and referral without digits", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(FRESH_OBS_NOW);
  const city = requireCity("paso-de-la-patria");
  const lastTwo = inaObs18.slice(-2);
  stubGlobalFetch({
    inaBody: JSON.stringify(lastTwo),
    prefecturaStations: {
      "paso-de-la-patria": {
        height_m: 7.25,
        observed_at_art: "2026-11-03T08:00:00-03:00",
        prefectura_id: "120",
      },
    },
  });

  const html = renderToStaticMarkup(
    await CityRoutePage({ params: Promise.resolve({ slug: city.slug }) }),
  );

  expect(html).toContain("7,27\u00A0m");
  expect(html).toContain("INA");
  expect(html).toContain('data-testid="river-trend"');
  expect(html).toContain(formatReferenceLevelsLine(city.levels) ?? "");
  expect(html).toContain(STATUS_EVACUATION_TEXT);
  expect(html).toContain(UNOFFICIAL_NOTICE_TEXT);
  expect(html).toContain(CITY_OFFICIAL_REFERRAL_TEXT);
  expect(CITY_OFFICIAL_REFERRAL_TEXT).not.toMatch(/\d/);
  expect(html).toContain('data-testid="prefectura-line"');
  expect(html).not.toContain(LOADING_TEXT);
  expect(html).not.toContain("maplibre-gl");
  const jsonLdMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  expect(jsonLdMatch).not.toBeNull();
  const jsonLd = JSON.parse(jsonLdMatch?.[1] ?? "");
  expect(jsonLd["@context"]).toBe("https://schema.org");
  expect(jsonLd["@graph"][1].variableMeasured.value).toBe(7.27);
});

test("renders (ART) in INA source line when observation includes a non-midnight hour", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(FRESH_OBS_NOW);
  stubGlobalFetch({
    inaBody: rawSeries([
      rawObservation({ timestart: "2026-11-02T12:00:00.000Z", valorText: "5.40" }),
      rawObservation({ timestart: "2026-11-03T12:00:00.000Z", valorText: "5.43" }),
    ]),
    prefecturaFail: true,
  });

  const html = renderToStaticMarkup(
    await CityRoutePage({ params: Promise.resolve({ slug: "paso-de-la-patria" }) }),
  );

  expect(html).toContain("5,43\u00A0m");
  expect(html).toContain("03/11 09:00 (ART)");
});

test("renders stale warning Dato viejo when INA reading is older than 40 hours", async () => {
  const staleNow = new Date(
    Date.parse("2026-11-03T09:00:00.000Z") +
      STALE_READING_AFTER_HOURS * MS_PER_HOUR +
      MS_PER_MINUTE,
  );
  vi.useFakeTimers();
  vi.setSystemTime(staleNow);
  stubGlobalFetch({
    inaBody: JSON.stringify(inaObs18.slice(-2)),
    prefecturaFail: true,
  });

  const html = renderToStaticMarkup(
    await CityRoutePage({ params: Promise.resolve({ slug: "paso-de-la-patria" }) }),
  );

  expect(html).toContain(STALE_WARNING_LEAD);
});

test("renders Prefectura-primary page when INA fails and Prefectura responds, with no invented trend and no prefectura-line", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(FRESH_OBS_NOW);
  stubGlobalFetch({
    inaFail: true,
    prefecturaStations: {
      "paso-de-la-patria": {
        height_m: 4.12,
        observed_at_art: "2026-11-03T08:00:00-03:00",
        prefectura_id: "120",
      },
    },
  });

  const html = renderToStaticMarkup(
    await CityRoutePage({ params: Promise.resolve({ slug: "paso-de-la-patria" }) }),
  );

  expect(html).toContain("4,12\u00A0m");
  expect(html).toContain(PREFECTURA_PRIMARY_SOURCE_LABEL);
  expect(html).toContain("(ART)");
  expect(html).not.toContain('data-testid="prefectura-line"');
  expect(html).not.toContain('data-testid="river-trend"');
  expect(html).not.toContain(LOADING_TEXT);
});

test("renders stale warning Dato viejo when Prefectura is primary and older than 34 hours", async () => {
  const staleNow = new Date(
    Date.parse("2026-11-03T11:00:00.000Z") +
      PREFECTURA_STALE_AFTER_HOURS * MS_PER_HOUR +
      MS_PER_MINUTE,
  );
  vi.useFakeTimers();
  vi.setSystemTime(staleNow);
  stubGlobalFetch({
    inaFail: true,
    prefecturaStations: {
      "paso-de-la-patria": {
        height_m: 4.12,
        observed_at_art: "2026-11-03T08:00:00-03:00",
        prefectura_id: "120",
      },
    },
  });

  const html = renderToStaticMarkup(
    await CityRoutePage({ params: Promise.resolve({ slug: "paso-de-la-patria" }) }),
  );

  expect(html).toContain(STALE_WARNING_LEAD);
  expect(html).toContain(PREFECTURA_PRIMARY_SOURCE_LABEL);
});

test("renders Prefectura-primary page without prefectura-line when INA is > 3 h older than Prefectura", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(FRESH_OBS_NOW);
  stubGlobalFetch({
    inaBody: rawSeries([
      rawObservation({ timestart: "2026-11-03T06:00:00.000Z", valorText: "5.40" }),
    ]),
    prefecturaStations: {
      "paso-de-la-patria": {
        height_m: 6.15,
        observed_at_art: "2026-11-03T08:00:00-03:00",
        prefectura_id: "120",
      },
    },
  });

  const html = renderToStaticMarkup(
    await CityRoutePage({ params: Promise.resolve({ slug: "paso-de-la-patria" }) }),
  );

  expect(html).toContain("6,15\u00A0m");
  expect(html).toContain(PREFECTURA_PRIMARY_SOURCE_LABEL);
  expect(html).not.toContain('data-testid="prefectura-line"');
});

test.each(CITIES.map((city) => city.slug))(
  "smoke: renders %s without loading text",
  async (slug) => {
    vi.stubEnv("NEXT_PHASE", NEXT_BUILD_PHASE);
    stubGlobalFetch({ inaFail: true, prefecturaFail: true });

    const html = renderToStaticMarkup(await CityRoutePage({ params: Promise.resolve({ slug }) }));

    expect(html).toContain(requireCity(slug).name);
    expect(html).toContain(UNOFFICIAL_NOTICE_TEXT);
    expect(html).not.toContain(LOADING_TEXT);
  },
);
