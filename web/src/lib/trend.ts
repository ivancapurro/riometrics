import { calendarDaysBetween, formatDayMonth } from "./calendar-date";
import { TREND_MAX_BASE_AGE_DAYS, TREND_SPAN_UNIT, TREND_YESTERDAY_AGE_DAYS } from "./constants";
import { heightCentimeters } from "./height-centimeters";
import { formatNumberUnit } from "./number-unit";
import type { SeriesReading } from "./types";

export type DailyComparison = {
  latest: SeriesReading | null;
  previousDay: SeriesReading | null;
};

export type DailyTrendInput = {
  latestCm: number;
  latestDate: string;
  previousCm: number;
  previousDate: string;
};

export function formatDailyTrend(input: DailyTrendInput): string | null {
  const ageDays = calendarDaysBetween(input.latestDate, input.previousDate);
  if (!isTrendBaseAge(ageDays)) {
    return null;
  }
  const deltaCm = heightCentimeters(input.latestCm) - heightCentimeters(input.previousCm);
  return withSpan(trendSentence(deltaCm, input.previousDate), ageDays);
}

export function formatTrendSpan(ageDays: number): string {
  return `(en ${formatNumberUnit(ageDays, TREND_SPAN_UNIT)})`;
}

export function compareWithPreviousDay(readings: readonly SeriesReading[]): DailyComparison {
  const byDate = latestPerDay(readings);
  const latestDate = newestDate(byDate);
  if (latestDate === null) {
    return { latest: null, previousDay: null };
  }
  return comparisonOn(byDate, latestDate);
}

function withSpan(sentence: string, ageDays: number): string {
  if (ageDays === TREND_YESTERDAY_AGE_DAYS) {
    return sentence;
  }
  return `${sentence} ${formatTrendSpan(ageDays)}`;
}

function trendSentence(deltaCm: number, previousDate: string): string {
  const when = formatDayMonth(previousDate);
  if (deltaCm > 0) {
    return `sube ${formatNumberUnit(deltaCm, "cm")} desde el ${when}`;
  }
  if (deltaCm < 0) {
    return `baja ${formatNumberUnit(Math.abs(deltaCm), "cm")} desde el ${when}`;
  }
  return `igual desde el ${when}`;
}

function isTrendBaseAge(ageDays: number): boolean {
  return ageDays >= TREND_YESTERDAY_AGE_DAYS && ageDays <= TREND_MAX_BASE_AGE_DAYS;
}

function comparisonOn(byDate: Map<string, SeriesReading>, latestDate: string): DailyComparison {
  return {
    latest: byDate.get(latestDate) ?? null,
    previousDay: earlierBase(byDate, latestDate),
  };
}

function earlierBase(byDate: Map<string, SeriesReading>, latestDate: string): SeriesReading | null {
  const earlierDate = newestEarlierDate(byDate, latestDate);
  if (earlierDate === null || !isTrendBaseAge(calendarDaysBetween(latestDate, earlierDate))) {
    return null;
  }
  return byDate.get(earlierDate) ?? null;
}

function newestEarlierDate(byDate: Map<string, SeriesReading>, latestDate: string): string | null {
  let earlier: string | null = null;
  for (const date of byDate.keys()) {
    if (date < latestDate && (earlier === null || date > earlier)) {
      earlier = date;
    }
  }
  return earlier;
}

function latestPerDay(readings: readonly SeriesReading[]): Map<string, SeriesReading> {
  const byDate = new Map<string, SeriesReading>();
  for (const reading of readings) {
    const current = byDate.get(reading.calendarDate);
    if (current === undefined || reading.observedAtUtc >= current.observedAtUtc) {
      byDate.set(reading.calendarDate, reading);
    }
  }
  return byDate;
}

function newestDate(byDate: Map<string, SeriesReading>): string | null {
  let newest: string | null = null;
  for (const date of byDate.keys()) {
    if (newest === null || date > newest) {
      newest = date;
    }
  }
  return newest;
}
