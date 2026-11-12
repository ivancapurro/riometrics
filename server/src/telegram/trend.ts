import { calendarDaysBetween, formatDayMonth } from "../ina/calendar-date.js";
import {
  TREND_MAX_BASE_AGE_DAYS,
  TREND_MIN_BASE_AGE_DAYS,
  TREND_SUSTAINED_READINGS,
} from "./constants.js";
import type { DailyReading, TrendDirection, TrendStreak } from "./types.js";

export type TrendObservation = {
  direction: TrendDirection;
  deltaCm: number;
  baseDate: string;
};

export type TrendDecision = {
  established: TrendDirection | null;
  pending: TrendStreak | null;
  notify: TrendObservation | null;
};

type TrendInput = {
  established: TrendDirection | null;
  pending: TrendStreak | null;
  observed: TrendObservation | null;
  mode: "first-run" | "later";
};

export function observeTrend(
  readings: readonly DailyReading[],
  latest: DailyReading,
): TrendObservation | null {
  const base = trendBase(readings, latest.calendarDate);
  if (base === null) {
    return null;
  }
  const deltaCm = latest.centimeters - base.centimeters;
  return { direction: directionOf(deltaCm), deltaCm, baseDate: base.calendarDate };
}

export function decideTrend(input: TrendInput): TrendDecision {
  if (input.mode === "first-run") {
    return { established: input.observed?.direction ?? null, pending: null, notify: null };
  }
  if (input.observed === null || input.observed.direction === input.established) {
    return { established: input.established, pending: null, notify: null };
  }
  return sustainNewDirection(input.established, input.pending, input.observed);
}

export function trendClause(observation: TrendObservation): string {
  const when = formatDayMonth(observation.baseDate);
  if (observation.deltaCm > 0) {
    return `sube ${observation.deltaCm} cm desde el ${when}`;
  }
  if (observation.deltaCm < 0) {
    return `baja ${Math.abs(observation.deltaCm)} cm desde el ${when}`;
  }
  return `igual desde el ${when}`;
}

export function trendWord(direction: TrendDirection): string {
  switch (direction) {
    case "rise":
      return "sube";
    case "fall":
      return "baja";
    case "level":
      return "igual";
    default: {
      const unexpected: never = direction;
      throw new Error(`Unexpected trend direction: ${String(unexpected)}`);
    }
  }
}

function sustainNewDirection(
  established: TrendDirection | null,
  pending: TrendStreak | null,
  observed: TrendObservation,
): TrendDecision {
  const count = pending?.direction === observed.direction ? pending.count + 1 : 1;
  if (count < TREND_SUSTAINED_READINGS) {
    return { established, pending: { direction: observed.direction, count }, notify: null };
  }
  return { established: observed.direction, pending: null, notify: observed };
}

function trendBase(readings: readonly DailyReading[], latestDate: string): DailyReading | null {
  let base: DailyReading | null = null;
  for (const reading of readings) {
    base = newerBase(base, reading, latestDate);
  }
  return base;
}

function newerBase(
  current: DailyReading | null,
  reading: DailyReading,
  latestDate: string,
): DailyReading | null {
  if (!isBaseAge(latestDate, reading.calendarDate)) {
    return current;
  }
  if (current === null || reading.calendarDate > current.calendarDate) {
    return reading;
  }
  return current;
}

function isBaseAge(latestDate: string, earlierDate: string): boolean {
  if (earlierDate >= latestDate) {
    return false;
  }
  const age = calendarDaysBetween(latestDate, earlierDate);
  return age >= TREND_MIN_BASE_AGE_DAYS && age <= TREND_MAX_BASE_AGE_DAYS;
}

function directionOf(deltaCm: number): TrendDirection {
  if (deltaCm > 0) {
    return "rise";
  }
  if (deltaCm < 0) {
    return "fall";
  }
  return "level";
}
