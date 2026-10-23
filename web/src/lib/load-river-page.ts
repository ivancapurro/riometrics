import { warnIfClockSkew } from "./clock-skew";
import {
  InaBodyTooLargeError,
  InaHttpError,
  InaNetworkError,
  InaPayloadError,
  InaTimeoutError,
} from "./errors";
import { fetchSeries18Text, type Series18FetchDeps } from "./ina-fetch";
import { parseSeries18Text } from "./parse-series18";
import { buildRiverPageView, unavailablePageView } from "./river-page-view";
import { compareWithPreviousDay } from "./trend";
import type {
  EmptyPageView,
  FetchLike,
  MorningReading,
  RiverContentView,
  SeriesReading,
} from "./types";

export type LoadRiverPageDeps = Series18FetchDeps & {
  warn: (message: string) => void;
};

export type RiverLoadRun = {
  fetch: FetchLike;
  now: () => Date;
  warn: (message: string) => void;
  signal: AbortSignal;
  onView: (view: RiverContentView) => void;
  timeoutMs?: number;
  maxBytes?: number;
};

export async function loadRiverPage(deps: LoadRiverPageDeps): Promise<RiverContentView> {
  try {
    const text = await fetchSeries18Text(deps);
    return presentSeriesText(text, deps);
  } catch (error) {
    if (deps.signal?.aborted === true) {
      throw error;
    }
    if (error instanceof InaPayloadError) {
      return emptyAt(deps.now());
    }
    if (isTransportFailure(error)) {
      return unavailablePageView();
    }
    throw error;
  }
}

export async function runRiverLoad(input: RiverLoadRun): Promise<void> {
  try {
    const view = await loadRiverPage(input);
    publish(view, input);
  } catch (error) {
    publishFailure(error, input);
  }
}

function presentSeriesText(text: string, deps: LoadRiverPageDeps): RiverContentView {
  const readings = parseSeries18Text(text, deps.now());
  return presentReadings(readings, deps);
}

function presentReadings(
  readings: readonly SeriesReading[],
  deps: LoadRiverPageDeps,
): RiverContentView {
  const chosen = compareWithPreviousDay(readings);
  if (chosen.latest === null) {
    return emptyAt(deps.now());
  }
  const view = buildRiverPageView({
    reading: toMorning(chosen.latest),
    previousDay: toMorningOrNull(chosen.previousDay),
    now: deps.now(),
    verification: null,
  });
  warnIfClockSkew(view.clockSkewMs, deps.warn);
  return view;
}

function emptyAt(now: Date): EmptyPageView {
  return buildRiverPageView({
    reading: null,
    previousDay: null,
    now,
    verification: null,
  });
}

function toMorning(reading: SeriesReading): MorningReading {
  return { height: reading.centimeters, calendarDate: reading.calendarDate };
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
  if (!isTransportFailure(error) && !(error instanceof InaPayloadError)) {
    console.error(error);
  }
}

function isTransportFailure(error: unknown): boolean {
  return (
    error instanceof InaNetworkError ||
    error instanceof InaTimeoutError ||
    error instanceof InaHttpError ||
    error instanceof InaBodyTooLargeError
  );
}
