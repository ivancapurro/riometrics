import { upstreamGaugeOf } from "./cities";
import { isInaReadFailure } from "./ina-failure";
import { fetchInaText, type InaFetchDeps, type InaRequest } from "./ina-fetch";
import { seriesObservationsUrl } from "./ina-urls";
import { parseSeriesText } from "./parse-series";
import { compareWithTrendBase } from "./trend";
import type { City, SeriesReading, UpstreamGauge, UpstreamReadingView } from "./types";
import { buildUpstreamReadingView } from "./upstream-gauge-view";

export type UpstreamReady = {
  kind: "ready";
  view: UpstreamReadingView;
};

export type UpstreamUnavailable = {
  kind: "unavailable";
};

export type UpstreamNotConfigured = {
  kind: "none";
};

export type UpstreamLoadResult = UpstreamReady | UpstreamUnavailable | UpstreamNotConfigured;

export type UpstreamLoadDeps = InaFetchDeps & {
  city: City;
};

export type UpstreamLoadRun = UpstreamLoadDeps & {
  signal: AbortSignal;
  onView: (result: UpstreamLoadResult) => void;
};

export async function loadUpstreamGauge(deps: UpstreamLoadDeps): Promise<UpstreamLoadResult> {
  const gauge = upstreamGaugeOf(deps.city);
  if (gauge === null) {
    return { kind: "none" };
  }
  const now = deps.now();
  try {
    const text = await fetchInaText(seriesRequest(gauge, deps));
    return presentUpstream(parseSeriesText(text, gauge.seriesId, now), gauge, now);
  } catch (error) {
    return failedUpstream(error, deps.signal);
  }
}

export async function runUpstreamGauge(input: UpstreamLoadRun): Promise<void> {
  try {
    const result = await loadUpstreamGauge(input);
    publishUpstream(result, input);
  } catch (error) {
    publishUpstreamFailure(error, input);
  }
}

function seriesRequest(gauge: UpstreamGauge, deps: UpstreamLoadDeps): InaRequest {
  return { ...deps, url: (now) => seriesObservationsUrl(gauge.seriesId, now) };
}

function presentUpstream(
  readings: readonly SeriesReading[],
  gauge: UpstreamGauge,
  now: Date,
): UpstreamLoadResult {
  const comparison = compareWithTrendBase(readings);
  if (comparison.latest === null) {
    return { kind: "unavailable" };
  }
  return {
    kind: "ready",
    view: buildUpstreamReadingView({
      gauge,
      latest: comparison.latest,
      trendBase: comparison.trendBase,
      now,
    }),
  };
}

function failedUpstream(error: unknown, signal: AbortSignal | undefined): UpstreamLoadResult {
  if (signal?.aborted === true) {
    throw error;
  }
  if (isInaReadFailure(error)) {
    return { kind: "unavailable" };
  }
  throw error;
}

function publishUpstream(result: UpstreamLoadResult, input: UpstreamLoadRun): void {
  if (input.signal.aborted) {
    return;
  }
  input.onView(result);
}

function publishUpstreamFailure(error: unknown, input: UpstreamLoadRun): void {
  if (input.signal.aborted) {
    return;
  }
  input.onView({ kind: "unavailable" });
  if (!isInaReadFailure(error)) {
    console.error(error);
  }
}
