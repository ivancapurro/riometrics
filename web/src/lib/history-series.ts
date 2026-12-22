import { artCalendarDate } from "./art-time";
import { isMissingDayBetween, shiftCalendarDate } from "./calendar-date";
import type { CurrentReadingState } from "./current-reading";
import { latestReadingPerDay } from "./daily-readings";
import type { SeriesReading } from "./types";

export type HistorySourceKind = "ina" | "ina-and-prefectura";

export type MergedHistoryReadings = {
  readings: readonly SeriesReading[];
  prefecturaDate: string | null;
};

/** Adds the page's current reading as the last point when the INA series does not have it yet. */
export function mergeCurrentReading(
  readings: readonly SeriesReading[],
  current: CurrentReadingState,
): MergedHistoryReadings {
  if (current.kind !== "reading" || !isNewerThanAll(current.reading, readings)) {
    return { readings, prefecturaDate: null };
  }
  return {
    readings: [...readings, current.reading],
    prefecturaDate: current.source === "prefectura" ? current.reading.calendarDate : null,
  };
}

export function historySourceKind(
  series: HistorySeries,
  prefecturaDate: string | null,
): HistorySourceKind {
  if (prefecturaDate === null) {
    return "ina";
  }
  return series.points.some((point) => point.date === prefecturaDate)
    ? "ina-and-prefectura"
    : "ina";
}

function isNewerThanAll(candidate: SeriesReading, readings: readonly SeriesReading[]): boolean {
  return readings.every((reading) => reading.observedAtUtc < candidate.observedAtUtc);
}

export type HistoryPoint = {
  date: string;
  centimeters: number;
};

export type HistoryExtreme = {
  date: string;
  centimeters: number;
};

export type HistoryExtremes = {
  maximum: HistoryExtreme;
  minimum: HistoryExtreme;
};

export type HistorySeries = {
  points: readonly HistoryPoint[];
  domainStart: string;
  domainEnd: string;
  hasGap: boolean;
  extremes: HistoryExtremes | null;
};

export type HistorySeriesInput = {
  readings: readonly SeriesReading[];
  now: Date;
  periodDays: number;
};

type HistoryDomain = {
  start: string;
  end: string;
};

type ExtremeKind = "maximum" | "minimum";

export function buildHistorySeries(input: HistorySeriesInput): HistorySeries {
  const domain = historyDomain(input.now, input.periodDays);
  const points = pointsInDomain(input.readings, domain);
  return {
    points,
    domainStart: domain.start,
    domainEnd: domain.end,
    hasGap: seriesHasGap(points),
    extremes: extremesOf(points),
  };
}

function historyDomain(now: Date, periodDays: number): HistoryDomain {
  const end = artCalendarDate(now);
  return { start: shiftCalendarDate(end, -lookbackDays(periodDays)), end };
}

const SEVEN_ART_DAYS = 7;
const INCLUDED_TODAY = 1;

function lookbackDays(periodDays: number): number {
  if (periodDays === SEVEN_ART_DAYS) {
    return periodDays - INCLUDED_TODAY;
  }
  return periodDays;
}

function pointsInDomain(readings: readonly SeriesReading[], domain: HistoryDomain): HistoryPoint[] {
  const points: HistoryPoint[] = [];
  for (const reading of latestReadingPerDay(readings).values()) {
    if (isInDomain(reading.calendarDate, domain)) {
      points.push(toPoint(reading));
    }
  }
  points.sort(byDate);
  return points;
}

function toPoint(reading: SeriesReading): HistoryPoint {
  return { date: reading.calendarDate, centimeters: reading.centimeters };
}

function isInDomain(date: string, domain: HistoryDomain): boolean {
  return date >= domain.start && date <= domain.end;
}

function byDate(left: HistoryPoint, right: HistoryPoint): number {
  return left.date.localeCompare(right.date);
}

function seriesHasGap(points: readonly HistoryPoint[]): boolean {
  for (let index = 1; index < points.length; index += 1) {
    if (opensGap(points[index - 1], points[index])) {
      return true;
    }
  }
  return false;
}

function opensGap(previous: HistoryPoint | undefined, current: HistoryPoint | undefined): boolean {
  if (previous === undefined || current === undefined) {
    return false;
  }
  return isMissingDayBetween(previous.date, current.date);
}

function extremesOf(points: readonly HistoryPoint[]): HistoryExtremes | null {
  const first = points[0];
  if (first === undefined) {
    return null;
  }
  return foldExtremes(points, first);
}

function foldExtremes(points: readonly HistoryPoint[], first: HistoryPoint): HistoryExtremes {
  let maximum = first;
  let minimum = first;
  for (const point of points) {
    maximum = prefers(point, maximum, "maximum") ? point : maximum;
    minimum = prefers(point, minimum, "minimum") ? point : minimum;
  }
  return { maximum: toExtreme(maximum), minimum: toExtreme(minimum) };
}

function toExtreme(point: HistoryPoint): HistoryExtreme {
  return { date: point.date, centimeters: point.centimeters };
}

function prefers(point: HistoryPoint, chosen: HistoryPoint, kind: ExtremeKind): boolean {
  if (point.centimeters === chosen.centimeters) {
    return point.date > chosen.date;
  }
  switch (kind) {
    case "maximum":
      return point.centimeters > chosen.centimeters;
    case "minimum":
      return point.centimeters < chosen.centimeters;
    default: {
      const exhaustive: never = kind;
      return exhaustive;
    }
  }
}
