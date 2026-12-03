import { afterEach, describe, expect, test, vi } from "vitest";

import { rawObservation, rawSeries, requireCity } from "../test/builders";
import { hang } from "../test/fetch-stubs";
import inaFixture18 from "../test/fixtures/ina-observaciones-18.json";
import {
  CITY_SNAPSHOT_NO_DATA_TEXT,
  INA_NETWORK_RETRIES,
  INA_ORIGIN,
  NEXT_BUILD_PHASE,
  PREFECTURA_SOURCE,
  PREFECTURA_STALE_AFTER_HOURS,
  PREFECTURA_UNAVAILABLE_TEXT,
  SERVER_FETCH_MAX_BYTES,
  SERVER_FETCH_TIMEOUT_MS,
  STALE_READING_AFTER_HOURS,
} from "./constants";
import { CityCatalogError, CitySnapshotUnavailableError } from "./errors";
import { seriesObservationsUrl } from "./ina-urls";
import {
  type CitySnapshotView,
  loadCitySnapshot,
  resolveSnapshotPhase,
} from "./load-city-snapshot";
import * as prefecturaModule from "./prefectura";
import { prefecturaApiUrl } from "./prefectura";
import { formatStaleWarning } from "./stale-warning";
import type { FetchLike, ReadingPageView } from "./types";

const PASO_SLUG = "paso-de-la-patria";
const NOW_AFTER_FIXTURE = new Date("2026-11-03T15:00:00.000Z");
const SENTINEL_TOKEN = "UPSTREAM_SECRET_SENTINEL_XYZ";
const MS_PER_HOUR = 3_600_000;

type PrefecturaStationInput = {
  slug?: string;
  prefecturaId?: string;
  heightM?: number;
  observedAtArt?: string;
  variationM?: number;
  periodH?: number;
};

function prefecturaStationsJson(input: PrefecturaStationInput = {}): string {
  const slug = input.slug ?? PASO_SLUG;
  const station: Record<string, unknown> = {
    height_m: input.heightM ?? 7.12,
    observed_at_art: input.observedAtArt ?? "2026-11-03T08:00:00-03:00",
    prefectura_id: input.prefecturaId ?? "120",
  };
  if (input.variationM !== undefined && input.periodH !== undefined) {
    station.variation_m = input.variationM;
    station.period_h = input.periodH;
  }
  return JSON.stringify({
    stations: { [slug]: station },
    source: PREFECTURA_SOURCE,
  });
}

function jsonResponse(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: { "content-type": "application/json" },
  });
}

