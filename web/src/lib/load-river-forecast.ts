import { FORECAST_19_URL } from "./constants";
import { type ForecastRun, parseForecast19 } from "./forecast19";
import { isInaReadFailure } from "./ina-failure";
import { fetchSeries18Text, type Series18FetchDeps } from "./ina-fetch";

export type ForecastReady = {
  kind: "ready";
  run: ForecastRun;
};

export type ForecastUnavailable = {
  kind: "unavailable";
};

export type ForecastLoadResult = ForecastReady | ForecastUnavailable;

export type ForecastLoadRun = Series18FetchDeps & {
  signal: AbortSignal;
  onView: (view: ForecastLoadResult) => void;
};

export async function loadRiverForecast(deps: Series18FetchDeps): Promise<ForecastLoadResult> {
  try {
    const text = await fetchSeries18Text(forecastDeps(deps));
    return { kind: "ready", run: parseForecast19(text) };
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

function forecastDeps(deps: Series18FetchDeps): Series18FetchDeps {
  return { ...deps, observationsUrl: () => FORECAST_19_URL };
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
