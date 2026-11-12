import { formatUtcDate, parseCalendarDate } from "./calendar-date.js";
import {
  ART_MIDNIGHT_CLOCK,
  ART_OFFSET_MINUTES,
  ART_TIME_ZONE,
  MORNING_READING_HOUR_ART,
  MORNING_READING_MINUTE_ART,
  MS_PER_MINUTE,
} from "./constants.js";
import { InvalidArtClockError, InvalidClockError } from "./errors.js";

const artStamp = new Intl.DateTimeFormat("en-GB", {
  timeZone: ART_TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const artClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: ART_TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function morningAnchor(calendarDate: string): Date {
  return instantAtArt(calendarDate, MORNING_READING_HOUR_ART, MORNING_READING_MINUTE_ART);
}

export function formatArtClock(instant: Date): string {
  assertInstant(instant);
  const parts = artClock.formatToParts(instant);
  return `${part(parts, "hour")}:${part(parts, "minute")}`;
}

export function isArtMidnight(instant: Date): boolean {
  return formatArtClock(instant) === ART_MIDNIGHT_CLOCK;
}

export function artCalendarDate(instant: Date): string {
  assertInstant(instant);
  const shifted = new Date(instant.getTime() - ART_OFFSET_MINUTES * MS_PER_MINUTE);
  return formatUtcDate(shifted);
}

export function instantAtArt(calendarDate: string, hour: number, minute: number): Date {
  assertArtClock(hour, minute);
  const date = parseCalendarDate(calendarDate);
  const wallAsUtc = Date.UTC(date.year, date.month - 1, date.day, hour, minute);
  return new Date(wallAsUtc + ART_OFFSET_MINUTES * MS_PER_MINUTE);
}

export function formatArtStamp(instant: Date): string {
  assertInstant(instant);
  const parts = artStamp.formatToParts(instant);
  const day = part(parts, "day");
  const month = part(parts, "month");
  const hour = part(parts, "hour");
  const minute = part(parts, "minute");
  return `${day}/${month} ${hour}:${minute}`;
}

function assertArtClock(hour: number, minute: number): void {
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
    throw new InvalidArtClockError(`Invalid ART hour: ${hour}`);
  }
  if (!Number.isInteger(minute) || minute < 0 || minute > 59) {
    throw new InvalidArtClockError(`Invalid ART minute: ${minute}`);
  }
}

function assertInstant(instant: Date): void {
  if (Number.isNaN(instant.getTime())) {
    throw new InvalidClockError("Cannot format an invalid instant");
  }
}

function part(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): string {
  const found = parts.find((item) => item.type === type);
  if (found === undefined) {
    throw new InvalidClockError(`Missing ${type} in ART stamp`);
  }
  return found.value;
}
