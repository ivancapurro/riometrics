import { describe, expect, test, vi } from "vitest";
import { cityFactory, rawObservation, rawSeries, requireCity } from "../test/builders";
import { hang } from "../test/fetch-stubs";
import { upstreamGaugeOf, upstreamHistoryCity } from "./cities";
import { CITIES } from "./constants";
import {
  loadUpstreamGauge,
  runUpstreamGauge,
  type UpstreamLoadResult,
} from "./load-upstream-gauge";
import { isPrefecturaAllowlistedCity } from "./prefectura";
import type { FetchLike, SeriesReading, UpstreamGauge } from "./types";
import { buildUpstreamReadingView } from "./upstream-gauge-view";

const NBSP = "\u00A0";
const NOW = new Date("2026-10-22T18:00:00.000Z");
const now = () => NOW;
const ITATI_SERIES_PATH = "/series/17/";

describe("the upstream table", () => {
  test.each([
    ["paso-de-la-patria", 17],
    ["corrientes", 18],
    ["barranqueras", 18],
    ["goya", 19],
    ["parana", 23],
    ["santa-fe", 23],
    ["rosario", 29],
    ["formosa", null],
    ["santo-tome", null],
    ["paso-de-los-libres", 68],
    ["concordia", 72],
    ["concepcion-del-uruguay", 79],
    ["gualeguaychu", 81],
  ])("%s reads the upstream gauge on series %s", (slug, seriesId) => {
    expect(upstreamGaugeOf(requireCity(slug))?.seriesId ?? null).toBe(seriesId);
  });

  test("every upstream reference resolves inside the catalog", () => {
    for (const city of CITIES) {
      expect(() => upstreamGaugeOf(city)).not.toThrow();
    }
  });

  test("Corrientes reads Paso de la Patria with the catalog's own levels", () => {
    expect(upstreamGaugeOf(requireCity("corrientes"))).toEqual({
      seriesId: 18,
      name: "Paso de la Patria",
      levels: requireCity("paso-de-la-patria").levels,
    });
  });

  test.each([
    ["santa-fe", "goya"],
    ["parana", "goya"],
    ["rosario", "parana"],
    ["goya", "corrientes"],
    ["corrientes", "paso-de-la-patria"],
    ["barranqueras", "paso-de-la-patria"],
    ["paso-de-los-libres", "santo-tome"],
    ["concordia", "paso-de-los-libres"],
    ["concepcion-del-uruguay", "concordia"],
    ["gualeguaychu", "concepcion-del-uruguay"],
    ["paso-de-la-patria", null],
    ["formosa", null],
    ["santo-tome", null],
  ])("%s charts Prefectura history for %s", (slug, station) => {
    expect(upstreamHistoryCity(requireCity(slug))?.slug ?? null).toBe(station);
  });

  test("every chartable upstream station is on the Prefectura history list", () => {
    for (const city of CITIES) {
      const station = upstreamHistoryCity(city);
      if (station !== null) {
        expect(isPrefecturaAllowlistedCity(station.slug)).toBe(true);
      }
    }
  });

  test("Paso de la Patria reads Itatí with the levels INA publishes for series 17", () => {
    expect(upstreamGaugeOf(requireCity("paso-de-la-patria"))).toEqual({
      seriesId: 17,
      name: "Itatí",
      levels: { alertCm: 680, evacuationCm: 750 },
    });
  });
});

describe("buildUpstreamReadingView", () => {
  test("shows the height, the reading date, the 24 h trend and the status against the gauge's levels", () => {
    const view = buildUpstreamReadingView({
      gauge: itati(),
      latest: reading("2026-10-22", 650),
      trendBase: reading("2026-10-21", 620),
      now: NOW,
    });

    expect(view.readingLine).toBe(
      `6,50${NBSP}m · Medido el 22/10 · Subió 30${NBSP}cm desde el 21/10 · Debajo del nivel de alerta`,
    );
    expect(view.staleWarning).toBeNull();
    expect(view.trendArrow).toBe("up");
  });

  test("a fall is down, a flat reading is steady, and a missing base has no arrow", () => {
    expect(arrowOf(620, 650)).toBe("down");
    expect(arrowOf(650, 650)).toBe("steady");
    expect(arrowOf(650, null)).toBeNull();
  });

  test("says sin niveles de referencia and shows no status when the gauge publishes no levels", () => {
    const view = buildUpstreamReadingView({
      gauge: { ...itati(), levels: null },
      latest: reading("2026-10-22", 650),
      trendBase: null,
      now: NOW,
    });

    expect(view.readingLine).toBe(`6,50${NBSP}m · Medido el 22/10 · sin niveles de referencia`);
  });

  test("warns Dato viejo with the reading's day when the reading is older than 40 hours", () => {
    const view = buildUpstreamReadingView({
      gauge: itati(),
      latest: reading("2026-10-20", 650),
      trendBase: null,
      now: NOW,
    });

    expect(view.staleWarning).toBe("Dato viejo (20/10)");
  });

  test("names the span of a trend base that is not yesterday", () => {
    const view = buildUpstreamReadingView({
      gauge: itati(),
      latest: reading("2026-10-22", 650),
      trendBase: reading("2026-10-19", 620),
      now: NOW,
    });

    expect(view.readingLine).toContain(`Subió 30${NBSP}cm desde el 19/10 (en 3${NBSP}días)`);
  });

  test("never states an arrival date, an hour, or a count of days until the water arrives", () => {
    const view = buildUpstreamReadingView({
      gauge: itati(),
      latest: reading("2026-10-22", 650),
      trendBase: reading("2026-10-21", 620),
      now: NOW,
    });

    expect(view.readingLine).not.toMatch(/\d{1,2}:\d{2}|hace |llega|horas?|va a subir/);
    expect(view.readingLine).not.toMatch(/\d+\s?días/);
  });
});

