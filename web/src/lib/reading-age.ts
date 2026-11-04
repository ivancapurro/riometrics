import { morningAnchor } from "./art-time";
import {
  DAY_AGE_FROM_HOURS,
  MS_PER_DAY,
  MS_PER_HOUR,
  RECENT_AGE_LABEL,
  STALE_READING_AFTER_HOURS,
} from "./constants";
import { InvalidClockError } from "./errors";
import { formatNumberUnit } from "./number-unit";
import { readingAnchor } from "./reading-time";
import type { MorningReading } from "./types";

export function readingAgeMs(calendarDate: string, now: Date): number {
  return clockMs(now) - morningAnchor(calendarDate).getTime();
}

export function morningReadingAgeMs(reading: MorningReading, now: Date): number {
  return clockMs(now) - readingAnchor(reading).getTime();
}

export function formatReadingAge(ageMs: number): string {
  assertAgeMs(ageMs);
  if (ageMs < 0) {
    return RECENT_AGE_LABEL;
  }
  if (ageMs < DAY_AGE_FROM_HOURS * MS_PER_HOUR) {
    return `hace ~${formatNumberUnit(roundedHourCount(ageMs), "h")}`;
  }
  return `hace ${formatNumberUnit(wholeDayCount(ageMs), "días")}`;
}

export function isStaleReading(ageMs: number): boolean {
  return ageMs > STALE_READING_AFTER_HOURS * MS_PER_HOUR;
}

function assertAgeMs(ageMs: number): void {
  if (!Number.isInteger(ageMs)) {
    throw new InvalidClockError("Reading age must be a whole number of milliseconds");
  }
}

function roundedHourCount(ageMs: number): number {
  const halfHourMs = MS_PER_HOUR / 2;
  return Math.floor((ageMs + halfHourMs) / MS_PER_HOUR);
}

function wholeDayCount(ageMs: number): number {
  return Math.floor(ageMs / MS_PER_DAY);
}

function clockMs(now: Date): number {
  const ms = now.getTime();
  if (Number.isNaN(ms)) {
    throw new InvalidClockError("now must be a valid instant");
  }
  return ms;
}
