import { isRealCalendarDate } from "../ina/calendar-date.ts";
import { ART_OFFSET_MINUTES, LOOKBACK_DAYS } from "./constants.ts";
import { IngestError } from "./errors.ts";

export type DateRange = {
  timestart: string;
  timeend: string;
};

export function readDateRange(env: Record<string, string | undefined>): DateRange {
  const timestart = requiredDate(env.INGEST_TIMESTART, "INGEST_TIMESTART");
  const timeend = requiredDate(env.INGEST_TIMEEND, "INGEST_TIMEEND");
  if (timestart > timeend) {
    throw new IngestError("INGEST_TIMESTART must be on or before INGEST_TIMEEND");
  }
  return { timestart, timeend };
}

export function rangeFromEnv(env: Record<string, string | undefined>, now: Date): DateRange {
  if (env.INGEST_TIMESTART === undefined && env.INGEST_TIMEEND === undefined) {
    return lookbackRange(now);
  }
  return readDateRange(env);
}

/** `timeend` is the ART calendar date. `timestart` is that date minus `days`. */
export function lookbackRange(now: Date, days = LOOKBACK_DAYS): DateRange {
  const timeend = artDate(now);
  return { timestart: shiftDate(timeend, -days), timeend };
}

function requiredDate(value: string | undefined, name: string): string {
  if (value === undefined || !isRealCalendarDate(value)) {
    throw new IngestError(`${name} must be a real YYYY-MM-DD date`);
  }
  return value;
}

function artDate(now: Date): string {
  const shifted = new Date(now.getTime() - ART_OFFSET_MINUTES * 60_000);
  return shifted.toISOString().slice(0, 10);
}

function shiftDate(isoDate: string, deltaDays: number): string {
  const year = digits(isoDate.slice(0, 4));
  const month = digits(isoDate.slice(5, 7));
  const day = digits(isoDate.slice(8, 10));
  const utc = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return utc.toISOString().slice(0, 10);
}

function digits(value: string): number {
  let parsed = 0;
  for (const char of value) {
    parsed = parsed * 10 + (char.charCodeAt(0) - 48);
  }
  return parsed;
}