describe("loadUpstreamGauge", () => {
  test("asks INA for the upstream series and reads its latest reading", async () => {
    const seen: string[] = [];
    const fetch = recordingFetch(seen, itatiBody("6.50"));

    const result = await loadUpstreamGauge({ city: cityFactory(), fetch, now });

    expect(seen).toEqual([expect.stringContaining(ITATI_SERIES_PATH)]);
    expect(result).toEqual({
      kind: "ready",
      view: expect.objectContaining({ readingLine: expect.stringContaining("6,50") }),
    });
  });

  test("judges the upstream reading against the upstream levels, not the city's", async () => {
    const result = await loadUpstreamGauge({
      city: cityFactory(),
      fetch: recordingFetch([], itatiBody("6.50")),
      now,
    });

    expect(readyLine(result)).toContain("Debajo del nivel de alerta");
    expect(readyLine(result)).not.toContain("Sobre nivel de alerta");
  });

  test("a city without an upstream gauge asks INA for nothing", async () => {
    const seen: string[] = [];

    const result = await loadUpstreamGauge({
      city: requireCity("formosa"),
      fetch: recordingFetch(seen, itatiBody("6.50")),
      now,
    });

    expect(result).toEqual({ kind: "none" });
    expect(seen).toEqual([]);
  });

  test("an upstream answer with no reading for its series is unavailable", async () => {
    const body = rawSeries([rawObservation({ seriesId: 18, valorText: "6.50" })]);

    const result = await loadUpstreamGauge({
      city: cityFactory(),
      fetch: recordingFetch([], body),
      now,
    });

    expect(result).toEqual({ kind: "unavailable" });
  });

  test("an HTTP failure from INA is unavailable, not a thrown error", async () => {
    const fetch: FetchLike = async () => new Response("no", { status: 500 });

    const result = await loadUpstreamGauge({ city: cityFactory(), fetch, now });

    expect(result).toEqual({ kind: "unavailable" });
  });

  test("an aborted request reports nothing", async () => {
    const onView = vi.fn();
    const controller = new AbortController();
    const fetch: FetchLike = async (_url, init) => hang(init.signal);

    const run = runUpstreamGauge({
      city: cityFactory(),
      fetch,
      now,
      signal: controller.signal,
      onView,
    });
    controller.abort();
    await run;

    expect(onView).not.toHaveBeenCalled();
  });
});

function itati(): UpstreamGauge {
  const gauge = upstreamGaugeOf(requireCity("paso-de-la-patria"));
  if (gauge === null) {
    throw new Error("Paso de la Patria must have an upstream gauge");
  }
  return gauge;
}

function arrowOf(latestCm: number, previousCm: number | null) {
  return buildUpstreamReadingView({
    gauge: itati(),
    latest: reading("2026-10-22", latestCm),
    trendBase: previousCm === null ? null : reading("2026-10-21", previousCm),
    now: NOW,
  }).trendArrow;
}

function reading(calendarDate: string, centimeters: number): SeriesReading {
  return {
    centimeters,
    calendarDate,
    observedAtUtc: `${calendarDate}T03:00:00.000Z`,
  };
}

function itatiBody(valorText: string): string {
  return rawSeries([rawObservation({ seriesId: 17, valorText })]);
}

function recordingFetch(seen: string[], body: string): FetchLike {
  return async (url) => {
    seen.push(url);
    return new Response(body, { status: 200 });
  };
}

function readyLine(result: UpstreamLoadResult): string {
  if (result.kind !== "ready") {
    throw new Error(`Expected a ready upstream, got ${result.kind}`);
  }
  return result.view.readingLine;
}
