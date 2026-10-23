import { formatDayMonth, shiftCalendarDate } from "./calendar-date";
import { heightCentimeters } from "./height-centimeters";
import { formatNumberUnit } from "./number-unit";
import type { SeriesReading } from "./types";

export type DailyComparison = {
  latest: SeriesReading | null;
  previousDay: SeriesReading | null;
};

export function formatDailyTrend(input: {
  latestCm: number;
  previousCm: number;
  previousDate: string;
}): string {
  const deltaCm = heightCentimeters(input.latestCm) - heightCentimeters(input.previousCm);
  return trendText(deltaCm, formatDayMonth(input.previousDate));
}

export function compareWithPreviousDay(readings: readonly SeriesReading[]): DailyComparison {
  const byDate = latestPerDay(readings);
  const latestDate = newestDate(byDate);
  if (latestDate === null) {
    return { latest: null, previousDay: null };
  }
  return comparisonOn(byDate, latestDate);
}

function trendText(deltaCm: number, when: string): string {
  if (deltaCm > 0) {
    return `sube ${formatNumberUnit(deltaCm, "cm")} desde el ${when}`;
  }
  if (deltaCm < 0) {
    return `baja ${formatNumberUnit(Math.abs(deltaCm), "cm")} desde el ${when}`;
  }
  return `igual desde el ${when}`;
}

function comparisonOn(byDate: Map<string, SeriesReading>, latestDate: string): DailyComparison {
  const latest = byDate.get(latestDate) ?? null;
  const previousDay = byDate.get(shiftCalendarDate(latestDate, -1)) ?? null;
  return { latest, previousDay };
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
