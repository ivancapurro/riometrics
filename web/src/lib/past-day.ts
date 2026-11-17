import { artCalendarDate } from "./art-time";
import {
  type CalendarDate,
  formatDayMonth,
  formatDayMonthYear,
  isCalendarDate,
  parseCalendarDate,
  shiftCalendarDate,
} from "./calendar-date";
import {
  PAST_DAY_CHIP_LEAD,
  PAST_DAY_DATE_JOIN,
  PAST_DAY_EQUAL_LEAD,
  PAST_DAY_LIVE_LEAD,
  PAST_DAY_LOOKBACK_DAYS,
  PAST_DAY_MISSING_TEXT,
  PAST_DAY_MORNING_NOTE,
  PAST_DAY_RELATIVE_LEAD,
} from "./constants";
import { latestReadingPerDay } from "./daily-readings";
import { formatHeightMeters } from "./height-centimeters";
import type { SeriesReading } from "./types";

const WEEKDAY_ES = [
  "domingo",
  "lunes",
  "martes",
  "miércoles",
  "jueves",
  "viernes",
  "sábado",
] as const;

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
  headline: string;
  dateLine: string;
  comparisonLine: string | null;
};

export type PastDayMissing = {
  kind: "missing";
};

export type PastDayReport = PastDayReading | PastDayMissing;

export type PastDayPresentation = {
  day: string;
  headline: string;
  dateLine: string;
  comparisonLine: string | null;
};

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
  if (selected === undefined) {
    return { kind: "missing" };
  }
  return {
    kind: "reading",
    headline: formatHeightMeters(selected.centimeters),
    dateLine: pastDayDateLine(day),
    comparisonLine: comparisonAgainstPrevious(selected, byDate),
  };
}

export function presentPastDay(report: PastDayReport, day: string): PastDayPresentation {
  const dateLine = pastDayDateLine(day);
  switch (report.kind) {
    case "missing":
      return { day, headline: PAST_DAY_MISSING_TEXT, dateLine, comparisonLine: null };
    case "reading":
      return {
        day,
        headline: report.headline,
        dateLine,
        comparisonLine: report.comparisonLine,
      };
    default: {
      const exhaustive: never = report;
      return exhaustive;
    }
  }
}

export function pastDayHeading(day: string): string {
  const name = WEEKDAY_ES[utcWeekday(parseCalendarDate(day))];
  if (name === undefined) {
    throw new RangeError(`Día de semana fuera de rango: ${day}`);
  }
  return `${name} ${formatDayMonthYear(day)}`;
}

export function pastDayChipText(day: string): string {
  return `${PAST_DAY_CHIP_LEAD}${PAST_DAY_DATE_JOIN}${formatDayMonthYear(day)}`;
}

export function pastDayLiveText(day: string): string {
  return `${PAST_DAY_LIVE_LEAD} ${pastDayHeading(day)}`;
}

export function pastDayDateLine(day: string): string {
  return `${pastDayHeading(day)}${PAST_DAY_DATE_JOIN}${PAST_DAY_MORNING_NOTE}`;
}

function dayInside(value: string, window: PastDayWindow): string | null {
  if (!isCalendarDate(value) || value < window.min || value > window.max) {
    return null;
  }
  return value;
}

function comparisonAgainstPrevious(
  selected: SeriesReading,
  byDate: Map<string, SeriesReading>,
): string | null {
  const previous = byDate.get(shiftCalendarDate(selected.calendarDate, -1));
  if (previous === undefined) {
    return null;
  }
  return formatComparison(selected, previous);
}

function utcWeekday(date: CalendarDate): number {
  return new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay();
}

function formatComparison(selected: SeriesReading, previous: SeriesReading): string {
  const day = formatDayMonth(previous.calendarDate);
  const deltaCm = selected.centimeters - previous.centimeters;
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
