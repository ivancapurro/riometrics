import { MS_PER_DAY } from "./constants.js";
import { InvalidCalendarDateError } from "./errors.js";
import { parseDigits } from "./parse-digits.js";

const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export type CalendarDate = {
  year: number;
  month: number;
  day: number;
};

export function parseCalendarDate(value: string): CalendarDate {
  const match = CALENDAR_DATE.exec(value);
  const year = parseDigits(match?.[1]);
  const month = parseDigits(match?.[2]);
  const day = parseDigits(match?.[3]);
  if (year === null || month === null || day === null || !isRealDate(year, month, day)) {
    throw new InvalidCalendarDateError(value);
  }
  return { year, month, day };
}

export function isCalendarDate(value: string): boolean {
  try {
    parseCalendarDate(value);
    return true;
  } catch (error) {
    if (error instanceof InvalidCalendarDateError) {
      return false;
    }
    throw error;
  }
}

export function formatDayMonth(value: string): string {
  const date = parseCalendarDate(value);
  return `${pad2(date.day)}/${pad2(date.month)}`;
}

export function formatDayMonthYear(value: string): string {
  const date = parseCalendarDate(value);
  return `${pad2(date.day)}/${pad2(date.month)}/${pad4(date.year)}`;
}

const MONTH_ABBREVIATIONS_ES = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
] as const;

export function formatMonthAbbreviation(value: string): string {
  const date = parseCalendarDate(value);
  return MONTH_ABBREVIATIONS_ES[date.month - 1] ?? "";
}

export function shiftCalendarDate(value: string, deltaDays: number): string {
  const date = parseCalendarDate(value);
  const shifted = new Date(Date.UTC(date.year, date.month - 1, date.day + deltaDays));
  return formatUtcDate(shifted);
}

export function calendarDaysBetween(later: string, earlier: string): number {
  return Math.round(elapsedMs(later, earlier) / MS_PER_DAY);
}

const NEXT_CALENDAR_DAY = 1;

export function isMissingDayBetween(previous: string, current: string): boolean {
  return calendarDaysBetween(current, previous) > NEXT_CALENDAR_DAY;
}

export function formatUtcDate(instant: Date): string {
  const year = pad4(instant.getUTCFullYear());
  const month = pad2(instant.getUTCMonth() + 1);
  const day = pad2(instant.getUTCDate());
  return `${year}-${month}-${day}`;
}

function elapsedMs(later: string, earlier: string): number {
  return utcMidnightMs(later) - utcMidnightMs(earlier);
}

function utcMidnightMs(value: string): number {
  const date = parseCalendarDate(value);
  return Date.UTC(date.year, date.month - 1, date.day);
}

function isRealDate(year: number, month: number, day: number): boolean {
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day
  );
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function pad4(value: number): string {
  return String(value).padStart(4, "0");
}
