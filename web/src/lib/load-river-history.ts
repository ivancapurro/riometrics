import { isInaReadFailure } from "./ina-failure";
import { fetchSeries18Text, type Series18FetchDeps } from "./ina-fetch";
import { parseSeries18Text } from "./parse-series18";
import { series18HistoryObservationsUrl } from "./series18-url";
import type { SeriesReading } from "./types";

export type HistoryReady = {
  kind: "ready";
  readings: readonly SeriesReading[];
};

export type HistoryUnavailable = {
  kind: "unavailable";
};

export type HistoryLoadResult = HistoryReady | HistoryUnavailable;

export type HistoryLoadRun = Series18FetchDeps & {
  signal: AbortSignal;
  onView: (view: HistoryLoadResult) => void;
};

export async function loadRiverHistory(deps: Series18FetchDeps): Promise<HistoryLoadResult> {
  try {
    const text = await fetchSeries18Text(historyDeps(deps));
    return readyReadings(text, deps.now());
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

function historyDeps(deps: Series18FetchDeps): Series18FetchDeps {
  return { ...deps, observationsUrl: series18HistoryObservationsUrl };
}

function readyReadings(text: string, now: Date): HistoryReady {
  return { kind: "ready", readings: parseSeries18Text(text, now) };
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
