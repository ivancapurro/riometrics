import { findCity } from "./cities";
import {
  CITY_SNAPSHOT_NO_DATA_TEXT,
  NEXT_BUILD_PHASE,
  SERVER_FETCH_MAX_BYTES,
  SERVER_FETCH_TIMEOUT_MS,
} from "./constants";
import { CityCatalogError, CitySnapshotUnavailableError } from "./errors";
import { stationSlugForHeightBand } from "./height-band";
import { isInaReadFailure } from "./ina-failure";
import { fetchInaText } from "./ina-fetch";
import { seriesObservationsUrl } from "./ina-urls";
import {
  loadPrefectura,
  type PrefecturaLoadDeps,
  type PrefecturaLoadResult,
  signalReason,
} from "./load-prefectura";
import { parseSeriesText } from "./parse-series";
import { resolvePrimaryRiverView } from "./primary-reading";
import { formatReferenceLevelsLine } from "./reference-levels";
import { buildRiverPageView, unavailablePageView } from "./river-page-view";
import { compareWithTrendBase } from "./trend";
import type {
  City,
  EmptyPageView,
  FetchLike,
  MorningReading,
  ReadingPageView,
  RiverPageView,
  SeriesReading,
} from "./types";

export type SnapshotPhase = "build" | "revalidate";

export type CitySnapshotView = ReadingPageView | EmptyPageView;

export type CitySnapshot = {
  city: City;
  view: CitySnapshotView;
  prefecturaLine: string | null;
  prefectura: PrefecturaLoadResult;
};

export type LoadCitySnapshotDeps = {
  slug: string;
  phase: SnapshotPhase;
  fetch: FetchLike;
  now: () => Date;
  signal?: AbortSignal;
  timeoutMs?: number;
  maxBytes?: number;
};

type ResolvedSnapshotDeps = LoadCitySnapshotDeps & {
  timeoutMs: number;
  maxBytes: number;
};

type SnapshotResolutionInput = {
  city: City;
  inaView: RiverPageView;
  prefecturaResult: PrefecturaLoadResult;
  deps: LoadCitySnapshotDeps;
};

export function resolveSnapshotPhase(
  env: Readonly<Record<string, string | undefined>>,
): SnapshotPhase {
  return env.NEXT_PHASE === NEXT_BUILD_PHASE ? "build" : "revalidate";
}

export async function loadCitySnapshot(deps: LoadCitySnapshotDeps): Promise<CitySnapshot> {
  const city = requireCatalogCity(deps.slug);
  if (deps.signal?.aborted === true) {
    throw signalReason(deps.signal);
  }
  const resolvedDeps = resolveSnapshotDeps(deps);
  const [inaView, prefecturaResult] = await Promise.all([
    loadInaView(city, resolvedDeps),
    loadPrefectura(prefecturaDeps(city, resolvedDeps)),
  ]);
  return resolveSnapshot({ city, inaView, prefecturaResult, deps: resolvedDeps });
}

function resolveSnapshotDeps(deps: LoadCitySnapshotDeps): ResolvedSnapshotDeps {
  return {
    ...deps,
    timeoutMs: deps.timeoutMs ?? SERVER_FETCH_TIMEOUT_MS,
    maxBytes: deps.maxBytes ?? SERVER_FETCH_MAX_BYTES,
  };
}

function requireCatalogCity(slug: string): City {
  const city = findCity(slug);
  if (city === null) {
    throw new CityCatalogError(`Unknown city slug: ${slug}`);
  }
  return city;
}

function prefecturaDeps(city: City, deps: ResolvedSnapshotDeps): PrefecturaLoadDeps {
  return {
    city,
    fetch: deps.fetch,
    now: deps.now,
    signal: deps.signal,
    timeoutMs: deps.timeoutMs,
    maxBytes: deps.maxBytes,
  };
}

async function loadInaView(city: City, deps: ResolvedSnapshotDeps): Promise<RiverPageView> {
  try {
    const text = await fetchInaText({
      fetch: deps.fetch,
      now: deps.now,
      signal: deps.signal,
      timeoutMs: deps.timeoutMs,
      maxBytes: deps.maxBytes,
      url: (now) => seriesObservationsUrl(city.seriesId, now),
    });
    return buildInaView(text, city, deps.now());
  } catch (error) {
    if (deps.signal?.aborted === true || !isInaReadFailure(error)) {
      throw error;
    }
    return unavailablePageView();
  }
}

function buildInaView(text: string, city: City, now: Date): RiverPageView {
  const readings = parseSeriesText(text, city.seriesId, now);
  const chosen = compareWithTrendBase(readings);
  if (chosen.latest === null) {
    return unavailablePageView();
  }
  return buildRiverPageView({
    reading: toMorningReading(chosen.latest),
    trendBase: chosen.trendBase === null ? null : toMorningReading(chosen.trendBase),
    levels: city.levels,
    stationSlug: stationSlugForHeightBand(city.slug),
    now,
    verification: null,
  });
}

function toMorningReading(reading: SeriesReading): MorningReading {
  return {
    height: reading.centimeters,
    calendarDate: reading.calendarDate,
    observedAtUtc: reading.observedAtUtc,
  };
}

function resolveSnapshot(input: SnapshotResolutionInput): CitySnapshot {
  const { city, inaView, prefecturaResult, deps } = input;
  const resolved = resolvePrimaryRiverView({
    inaView,
    prefectura: prefecturaResult.kind === "ready" ? prefecturaResult.reading : null,
    city,
    now: deps.now(),
  });
  if (resolved.kind === "reading") {
    return {
      city,
      view: resolved,
      prefecturaLine: selectPrefecturaLine(resolved, prefecturaResult),
      prefectura: prefecturaResult,
    };
  }
  if (deps.phase === "revalidate") {
    throw new CitySnapshotUnavailableError(city.slug);
  }
  return {
    city,
    view: buildNoDataView(city),
    prefecturaLine: null,
    prefectura: prefecturaResult,
  };
}

function selectPrefecturaLine(
  resolved: ReadingPageView,
  prefecturaResult: PrefecturaLoadResult,
): string | null {
  if (resolved.primarySource !== "ina" || prefecturaResult.kind === "none") {
    return null;
  }
  return prefecturaResult.line;
}

function buildNoDataView(city: City): EmptyPageView {
  return {
    kind: "empty",
    emptyMessage: CITY_SNAPSHOT_NO_DATA_TEXT,
    referenceLevelsLine: formatReferenceLevelsLine(city.levels),
    verificationLine: null,
  };
}
