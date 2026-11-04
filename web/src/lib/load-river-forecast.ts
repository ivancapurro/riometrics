import { parseTabpronoCentral, parseTabpronoParaguay } from "./forecast-tabprono";
import { isInaReadFailure } from "./ina-failure";
import { fetchInaText, type InaFetchDeps, type InaRequest } from "./ina-fetch";
import { calibradosUrl } from "./ina-urls";
import type { City, ForecastFormat, ForecastRun } from "./types";

export type ForecastReady = {
  kind: "ready";
  run: ForecastRun;
};

export type ForecastUnavailable = {
  kind: "unavailable";
};

export type ForecastNotPublished = {
  kind: "none";
};

export type ForecastLoadResult = ForecastReady | ForecastUnavailable | ForecastNotPublished;

export type ForecastLoadDeps = InaFetchDeps & {
  city: City;
};

export type ForecastLoadRun = ForecastLoadDeps & {
  signal: AbortSignal;
  onView: (view: ForecastLoadResult) => void;
};

export async function loadRiverForecast(deps: ForecastLoadDeps): Promise<ForecastLoadResult> {
  const source = deps.city.forecast;
  if (source === null) {
    return { kind: "none" };
  }
  try {
    const text = await fetchInaText(forecastRequest(source.stationId, deps));
    return { kind: "ready", run: parseForecastText(source.format, text) };
  } catch (error) {
    return failedForecast(error, deps.signal);
  }
}

export async function runRiverForecast(input: ForecastLoadRun): Promise<void> {
  try {
    const view = await loadRiverForecast(input);
    publishForecast(view, input);
  } catch (error) {
    publishForecastFailure(error, input);
  }
}

function forecastRequest(stationId: number, deps: ForecastLoadDeps): InaRequest {
  return { ...deps, url: () => calibradosUrl(stationId) };
}

function parseForecastText(format: ForecastFormat, text: string): ForecastRun {
  switch (format) {
    case "tabprono-central":
      return parseTabpronoCentral(text);
    case "tabprono-paraguay":
      return parseTabpronoParaguay(text);
    default: {
      const exhaustive: never = format;
      return exhaustive;
    }
  }
}

function failedForecast(error: unknown, signal: AbortSignal | undefined): ForecastLoadResult {
  if (signal?.aborted === true) {
    throw error;
  }
  if (isInaReadFailure(error)) {
    return { kind: "unavailable" };
  }
  throw error;
}

function publishForecast(view: ForecastLoadResult, input: ForecastLoadRun): void {
  if (input.signal.aborted) {
    return;
  }
  input.onView(view);
}

function publishForecastFailure(error: unknown, input: ForecastLoadRun): void {
  if (input.signal.aborted) {
    return;
  }
  input.onView({ kind: "unavailable" });
  if (!isInaReadFailure(error)) {
    console.error(error);
  }
}
