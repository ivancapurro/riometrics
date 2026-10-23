const INSTANT =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(Z|[+-]\d{2}:\d{2})$/;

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
  const year = digits(match[1]);
  const month = digits(match[2]);
  const day = digits(match[3]);
  const hour = digits(match[4]);
  const minute = digits(match[5]);
  const second = digits(match[6]);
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
  const wall = new Date(parsed.getTime() + fields.offsetMinutes * 60_000);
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
  const extra = fraction.slice(3);
  if (extra.length > 0 && /[^0]/.test(extra)) {
    return null;
  }
  return digits(`${fraction}000`.slice(0, 3));
}

function offsetOf(zone: string | undefined): number | null {
  if (zone === undefined) {
    return null;
  }
  if (zone === "Z") {
    return 0;
  }
  const sign = zone.startsWith("-") ? -1 : 1;
  const hours = digits(zone.slice(1, 3));
  const minutes = digits(zone.slice(4, 6));
  if (hours === null || minutes === null) {
    return null;
  }
  return sign * (hours * 60 + minutes);
}

function digits(value: string | undefined): number | null {
  if (value === undefined || !/^\d+$/.test(value)) {
    return null;
  }
  let parsed = 0;
  for (const char of value) {
    parsed = parsed * 10 + (char.charCodeAt(0) - 48);
  }
  return parsed;
}
