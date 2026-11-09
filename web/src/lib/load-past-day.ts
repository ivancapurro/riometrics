import { isInaReadFailure } from "./ina-failure";
import { fetchInaText, type InaFetchDeps, type InaRequest } from "./ina-fetch";
import { seriesPastDayUrl } from "./ina-urls";
import { parseSeriesText } from "./parse-series";
import type { City, SeriesReading } from "./types";

export type PastDayReady = {
  kind: "ready";
  readings: readonly SeriesReading[];
};

export type PastDayUnavailable = {
  kind: "unavailable";
};

export type PastDayLoadResult = PastDayReady | PastDayUnavailable;

export type PastDayLoadDeps = InaFetchDeps & {
  city: City;
};

export type PastDayLoadRun = PastDayLoadDeps & {
  signal: AbortSignal;
  onView: (view: PastDayLoadResult) => void;
};

export async function loadPastDay(deps: PastDayLoadDeps): Promise<PastDayLoadResult> {
  try {
    const text = await fetchInaText(pastDayRequest(deps));
    return readyReadings(text, deps);
  } catch (error) {
    return failedPastDay(error, deps.signal);
  }
}

export async function runPastDay(input: PastDayLoadRun): Promise<void> {
  try {
    const view = await loadPastDay(input);
    publishPastDay(view, input);
  } catch (error) {
    publishPastDayFailure(error, input);
  }
}

function pastDayRequest(deps: PastDayLoadDeps): InaRequest {
  return { ...deps, url: (now) => seriesPastDayUrl(deps.city.seriesId, now) };
}

function readyReadings(text: string, deps: PastDayLoadDeps): PastDayReady {
  return { kind: "ready", readings: parseSeriesText(text, deps.city.seriesId, deps.now()) };
}

function failedPastDay(error: unknown, signal: AbortSignal | undefined): PastDayLoadResult {
  if (signal?.aborted === true) {
    throw error;
  }
  if (isInaReadFailure(error)) {
    return { kind: "unavailable" };
  }
  throw error;
}

function publishPastDay(view: PastDayLoadResult, input: PastDayLoadRun): void {
  if (input.signal.aborted) {
    return;
  }
  input.onView(view);
}

function publishPastDayFailure(error: unknown, input: PastDayLoadRun): void {
  if (input.signal.aborted) {
    return;
  }
  input.onView({ kind: "unavailable" });
  if (!isInaReadFailure(error)) {
    console.error(error);
  }
}
