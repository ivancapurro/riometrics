import { calendarDaysBetween, formatDayMonth } from "./calendar-date";
import { TREND_MAX_BASE_AGE_DAYS, TREND_SPAN_UNIT, TREND_YESTERDAY_AGE_DAYS } from "./constants";
import { heightCentimeters } from "./height-centimeters";
import { formatNumberUnit } from "./number-unit";
import type { SeriesReading } from "./types";

export type TrendComparison = {
  latest: SeriesReading | null;
  trendBase: SeriesReading | null;
};

export type TrendInput = {
  latestCm: number;
  latestDate: string;
  previousCm: number;
  previousDate: string;
};

export function formatTrend(input: TrendInput): string | null {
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

export function compareWithTrendBase(readings: readonly SeriesReading[]): TrendComparison {
  const byDate = latestPerDay(readings);
  const latestDate = newestDate(byDate);
  if (latestDate === null) {
    return { latest: null, trendBase: null };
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

function comparisonOn(byDate: Map<string, SeriesReading>, latestDate: string): TrendComparison {
  return {
    latest: byDate.get(latestDate) ?? null,
    trendBase: earlierBase(byDate, latestDate),
  };
}

function earlierBase(byDate: Map<string, SeriesReading>, latestDate: string): SeriesReading | null {
  const earlier = readingAt(byDate, newestEarlierDate(byDate, latestDate));
  const latest = byDate.get(latestDate);
  if (earlier === null || latest === undefined) {
    return null;
  }
  if (formatTrend(trendInput(latest, earlier)) === null) {
    return null;
  }
  return earlier;
}

function trendInput(latest: SeriesReading, earlier: SeriesReading): TrendInput {
  return {
    latestCm: latest.centimeters,
    latestDate: latest.calendarDate,
    previousCm: earlier.centimeters,
    previousDate: earlier.calendarDate,
  };
}

function readingAt(byDate: Map<string, SeriesReading>, date: string | null): SeriesReading | null {
  if (date === null) {
    return null;
  }
  return byDate.get(date) ?? null;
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
