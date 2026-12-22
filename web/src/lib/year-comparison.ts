import { artCalendarDate } from "./art-time";
import { isCalendarDate, parseCalendarDate } from "./calendar-date";
import { latestReadingPerDay } from "./daily-readings";
import { isStaleReading, morningReadingAgeMs } from "./reading-age";
import type { MorningReading, SeriesReading } from "./types";

export const COMPARISON_YEARS = [1983, 1992, 1998, 2014, 2023] as const;

export type ComparisonValue =
  | { kind: "height"; centimeters: number }
  | { kind: "missing" }
  | { kind: "unavailable" };

export type ComparisonRow = {
  label: string;
  value: ComparisonValue;
};

export type ComparisonFound =
  | { kind: "failed" }
  | { kind: "readings"; readings: readonly SeriesReading[] };

/** `current` leaves the height to the page's current reading; the rest carry an INA reading. */
export type ComparisonAnchor =
  | { kind: "none" }
  | { kind: "missing"; calendarDate: string }
  | { kind: "current"; calendarDate: string }
  | DatedAnchor;

export type DatedAnchor =
  | { kind: "today"; reading: SeriesReading }
  | { kind: "last-reading"; reading: SeriesReading };

/** The chosen day when it is a past one. No day, or today, means the page's current reading. */
export function chosenPastDay(day: string | null, today: string): string | null {
  return day === today ? null : day;
}

export function currentAnchor(reading: SeriesReading, now: Date): DatedAnchor {
  return { kind: freshToday([reading], now) === null ? "last-reading" : "today", reading };
}

export function comparisonAnchor(readings: readonly SeriesReading[], now: Date): ComparisonAnchor {
  const today = freshToday(readings, now);
  if (today !== null) {
    return { kind: "today", reading: today };
  }
  const latest = latestReading(readings);
  if (latest === null) {
    return { kind: "none" };
  }
  return { kind: "last-reading", reading: latest };
}

export function latestReading(readings: readonly SeriesReading[]): SeriesReading | null {
  let latest: SeriesReading | null = null;
  for (const reading of latestReadingPerDay(readings).values()) {
    latest = laterByDate(latest, reading);
  }
  return latest;
}

export function readingOnDate(
  readings: readonly SeriesReading[],
  date: string,
): SeriesReading | null {
  return latestReadingPerDay(readings).get(date) ?? null;
}

export function comparisonDay(anchorDate: string, year: number): string | null {
  const date = parseCalendarDate(anchorDate);
  const candidate = `${year}-${pad2(date.month)}-${pad2(date.day)}`;
  return isCalendarDate(candidate) ? candidate : null;
}

export function comparisonLabel(anchorDate: string, year: number): string {
  const date = parseCalendarDate(anchorDate);
  return `${pad2(date.day)}/${pad2(date.month)}/${year}`;
}

export function comparisonRowFor(
  anchorDate: string,
  year: number,
  found: ComparisonFound,
): ComparisonRow {
  const label = comparisonLabel(anchorDate, year);
  const day = comparisonDay(anchorDate, year);
  if (day === null) {
    return missingRow(label);
  }
  return rowForDay(label, day, found);
}

function freshToday(readings: readonly SeriesReading[], now: Date): SeriesReading | null {
  const reading = readingOnDate(readings, artCalendarDate(now));
  if (reading === null || isStaleReading(ageOf(reading, now))) {
    return null;
  }
  return reading;
}

function ageOf(reading: SeriesReading, now: Date): number {
  return morningReadingAgeMs(asMorning(reading), now);
}

function asMorning(reading: SeriesReading): MorningReading {
  return {
    height: reading.centimeters,
    calendarDate: reading.calendarDate,
    observedAtUtc: reading.observedAtUtc,
  };
}

function laterByDate(current: SeriesReading | null, reading: SeriesReading): SeriesReading {
  if (current === null || reading.calendarDate > current.calendarDate) {
    return reading;
  }
  return current;
}

function rowForDay(label: string, day: string, found: ComparisonFound): ComparisonRow {
  switch (found.kind) {
    case "failed":
      return { label, value: { kind: "unavailable" } };
    case "readings":
      return rowFromReadings(label, day, found.readings);
    default: {
      const exhaustive: never = found;
      return exhaustive;
    }
  }
}

function rowFromReadings(
  label: string,
  day: string,
  readings: readonly SeriesReading[],
): ComparisonRow {
  const reading = readingOnDate(readings, day);
  if (reading === null) {
    return missingRow(label);
  }
  return { label, value: { kind: "height", centimeters: reading.centimeters } };
}

function missingRow(label: string): ComparisonRow {
  return { label, value: { kind: "missing" } };
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}
