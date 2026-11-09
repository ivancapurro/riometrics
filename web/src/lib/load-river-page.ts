import { warnIfClockSkew } from "./clock-skew";
import { stationSlugForHeightBand } from "./height-band";
import { isInaReadFailure } from "./ina-failure";
import { fetchInaText, type InaFetchDeps, type InaRequest } from "./ina-fetch";
import { seriesObservationsUrl } from "./ina-urls";
import type { LastReadingStore } from "./last-reading";
import { parseSeriesText } from "./parse-series";
import { buildRiverPageView, lastKnownPageView, unavailablePageView } from "./river-page-view";
import { compareWithTrendBase } from "./trend";
import type { City, EmptyPageView, MorningReading, RiverContentView, SeriesReading } from "./types";

export type LoadRiverPageDeps = InaFetchDeps & {
  city: City;
  warn: (message: string) => void;
  lastReadings: LastReadingStore;
};

export type RiverLoadRun = LoadRiverPageDeps & {
  signal: AbortSignal;
  onView: (view: RiverContentView) => void;
};

export async function loadRiverPage(deps: LoadRiverPageDeps): Promise<RiverContentView> {
  try {
    const text = await fetchInaText(seriesRequest(deps));
    return presentSeriesText(text, deps);
  } catch (error) {
    if (deps.signal?.aborted === true) {
      throw error;
    }
    if (isInaReadFailure(error)) {
      return failedReadView(deps);
    }
    throw error;
  }
}

function failedReadView(deps: LoadRiverPageDeps): RiverContentView {
  const last = deps.lastReadings.read(deps.city.slug);
  return last === null
    ? unavailablePageView()
    : lastKnownPageView(last, deps.city.slug, deps.now());
}

export async function runRiverLoad(input: RiverLoadRun): Promise<void> {
  try {
    const view = await loadRiverPage(input);
    publish(view, input);
  } catch (error) {
    publishFailure(error, input);
  }
}

function seriesRequest(deps: LoadRiverPageDeps): InaRequest {
  return { ...deps, url: (now) => seriesObservationsUrl(deps.city.seriesId, now) };
}

function presentSeriesText(text: string, deps: LoadRiverPageDeps): RiverContentView {
  const readings = parseSeriesText(text, deps.city.seriesId, deps.now());
  return presentReadings(readings, deps);
}

function presentReadings(
  readings: readonly SeriesReading[],
  deps: LoadRiverPageDeps,
): RiverContentView {
  const chosen = compareWithTrendBase(readings);
  if (chosen.latest === null) {
    return emptyAt(deps);
  }
  rememberLatest(chosen.latest, deps);
  const view = buildRiverPageView({
    reading: toMorning(chosen.latest),
    trendBase: toMorningOrNull(chosen.trendBase),
    levels: deps.city.levels,
    stationSlug: stationSlugForHeightBand(deps.city.slug),
    now: deps.now(),
    verification: null,
  });
  warnIfClockSkew(view.clockSkewMs, deps.warn);
  return view;
}

function rememberLatest(latest: SeriesReading, deps: LoadRiverPageDeps): void {
  deps.lastReadings.remember(deps.city.slug, {
    centimeters: latest.centimeters,
    calendarDate: latest.calendarDate,
    levels: deps.city.levels,
    observedAtUtc: latest.observedAtUtc,
  });
}

function emptyAt(deps: LoadRiverPageDeps): EmptyPageView {
  return buildRiverPageView({
    reading: null,
    trendBase: null,
    levels: deps.city.levels,
    stationSlug: stationSlugForHeightBand(deps.city.slug),
    now: deps.now(),
    verification: null,
  });
}

function toMorning(reading: SeriesReading): MorningReading {
  return {
    height: reading.centimeters,
    calendarDate: reading.calendarDate,
    observedAtUtc: reading.observedAtUtc,
  };
}

function toMorningOrNull(reading: SeriesReading | null): MorningReading | null {
  if (reading === null) {
    return null;
  }
  return toMorning(reading);
}

function publish(view: RiverContentView, input: RiverLoadRun): void {
  if (input.signal.aborted) {
    return;
  }
  input.onView(view);
}

function publishFailure(error: unknown, input: RiverLoadRun): void {
  if (input.signal.aborted) {
    return;
  }
  input.onView(unavailablePageView());
  if (!isInaReadFailure(error)) {
    console.error(error);
  }
}
