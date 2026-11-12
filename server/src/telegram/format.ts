import { AlertStateError } from "./errors.js";

const CENTIMETERS_PER_METER = 100;
const MS_PER_DAY = 86_400_000;
const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function formatMeters(centimeters: number): string {
  const absolute = Math.abs(centimeters);
  const whole = Math.trunc(absolute / CENTIMETERS_PER_METER);
  const fraction = String(absolute % CENTIMETERS_PER_METER).padStart(2, "0");
  const sign = centimeters < 0 ? "-" : "";
  return `${sign}${whole},${fraction}`;
}

export function formatDayMonth(calendarDate: string): string {
  const match = CALENDAR_DATE.exec(calendarDate);
  if (match === null) {
    throw new AlertStateError(`Invalid calendar date: ${calendarDate}`);
  }
  return `${match[3]}/${match[2]}`;
}

export function calendarDaysBetween(later: string, earlier: string): number {
  const laterMs = midnightMs(later);
  const earlierMs = midnightMs(earlier);
  return Math.round((laterMs - earlierMs) / MS_PER_DAY);
}

function midnightMs(calendarDate: string): number {
  if (!CALENDAR_DATE.test(calendarDate)) {
    throw new AlertStateError(`Invalid calendar date: ${calendarDate}`);
  }
  const parsed = Date.parse(`${calendarDate}T00:00:00.000Z`);
  if (Number.isNaN(parsed)) {
    throw new AlertStateError(`Invalid calendar date: ${calendarDate}`);
  }
  return parsed;
}
