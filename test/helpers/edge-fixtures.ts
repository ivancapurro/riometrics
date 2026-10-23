import type { Clock, FetchedReading, InaClient } from "../../src/ingest/ports.ts";
import { fetchedReading } from "./readings.ts";

export const EDGE_NOW_ISO = "2026-10-22T18:00:00.000Z";
export const EDGE_NOW = new Date(EDGE_NOW_ISO);
export const ONE_MILLISECOND_BEFORE_NOW = "2026-10-22T17:59:59.999Z";
export const SAME_INSTANT_IN_OFFSET = "2026-10-22T15:00:00-03:00";
export const HOUR_BEFORE_EDGE_NOW = "2026-10-22T17:00:00.000Z";
export const RANGE_START = "2026-10-01";

export const SERIES_18 = 18;
export const DEFAULT_LEVEL = "1.50";
export const LEVEL_AT_MINIMUM = "-2";
export const LEVEL_AT_MAXIMUM = "15";
export const NEGATIVE_ZERO_LEVEL = "-0";
export const LEVEL_OUTSIDE_RIVER_RANGE = "999.99";
export const LEVEL_WITH_TOO_MANY_DIGITS = "1000";
export const UNICODE_MINUS_LEVEL = "−2.00";
export const FULLWIDTH_LEVEL = "１.５０";
export const COMMA_DECIMAL_LEVEL = "1,50";

export const RAW_CHAR_LIMIT = 4000;
export const ERROR_CHAR_LIMIT = 2000;
export const REDACTION_MARKER = "[redacted]";
export const STATION_NOTE = "station=18";
export const LEVEL_NOTE = "level=1.50";

export const LONG_PASSWORD = "pw-edge-should-not-leak";
export const PASSWORD_AT_MIN_LENGTH = "eightchr";
export const PASSWORD_BELOW_MIN_LENGTH = "sevench";
export const UNICODE_PASSWORD = "秘密秘密秘密秘密";

export const DATABASE_USER = "rio_ingest_gh";
export const DATABASE_HOST = "db.example";
export const DATABASE_NAME = "riometrics";
export const USER_AGENT = "riometrics (github.com/ivancapurro/riometrics)";

export const LEAP_DAY = "2024-02-29";
export const NON_LEAP_FEB_29 = "2026-02-29";
export const OCTOBER_LAST_DAY = "2026-10-31";
export const NOVEMBER_FIRST = "2026-11-01";
export const DAY_32 = "2026-10-32";
export const MONTH_ZERO = "2026-00-10";
export const RANGE_DAY = "2026-10-22";
export const NOT_A_DATE = "2026-10-22T00:00:00Z";

const WHITESPACE_LEVELS = ["", " ", `\t${DEFAULT_LEVEL}`, `${DEFAULT_LEVEL}\n`] as const;
const BAD_LEVEL_TEXT = [UNICODE_MINUS_LEVEL, FULLWIDTH_LEVEL, COMMA_DECIMAL_LEVEL] as const;

export function seriesReading(overrides: Partial<FetchedReading> = {}): FetchedReading {
  return fetchedReading({ observedAt: EDGE_NOW_ISO, level: DEFAULT_LEVEL, ...overrides });
}

export function whitespaceLevels(): readonly string[] {
  return WHITESPACE_LEVELS;
}

export function malformedLevelText(): readonly string[] {
  return BAD_LEVEL_TEXT;
}

export function readingsClient(readings: readonly FetchedReading[]): InaClient {
  return {
    async fetchReadings(signal: AbortSignal): Promise<readonly FetchedReading[]> {
      signal.throwIfAborted();
      return readings;
    },
  };
}

export function throwingClient(error: unknown): InaClient {
  return {
    async fetchReadings(signal: AbortSignal): Promise<readonly FetchedReading[]> {
      signal.throwIfAborted();
      throw error;
    },
  };
}

export function sequenceClock(isos: readonly string[]): Clock {
  let index = 0;
  return {
    now(): Date {
      const iso = isos[index] ?? isos[isos.length - 1] ?? EDGE_NOW_ISO;
      index += 1;
      return new Date(iso);
    },
  };
}

type DatabaseUrlParts = {
  scheme?: string;
  user?: string;
  password?: string;
  host?: string;
  database?: string;
  sslmode?: string;
  extraQuery?: string;
};

export function databaseUrl(parts: DatabaseUrlParts = {}): string {
  const scheme = parts.scheme ?? "postgresql";
  const user = parts.user ?? DATABASE_USER;
  const password = parts.password ?? LONG_PASSWORD;
  const host = parts.host ?? DATABASE_HOST;
  const path = databasePath(parts.database ?? DATABASE_NAME);
  const query = queryString(parts.sslmode, parts.extraQuery);
  return `${scheme}://${user}:${password}@${host}${path}${query}`;
}

export function dateEnv(
  timestart: string | undefined,
  timeend: string | undefined,
): Record<string, string | undefined> {
  return { INGEST_TIMESTART: timestart, INGEST_TIMEEND: timeend };
}

export function observationJson(input: {
  seriesId: string;
  timestart: string;
  valor: string;
}): string {
  const stamp = JSON.stringify(input.timestart);
  return `{"series_id":${input.seriesId},"timestart":${stamp},"valor":${input.valor}}`;
}

function databasePath(database: string): string {
  if (database === "") {
    return "";
  }
  return `/${database}`;
}

function queryString(sslmode: string | undefined, extraQuery: string | undefined): string {
  const parts: string[] = [];
  if (sslmode !== undefined) {
    parts.push(`sslmode=${sslmode}`);
  }
  if (extraQuery !== undefined && extraQuery !== "") {
    parts.push(extraQuery);
  }
  if (parts.length === 0) {
    return "";
  }
  return `?${parts.join("&")}`;
}
