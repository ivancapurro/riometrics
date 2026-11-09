import { formatUtcDate, parseCalendarDate, shiftCalendarDate } from "./calendar-date";
import { spanishMonthName } from "./months";
import type { PastDayWindow } from "./past-day";

const SUNDAY = 0;
const MONDAY = 1;
const SUNDAY_MONDAY_INDEX = 6;
const CELLS_PER_WEEK = 7;
const WEEKS_IN_GRID = 6;
const CELLS_IN_GRID = CELLS_PER_WEEK * WEEKS_IN_GRID;

export const PAST_DAY_WEEKDAYS_ES = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"] as const;

export type PastDayCalendarCell = {
  date: string;
  inMonth: boolean;
};

export function pastDayMonthCaption(value: string): string {
  const date = parseCalendarDate(value);
  return `${spanishMonthName(date.month)} ${date.year}`;
}

export function shiftPastDayMonth(value: string, deltaMonths: number): string {
  const date = parseCalendarDate(value);
  return formatUtcDate(new Date(Date.UTC(date.year, date.month - 1 + deltaMonths, 1)));
}

export function pastDayMonthGrid(monthDate: string): PastDayCalendarCell[] {
  const month = parseCalendarDate(monthDate).month;
  const origin = firstOfMonth(monthDate);
  const start = shiftCalendarDate(origin, -mondayIndex(origin));
  return Array.from({ length: CELLS_IN_GRID }, (_, index) => {
    const date = shiftCalendarDate(start, index);
    return { date, inMonth: parseCalendarDate(date).month === month };
  });
}

export function monthIntersectsWindow(monthDate: string, window: PastDayWindow): boolean {
  return pastDayMonthGrid(monthDate).some(
    (cell) => cell.inMonth && isDayInWindow(cell.date, window),
  );
}

export function isDayInWindow(day: string, window: PastDayWindow): boolean {
  return day >= window.min && day <= window.max;
}

function firstOfMonth(value: string): string {
  const date = parseCalendarDate(value);
  return formatUtcDate(new Date(Date.UTC(date.year, date.month - 1, 1)));
}

function mondayIndex(value: string): number {
  const date = parseCalendarDate(value);
  const weekday = new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay();
  if (weekday === SUNDAY) {
    return SUNDAY_MONDAY_INDEX;
  }
  return weekday - MONDAY;
}
