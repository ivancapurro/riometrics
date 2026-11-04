import { isInaReadFailure } from "./ina-failure";
import { fetchInaText, type InaFetchDeps, type InaRequest } from "./ina-fetch";
import { seriesHistoryUrl } from "./ina-urls";
import { parseSeriesText } from "./parse-series";
import type { City, SeriesReading } from "./types";

export type HistoryReady = {
  kind: "ready";
  readings: readonly SeriesReading[];
};

export type HistoryUnavailable = {
  kind: "unavailable";
};

export type HistoryLoadResult = HistoryReady | HistoryUnavailable;

export type HistoryLoadDeps = InaFetchDeps & {
  city: City;
};

export type HistoryLoadRun = HistoryLoadDeps & {
  signal: AbortSignal;
  onView: (view: HistoryLoadResult) => void;
};

export async function loadRiverHistory(deps: HistoryLoadDeps): Promise<HistoryLoadResult> {
  try {
    const text = await fetchInaText(historyRequest(deps));
    return readyReadings(text, deps);
  } catch (error) {
    return failedHistory(error, deps.signal);
  }
}

export async function runRiverHistory(input: HistoryLoadRun): Promise<void> {
  try {
    const view = await loadRiverHistory(input);
    publishHistory(view, input);
  } catch (error) {
    publishHistoryFailure(error, input);
  }
}

function historyRequest(deps: HistoryLoadDeps): InaRequest {
  return { ...deps, url: (now) => seriesHistoryUrl(deps.city.seriesId, now) };
}

function readyReadings(text: string, deps: HistoryLoadDeps): HistoryReady {
  return { kind: "ready", readings: parseSeriesText(text, deps.city.seriesId, deps.now()) };
}

function failedHistory(error: unknown, signal: AbortSignal | undefined): HistoryLoadResult {
  if (signal?.aborted === true) {
    throw error;
  }
  if (isInaReadFailure(error)) {
    return { kind: "unavailable" };
  }
  throw error;
}

function publishHistory(view: HistoryLoadResult, input: HistoryLoadRun): void {
  if (input.signal.aborted) {
    return;
  }
  input.onView(view);
}

function publishHistoryFailure(error: unknown, input: HistoryLoadRun): void {
  if (input.signal.aborted) {
    return;
  }
  input.onView({ kind: "unavailable" });
  if (!isInaReadFailure(error)) {
    console.error(error);
  }
}
