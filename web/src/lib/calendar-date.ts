import { InvalidCalendarDateError } from "./errors";
import { parseDigits } from "./parse-digits";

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

export function formatDayMonth(value: string): string {
  const date = parseCalendarDate(value);
  return `${pad2(date.day)}/${pad2(date.month)}`;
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
