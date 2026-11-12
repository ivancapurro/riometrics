import { MS_PER_MINUTE } from "./constants.js";
import { parseDigits } from "./parse-digits.js";

const INSTANT =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(Z|[+-]\d{2}:\d{2})$/;
const MILLIS_DIGITS = 3;
const MINUTES_PER_HOUR = 60;

type InstantFields = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  millis: number;
  offsetMinutes: number;
};

/** Accept an instant with a zone and return UTC `toISOString` form. */
export function toUtcIso(value: string): string | null {
  const fields = readFields(INSTANT.exec(value));
  if (fields === null) {
    return null;
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime()) || !sameWallFields(fields, parsed)) {
    return null;
  }
  return parsed.toISOString();
}

function readFields(match: RegExpExecArray | null): InstantFields | null {
  if (match === null) {
    return null;
  }
  const millis = millisOf(match[7]);
  const offsetMinutes = offsetOf(match[8]);
  const fields = calendarFields(match);
  if (millis === null || offsetMinutes === null || fields === null) {
    return null;
  }
  return { ...fields, millis, offsetMinutes };
}

function calendarFields(
  match: RegExpExecArray,
): Omit<InstantFields, "millis" | "offsetMinutes"> | null {
  const year = parseDigits(match[1]);
  const month = parseDigits(match[2]);
  const day = parseDigits(match[3]);
  const hour = parseDigits(match[4]);
  const minute = parseDigits(match[5]);
  const second = parseDigits(match[6]);
  if (
    year === null ||
    month === null ||
    day === null ||
    hour === null ||
    minute === null ||
    second === null
  ) {
    return null;
  }
  return { year, month, day, hour, minute, second };
}

function sameWallFields(fields: InstantFields, parsed: Date): boolean {
  const wall = new Date(parsed.getTime() + fields.offsetMinutes * MS_PER_MINUTE);
  return (
    wall.getUTCFullYear() === fields.year &&
    wall.getUTCMonth() === fields.month - 1 &&
    wall.getUTCDate() === fields.day &&
    wall.getUTCHours() === fields.hour &&
    wall.getUTCMinutes() === fields.minute &&
    wall.getUTCSeconds() === fields.second &&
    wall.getUTCMilliseconds() === fields.millis
  );
}

function millisOf(fraction: string | undefined): number | null {
  if (fraction === undefined) {
    return 0;
  }
  const extra = fraction.slice(MILLIS_DIGITS);
  if (extra.length > 0 && /[^0]/.test(extra)) {
    return null;
  }
  return parseDigits(`${fraction}000`.slice(0, MILLIS_DIGITS));
}

function offsetOf(zone: string | undefined): number | null {
  if (zone === undefined) {
    return null;
  }
  if (zone === "Z") {
    return 0;
  }
  const sign = zone.startsWith("-") ? -1 : 1;
  const hours = parseDigits(zone.slice(1, 3));
  const minutes = parseDigits(zone.slice(4, 6));
  if (hours === null || minutes === null) {
    return null;
  }
  return sign * (hours * MINUTES_PER_HOUR + minutes);
}