function oversizedBodyResponse(byteCount: number): Response {
  const chunk = new Uint8Array(byteCount);
  return new Response(chunk, {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

function routeFetch(handlers: {
  ina: (url: string, init: RequestInit) => Promise<Response>;
  prefectura: (url: string, init: RequestInit) => Promise<Response>;
  onUrl?: (url: string) => void;
}): FetchLike {
  return async (url, init) => {
    handlers.onUrl?.(url);
    if (url.startsWith(`${INA_ORIGIN}/`)) {
      return await handlers.ina(url, init);
    }
    if (url === prefecturaApiUrl()) {
      return await handlers.prefectura(url, init);
    }
    throw new Error(`Unexpected URL requested: ${url}`);
  };
}

function asReading(view: CitySnapshotView): ReadingPageView {
  expect(view.kind).toBe("reading");
  if (view.kind !== "reading") {
    throw new Error(`Expected reading view, got ${view.kind}`);
  }
  return view;
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("resolveSnapshotPhase", () => {
  test("returns build when NEXT_PHASE is phase-production-build", () => {
    // Arrange
    const env = { NEXT_PHASE: NEXT_BUILD_PHASE };

    // Act
    const phase = resolveSnapshotPhase(env);

    // Assert
    expect(phase).toBe("build");
  });

  test("returns revalidate when NEXT_PHASE is unset or another phase", () => {
    // Arrange
    const unsetEnv = {};
    const serverEnv = { NEXT_PHASE: "phase-production-server" };

    // Act & Assert
    expect(resolveSnapshotPhase(unsetEnv)).toBe("revalidate");
    expect(resolveSnapshotPhase(serverEnv)).toBe("revalidate");
  });
});

describe("loadCitySnapshot", () => {
  test("returns INA reading view and separate prefecturaLine when INA wins (< 3 h gap)", async () => {
    // Arrange
    const city = requireCity(PASO_SLUG);
    const fetch = routeFetch({
      ina: async () => jsonResponse(JSON.stringify(inaFixture18)),
      prefectura: async () =>
        jsonResponse(
          prefecturaStationsJson({
            heightM: 7.3,
            observedAtArt: "2026-11-03T08:00:00-03:00",
          }),
        ),
    });

    // Act
    const snapshot = await loadCitySnapshot({
      slug: PASO_SLUG,
      phase: "revalidate",
      fetch,
      now: () => NOW_AFTER_FIXTURE,
    });

    // Assert
    expect(snapshot.city).toEqual(city);
    const view = asReading(snapshot.view);
    expect(view).toMatchObject({
      primarySource: "ina",
      heightLabel: "7,27\u00A0m",
      sourceLine: "INA · 03/11",
      trendLine: "Bajó 8\u00A0cm desde el 02/11",
      prefecturaTrendLine: null,
      status: { label: "Sobre nivel de evacuación", level: "evacuation" },
      referenceLevelsLine:
        "Alerta 6,50\u00A0m; Evacuación 7,00\u00A0m. Fuente: INA (Inst. Nacional del Agua).",
    });
    expect(snapshot.prefecturaLine).toBe(
      "Prefectura: 7,30\u00A0m · 03/11 08:00 (ART) · Fuente: Prefectura Naval Argentina",
    );
  });

  test("appends (ART) to INA sourceLine when INA observation carries a real clock stamp", async () => {
    // Arrange
    const inaBody = rawSeries([
      rawObservation({ timestart: "2026-11-02T03:00:00.000Z", valorText: "7.35" }),
      rawObservation({ timestart: "2026-11-03T15:00:00.000Z", valorText: "7.27" }),
    ]);
    const fetch = routeFetch({
      ina: async () => jsonResponse(inaBody),
      prefectura: async () =>
        jsonResponse(prefecturaStationsJson({ observedAtArt: "2026-11-03T12:00:00-03:00" })),
    });

    // Act
    const snapshot = await loadCitySnapshot({
      slug: PASO_SLUG,
      phase: "revalidate",
      fetch,
      now: () => new Date("2026-11-03T18:00:00.000Z"),
    });

    // Assert
    const view = asReading(snapshot.view);
    expect(view.primarySource).toBe("ina");
    expect(view.sourceLine).toBe("INA · 03/11 12:00 (ART)");
  });

  test("returns Prefectura reading view with both trends and null prefecturaLine when Prefectura is >= 3 h newer", async () => {
    // Arrange
    const fetch = routeFetch({
      ina: async () => jsonResponse(JSON.stringify(inaFixture18)),
      prefectura: async () =>
        jsonResponse(
          prefecturaStationsJson({
            heightM: 7.4,
            observedAtArt: "2026-11-03T09:00:00-03:00",
            variationM: 0.15,
            periodH: 12,
          }),
        ),
    });

    // Act
    const snapshot = await loadCitySnapshot({
      slug: PASO_SLUG,
      phase: "revalidate",
      fetch,
      now: () => NOW_AFTER_FIXTURE,
    });

    // Assert
    const view = asReading(snapshot.view);
    expect(view).toMatchObject({
      primarySource: "prefectura",
      heightLabel: "7,40\u00A0m",
      sourceLine: "Prefectura Naval · 03/11 09:00 (ART)",
      prefecturaTrendLine: "Crece 0,15\u00A0m en 12\u00A0h",
      trendLine: "Bajó 8\u00A0cm desde el 02/11",
    });
    expect(snapshot.prefecturaLine).toBeNull();
  });

  test.each([
    {
      label: "HTTP 500",
      inaHandler: async () => jsonResponse("error", 500),
    },
    {
      label: "body exceeding 2 MiB",
      inaHandler: async () => oversizedBodyResponse(SERVER_FETCH_MAX_BYTES + 1),
    },
    {
      label: "invalid JSON",
      inaHandler: async () => jsonResponse("{not-json"),
    },
  ])(
    "falls back to Prefectura with null INA trend when INA fails ($label)",
    async ({ inaHandler }) => {
      // Arrange
      const fetch = routeFetch({
        ina: inaHandler,
        prefectura: async () =>
          jsonResponse(
            prefecturaStationsJson({
              heightM: 7.12,
              observedAtArt: "2026-11-03T08:00:00-03:00",
              variationM: 0.1,
              periodH: 6,
            }),
          ),
      });

      // Act
      const snapshot = await loadCitySnapshot({
        slug: PASO_SLUG,
        phase: "revalidate",
        fetch,
        now: () => NOW_AFTER_FIXTURE,
      });

      // Assert
      const view = asReading(snapshot.view);
      expect(view).toMatchObject({
        primarySource: "prefectura",
        heightLabel: "7,12\u00A0m",
        sourceLine: "Prefectura Naval · 03/11 08:00 (ART)",
        prefecturaTrendLine: "Crece 0,10\u00A0m en 6\u00A0h",
        trendLine: null,
      });
      expect(snapshot.prefecturaLine).toBeNull();
    },
  );

  test("falls back to Prefectura without INA trend when INA hangs past timeout attempts", async () => {
    // Arrange
    vi.useFakeTimers();
    const fetch = routeFetch({
      ina: async (_url, init) => await hang(init.signal),
      prefectura: async () =>
        jsonResponse(
          prefecturaStationsJson({
            heightM: 7.12,
            observedAtArt: "2026-11-03T08:00:00-03:00",
          }),
        ),
    });

    // Act
    const promise = loadCitySnapshot({
      slug: PASO_SLUG,
      phase: "revalidate",
      fetch,
      now: () => NOW_AFTER_FIXTURE,
    });
    await vi.advanceTimersByTimeAsync(SERVER_FETCH_TIMEOUT_MS * (INA_NETWORK_RETRIES + 1));
    const snapshot = await promise;

    // Assert
    const view = asReading(snapshot.view);
    expect(view).toMatchObject({
      primarySource: "prefectura",
      heightLabel: "7,12\u00A0m",
      sourceLine: "Prefectura Naval · 03/11 08:00 (ART)",
      prefecturaTrendLine: null,
      trendLine: null,
    });
    expect(snapshot.prefecturaLine).toBeNull();
  });

  test("falls back to Prefectura without INA trend when INA returns empty array", async () => {
    // Arrange
    const fetch = routeFetch({
      ina: async () => jsonResponse("[]"),
      prefectura: async () =>
        jsonResponse(
          prefecturaStationsJson({
            heightM: 6.85,
            observedAtArt: "2026-11-03T08:00:00-03:00",
          }),
        ),
    });

    // Act
    const snapshot = await loadCitySnapshot({
      slug: PASO_SLUG,
      phase: "revalidate",
      fetch,
      now: () => NOW_AFTER_FIXTURE,
    });

    // Assert
    const view = asReading(snapshot.view);
    expect(view.primarySource).toBe("prefectura");
    expect(view.trendLine).toBeNull();
    expect(snapshot.prefecturaLine).toBeNull();
  });

  test("returns INA view with unavailable prefecturaLine when Prefectura fails", async () => {
    // Arrange
    const fetch = routeFetch({
      ina: async () => jsonResponse(JSON.stringify(inaFixture18)),
      prefectura: async () => jsonResponse("bad gateway", 502),
    });

    // Act
    const snapshot = await loadCitySnapshot({
      slug: PASO_SLUG,
      phase: "revalidate",
      fetch,
      now: () => NOW_AFTER_FIXTURE,
    });

    // Assert
    const view = asReading(snapshot.view);
    expect(view.primarySource).toBe("ina");
    expect(snapshot.prefecturaLine).toBe(PREFECTURA_UNAVAILABLE_TEXT);
  });

  test("rejects with CitySnapshotUnavailableError when both sources fail in revalidate phase", async () => {
    // Arrange
    const fetch = routeFetch({
      ina: async () => jsonResponse("error", 500),
      prefectura: async () => jsonResponse("error", 502),
    });

    // Act & Assert
    await expect(
      loadCitySnapshot({
        slug: PASO_SLUG,
        phase: "revalidate",
        fetch,
        now: () => NOW_AFTER_FIXTURE,
      }),
    ).rejects.toBeInstanceOf(CitySnapshotUnavailableError);
  });

  test("resolves to EmptyPageView with CITY_SNAPSHOT_NO_DATA_TEXT and no 0,00 m when both fail in build phase", async () => {
    // Arrange
    const fetch = routeFetch({
      ina: async () => jsonResponse("error", 500),
      prefectura: async () => jsonResponse("error", 502),
    });

    // Act
    const snapshot = await loadCitySnapshot({
      slug: PASO_SLUG,
      phase: "build",
      fetch,
      now: () => NOW_AFTER_FIXTURE,
    });

    // Assert
    expect(snapshot.view).toEqual({
      kind: "empty",
      emptyMessage: CITY_SNAPSHOT_NO_DATA_TEXT,
      referenceLevelsLine:
        "Alerta 6,50\u00A0m; Evacuación 7,00\u00A0m. Fuente: INA (Inst. Nacional del Agua).",
      verificationLine: null,
    });
    expect(snapshot.prefecturaLine).toBeNull();
    expect(JSON.stringify(snapshot.view)).not.toContain("0,00");
  });

  test("formats stale warning with Dato viejo (never Atrasado) when INA > 40 h or Prefectura > 34 h", async () => {
    // Arrange
    const staleNow = new Date(
      Date.parse("2026-11-03T09:00:00.000Z") + (STALE_READING_AFTER_HOURS + 1) * MS_PER_HOUR,
    );
    const staleInaFetch = routeFetch({
      ina: async () => jsonResponse(JSON.stringify(inaFixture18)),
      prefectura: async () => jsonResponse("error", 502),
    });
    const stalePrefecturaObservedAt = "2026-11-01T00:00:00-03:00";
    const stalePrefecturaNow = new Date(
      Date.parse(stalePrefecturaObservedAt) + (PREFECTURA_STALE_AFTER_HOURS + 1) * MS_PER_HOUR,
    );
    const stalePrefecturaFetch = routeFetch({
      ina: async () => jsonResponse("error", 500),
      prefectura: async () =>
        jsonResponse(prefecturaStationsJson({ observedAtArt: stalePrefecturaObservedAt })),
    });

    // Act
    const inaSnapshot = await loadCitySnapshot({
      slug: PASO_SLUG,
      phase: "revalidate",
      fetch: staleInaFetch,
      now: () => staleNow,
    });
    const prefecturaSnapshot = await loadCitySnapshot({
      slug: PASO_SLUG,
      phase: "revalidate",
      fetch: stalePrefecturaFetch,
      now: () => stalePrefecturaNow,
    });

    // Assert
    const inaView = asReading(inaSnapshot.view);
    const prefecturaView = asReading(prefecturaSnapshot.view);
    expect(inaView.staleWarning).toBe(formatStaleWarning("2026-11-03"));
    expect(inaView.staleWarning).toContain("Dato viejo");
    expect(inaView.staleWarning).not.toContain("Atrasado");
    expect(prefecturaView.staleWarning).toBe(formatStaleWarning("2026-11-01"));
    expect(prefecturaView.staleWarning).toContain("Dato viejo");
    expect(prefecturaView.staleWarning).not.toContain("Atrasado");
  });

  test("requests only the allowlisted INA seriesObservationsUrl and Prefectura stations URL with no query string", async () => {
    // Arrange
    const city = requireCity(PASO_SLUG);
    const requestedUrls: string[] = [];
    const fetch = routeFetch({
      ina: async () => jsonResponse(JSON.stringify(inaFixture18)),
      prefectura: async () => jsonResponse(prefecturaStationsJson()),
      onUrl: (url) => {
        requestedUrls.push(url);
      },
    });

    // Act
    await loadCitySnapshot({
      slug: PASO_SLUG,
      phase: "revalidate",
      fetch,
      now: () => NOW_AFTER_FIXTURE,
    });

    // Assert
    const expectedInaUrl = seriesObservationsUrl(city.seriesId, NOW_AFTER_FIXTURE);
    const expectedPrefecturaUrl = prefecturaApiUrl();
    expect(expectedPrefecturaUrl).not.toContain("?");
    expect(new Set(requestedUrls)).toEqual(new Set([expectedInaUrl, expectedPrefecturaUrl]));
  });

  test("throws CityCatalogError with zero fetch calls when slug is unknown", async () => {
    // Arrange
    const fetchSpy = vi.fn<FetchLike>();

    // Act & Assert
    await expect(
      loadCitySnapshot({
        slug: "ciudad-inexistente",
        phase: "revalidate",
        fetch: fetchSpy,
        now: () => NOW_AFTER_FIXTURE,
      }),
    ).rejects.toBeInstanceOf(CityCatalogError);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test("abandons hanging Prefectura at SERVER_FETCH_TIMEOUT_MS (8 s) and keeps INA view", async () => {
    // Arrange
    vi.useFakeTimers();
    const fetch = routeFetch({
      ina: async () => jsonResponse(JSON.stringify(inaFixture18)),
      prefectura: async (_url, init) => await hang(init.signal),
    });

    // Act
    const promise = loadCitySnapshot({
      slug: PASO_SLUG,
      phase: "revalidate",
      fetch,
      now: () => NOW_AFTER_FIXTURE,
    });
    await vi.advanceTimersByTimeAsync(SERVER_FETCH_TIMEOUT_MS);
    const snapshot = await promise;

    // Assert
    const view = asReading(snapshot.view);
    expect(view.primarySource).toBe("ina");
    expect(snapshot.prefecturaLine).toBe(PREFECTURA_UNAVAILABLE_TEXT);
  });

  test("rejects Prefectura response exceeding SERVER_FETCH_MAX_BYTES and keeps INA view", async () => {
    // Arrange
    const fetch = routeFetch({
      ina: async () => jsonResponse(JSON.stringify(inaFixture18)),
      prefectura: async () => oversizedBodyResponse(SERVER_FETCH_MAX_BYTES + 1),
    });

    // Act
    const snapshot = await loadCitySnapshot({
      slug: PASO_SLUG,
      phase: "revalidate",
      fetch,
      now: () => NOW_AFTER_FIXTURE,
    });

    // Assert
    const view = asReading(snapshot.view);
    expect(view.primarySource).toBe("ina");
    expect(snapshot.prefecturaLine).toBe(PREFECTURA_UNAVAILABLE_TEXT);
  });

  test("never logs upstream response bodies to console", async () => {
    // Arrange
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const fetch = routeFetch({
      ina: async () => jsonResponse(`{"bad":"${SENTINEL_TOKEN}"}`, 200),
      prefectura: async () => jsonResponse(`{"bad":"${SENTINEL_TOKEN}"}`, 502),
    });

    // Act
    await expect(
      loadCitySnapshot({
        slug: PASO_SLUG,
        phase: "revalidate",
        fetch,
        now: () => NOW_AFTER_FIXTURE,
      }),
    ).rejects.toBeInstanceOf(CitySnapshotUnavailableError);

    // Assert
    const allLoggedText = [...logSpy.mock.calls, ...warnSpy.mock.calls, ...errorSpy.mock.calls]
      .flat()
      .map(String)
      .join(" ");
    expect(allLoggedText).not.toContain(SENTINEL_TOKEN);
  });

  test("includes prefectura ready result on snapshot when Prefectura succeeds", async () => {
    // Arrange
    const fetch = routeFetch({
      ina: async () => jsonResponse(JSON.stringify(inaFixture18)),
      prefectura: async () => jsonResponse(prefecturaStationsJson({ heightM: 7.12 })),
    });

    // Act
    const snapshot = await loadCitySnapshot({
      slug: PASO_SLUG,
      phase: "revalidate",
      fetch,
      now: () => NOW_AFTER_FIXTURE,
    });

    // Assert
    expect(snapshot.prefectura.kind).toBe("ready");
    if (snapshot.prefectura.kind === "ready") {
      expect(snapshot.prefectura.reading.centimeters).toBe(712);
      expect(snapshot.prefectura.line).toContain("7,12");
    }
  });

  test("includes prefectura unavailable result on snapshot when Prefectura fails (reading and build Sin dato)", async () => {
    // Arrange
    const inaOkFetch = routeFetch({
      ina: async () => jsonResponse(JSON.stringify(inaFixture18)),
      prefectura: async () => jsonResponse("error", 502),
    });
    const bothFailFetch = routeFetch({
      ina: async () => jsonResponse("error", 500),
      prefectura: async () => jsonResponse("error", 502),
    });

    // Act
    const readingSnapshot = await loadCitySnapshot({
      slug: PASO_SLUG,
      phase: "revalidate",
      fetch: inaOkFetch,
      now: () => NOW_AFTER_FIXTURE,
    });
    const emptySnapshot = await loadCitySnapshot({
      slug: PASO_SLUG,
      phase: "build",
      fetch: bothFailFetch,
      now: () => NOW_AFTER_FIXTURE,
    });

    // Assert
    expect(readingSnapshot.prefectura).toEqual({
      kind: "unavailable",
      line: PREFECTURA_UNAVAILABLE_TEXT,
    });
    expect(emptySnapshot.prefectura).toEqual({
      kind: "unavailable",
      line: PREFECTURA_UNAVAILABLE_TEXT,
    });
  });

  test("includes prefectura none result on snapshot when city is not Prefectura-allowlisted", async () => {
    // Arrange
    vi.spyOn(prefecturaModule, "isPrefecturaAllowlistedCity").mockReturnValueOnce(false);
    const fetch = routeFetch({
      ina: async () => jsonResponse(JSON.stringify(inaFixture18)),
      prefectura: async () => jsonResponse(prefecturaStationsJson()),
    });

    // Act
    const snapshot = await loadCitySnapshot({
      slug: PASO_SLUG,
      phase: "revalidate",
      fetch,
      now: () => NOW_AFTER_FIXTURE,
    });

    // Assert
    expect(snapshot.prefectura).toEqual({ kind: "none" });
    expect(snapshot.prefecturaLine).toBeNull();
  });
});
