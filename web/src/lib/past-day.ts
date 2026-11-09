import { artCalendarDate } from "./art-time";
import { formatDayMonth, isCalendarDate, shiftCalendarDate } from "./calendar-date";
import {
  PAST_DAY_EQUAL_LEAD,
  PAST_DAY_HEIGHT_LEAD,
  PAST_DAY_LOOKBACK_DAYS,
  PAST_DAY_MORNING_NOTE,
  PAST_DAY_RELATIVE_LEAD,
} from "./constants";
import { latestReadingPerDay } from "./daily-readings";
import { formatHeightMeters } from "./height-centimeters";
import type { SeriesReading } from "./types";

const COMPARISON_PLUS = "+";
const COMPARISON_MINUS = "\u2212";
const STEP_DAYS = { previous: -1, next: 1 } as const;

export type PastDayStep = keyof typeof STEP_DAYS;

export type PastDayWindow = {
  min: string;
  max: string;
};

export type PastDayReading = {
  kind: "reading";
  heightLine: string;
  comparisonLine: string | null;
};

export type PastDayMissing = {
  kind: "missing";
};

export type PastDayReport = PastDayReading | PastDayMissing;

export function pastDayWindow(now: Date): PastDayWindow {
  const max = artCalendarDate(now);
  return { min: shiftCalendarDate(max, -PAST_DAY_LOOKBACK_DAYS), max };
}

export function adjacentPastDay(
  day: string,
  step: PastDayStep,
  window: PastDayWindow,
): string | null {
  const next = shiftCalendarDate(day, STEP_DAYS[step]);
  if (next < window.min || next > window.max) {
    return null;
  }
  return next;
}

export function choosePastDay(
  value: string,
  current: string | null,
  window: PastDayWindow,
): string | null {
  if (value === "") {
    return null;
  }
  return dayInside(value, window) ?? current;
}

export function reportPastDay(readings: readonly SeriesReading[], day: string): PastDayReport {
  const byDate = latestReadingPerDay(readings);
  const selected = byDate.get(day);
  const latest = newestReading(byDate);
  if (selected === undefined || latest === null) {
    return { kind: "missing" };
  }
  return readingReport(selected, latest);
}

function dayInside(value: string, window: PastDayWindow): string | null {
  if (!isCalendarDate(value) || value < window.min || value > window.max) {
    return null;
  }
  return value;
}

function readingReport(selected: SeriesReading, latest: SeriesReading): PastDayReading {
  return {
    kind: "reading",
    heightLine: formatPastHeight(selected),
    comparisonLine: comparisonAgainstLatest(selected, latest),
  };
}

function comparisonAgainstLatest(selected: SeriesReading, latest: SeriesReading): string | null {
  if (selected.calendarDate === latest.calendarDate) {
    return null;
  }
  return formatComparison(selected, latest);
}

function formatPastHeight(reading: SeriesReading): string {
  const day = formatDayMonth(reading.calendarDate);
  const height = formatHeightMeters(reading.centimeters);
  return `${PAST_DAY_HEIGHT_LEAD} ${day} (${PAST_DAY_MORNING_NOTE}): ${height}`;
}

function formatComparison(selected: SeriesReading, latest: SeriesReading): string {
  const day = formatDayMonth(latest.calendarDate);
  const deltaCm = selected.centimeters - latest.centimeters;
  if (deltaCm === 0) {
    return `${PAST_DAY_EQUAL_LEAD} ${day}`;
  }
  return `${formatSignedMeters(deltaCm)} ${PAST_DAY_RELATIVE_LEAD} ${day}`;
}

function formatSignedMeters(deltaCm: number): string {
  const meters = formatHeightMeters(Math.abs(deltaCm));
  const sign = deltaCm > 0 ? COMPARISON_PLUS : COMPARISON_MINUS;
  return `${sign}${meters}`;
}

function newestReading(byDate: Map<string, SeriesReading>): SeriesReading | null {
  let newest: SeriesReading | null = null;
  for (const reading of byDate.values()) {
    if (newest === null || reading.calendarDate > newest.calendarDate) {
      newest = reading;
    }
  }
  return newest;
}
