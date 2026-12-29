import { artCalendarDate } from "./art-time";
import { isInaReadFailure } from "./ina-failure";
import { fetchInaText, type InaFetchDeps, type InaRequest } from "./ina-fetch";
import { seriesDayUrl, seriesObservationsUrl } from "./ina-urls";
import { parsePastYearText, parseSeriesText } from "./parse-series";
import type { City, SeriesReading } from "./types";
import {
  COMPARISON_YEARS,
  type ComparisonAnchor,
  type ComparisonRow,
  chosenPastDay,
  comparisonAnchor,
  comparisonDay,
  comparisonRowFor,
  readingOnDate,
} from "./year-comparison";

export type ComparisonReady = {
  kind: "ready";
  anchor: Exclude<ComparisonAnchor, { kind: "none" }>;
  rows: readonly ComparisonRow[];
  live: SeriesReading | null;
};

export type ComparisonUnavailable = {
  kind: "unavailable";
};

export type ComparisonEmpty = {
  kind: "empty";
};

export type YearComparisonResult = ComparisonReady | ComparisonUnavailable | ComparisonEmpty;

export type YearComparisonDeps = InaFetchDeps & {
  city: City;
  day?: string | null;
  /** ART day of the page's current reading. With it, the INA is only asked for the past years. */
  currentDate?: string | null;
};

export type YearComparisonRun = YearComparisonDeps & {
  signal: AbortSignal;
  onView: (result: YearComparisonResult) => void;
};

export async function loadYearComparison(deps: YearComparisonDeps): Promise<YearComparisonResult> {
  try {
    if (hasCurrentDate(deps)) {
      return await comparisonFromCurrent(deps.currentDate, deps);
    }
    const text = await fetchInaText(recentRequest(deps));
    return await comparisonFromRecent(text, deps);
  } catch (error) {
    return failedComparison(error, deps.signal);
  }
}

export async function runYearComparison(input: YearComparisonRun): Promise<void> {
  try {
    const view = await loadYearComparison(input);
    publishComparison(view, input);
  } catch (error) {
    publishComparisonFailure(error, input);
  }
}

function hasCurrentDate(
  deps: YearComparisonDeps,
): deps is YearComparisonDeps & { currentDate: string } {
  return typeof deps.currentDate === "string";
}

async function comparisonFromCurrent(
  calendarDate: string,
  deps: YearComparisonDeps,
): Promise<YearComparisonResult> {
  const rows = await loadComparisonRows(deps, calendarDate);
  return { kind: "ready", anchor: { kind: "current", calendarDate }, rows, live: null };
}

async function comparisonFromRecent(
  text: string,
  deps: YearComparisonDeps,
): Promise<YearComparisonResult> {
  const now = deps.now();
  const readings = parseSeriesText(text, deps.city.seriesId, now);
  const today = artCalendarDate(now);
  const live = comparisonAnchor(readings, now);
  const anchor = anchorForDay({ readings, day: deps.day ?? null, today, live });
  if (anchor.kind === "none") {
    return { kind: "empty" };
  }
  const rows = await loadComparisonRows(deps, calendarDateOf(anchor));
  return { kind: "ready", anchor, rows, live: readingOf(live) };
}

async function loadComparisonRows(
  deps: YearComparisonDeps,
  anchorDate: string,
): Promise<ComparisonRow[]> {
  const years = COMPARISON_YEARS.map((year) => loadComparisonYear(deps, anchorDate, year));
  return await Promise.all(years);
}

async function loadComparisonYear(
  deps: YearComparisonDeps,
  anchorDate: string,
  year: number,
): Promise<ComparisonRow> {
  const day = comparisonDay(anchorDate, year);
  if (day === null) {
    return comparisonRowFor(anchorDate, year, { kind: "readings", readings: [] });
  }
  try {
    const text = await fetchInaText(dayRequest(deps, day));
    return rowFromText(text, deps, anchorDate, year);
  } catch (error) {
    return failedYear(error, deps, anchorDate, year);
  }
}

function rowFromText(
  text: string,
  deps: YearComparisonDeps,
  anchorDate: string,
  year: number,
): ComparisonRow {
  const readings = parsePastYearText(text, deps.city.seriesId, deps.now());
  return comparisonRowFor(anchorDate, year, { kind: "readings", readings });
}

function failedYear(
  error: unknown,
  deps: YearComparisonDeps,
  anchorDate: string,
  year: number,
): ComparisonRow {
  if (deps.signal?.aborted === true) {
    throw error;
  }
  if (isInaReadFailure(error)) {
    return comparisonRowFor(anchorDate, year, { kind: "failed" });
  }
  throw error;
}

function failedComparison(error: unknown, signal: AbortSignal | undefined): YearComparisonResult {
  if (signal?.aborted === true) {
    throw error;
  }
  if (isInaReadFailure(error)) {
    return { kind: "unavailable" };
  }
  throw error;
}

function anchorForDay(input: {
  readings: readonly SeriesReading[];
  day: string | null;
  today: string;
  live: ComparisonAnchor;
}): ComparisonAnchor {
  const pastDay = chosenPastDay(input.day, input.today);
  if (pastDay === null) {
    return input.live;
  }
  return anchorOnSelectedDay(input.readings, pastDay);
}

function readingOf(anchor: ComparisonAnchor): SeriesReading | null {
  switch (anchor.kind) {
    case "none":
    case "missing":
    case "current":
      return null;
    case "today":
    case "last-reading":
      return anchor.reading;
    default: {
      const exhaustive: never = anchor;
      return exhaustive;
    }
  }
}

function anchorOnSelectedDay(readings: readonly SeriesReading[], day: string): ComparisonAnchor {
  const reading = readingOnDate(readings, day);
  if (reading === null) {
    return { kind: "missing", calendarDate: day };
  }
  return { kind: "today", reading };
}

function calendarDateOf(anchor: Exclude<ComparisonAnchor, { kind: "none" }>): string {
  switch (anchor.kind) {
    case "today":
    case "last-reading":
      return anchor.reading.calendarDate;
    case "missing":
    case "current":
      return anchor.calendarDate;
    default: {
      const exhaustive: never = anchor;
      return exhaustive;
    }
  }
}

function recentRequest(deps: YearComparisonDeps): InaRequest {
  return inaRequest(deps, (now) => seriesObservationsUrl(deps.city.seriesId, now));
}

function dayRequest(deps: YearComparisonDeps, day: string): InaRequest {
  return inaRequest(deps, () => seriesDayUrl(deps.city.seriesId, day));
}

function inaRequest(deps: YearComparisonDeps, url: (now: Date) => string): InaRequest {
  return {
    fetch: deps.fetch,
    now: deps.now,
    signal: deps.signal,
    timeoutMs: deps.timeoutMs,
    url,
  };
}

function publishComparison(view: YearComparisonResult, input: YearComparisonRun): void {
  if (input.signal.aborted) {
    return;
  }
  input.onView(view);
}

function publishComparisonFailure(error: unknown, input: YearComparisonRun): void {
  if (input.signal.aborted) {
    return;
  }
  input.onView({ kind: "unavailable" });
  if (!isInaReadFailure(error)) {
    console.error(error);
  }
}
