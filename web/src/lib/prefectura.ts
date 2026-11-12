import { artCalendarDate, formatArtStamp } from "./art-time";
import { formatDayMonth } from "./calendar-date";
import {
  CENTIMETERS_PER_METER,
  LEVEL_MAX_METERS,
  LEVEL_MIN_METERS,
  MS_PER_HOUR,
  PREFECTURA_API_ORIGIN,
  PREFECTURA_API_PATH,
  PREFECTURA_LEAD,
  PREFECTURA_SOURCE,
  PREFECTURA_STALE_AFTER_HOURS,
  PREFECTURA_STALE_LEAD,
  PREFECTURA_STATION_IDS,
} from "./constants";
import { PrefecturaError } from "./errors";
import { formatHeightMeters } from "./height-centimeters";
import { toUtcIso } from "./utc-instant";

const ART_OFFSET_SUFFIX = "-03:00";
const FLOAT_EPSILON = 1e-9;

export type PrefecturaReading = {
  centimeters: number;
  observedAt: Date;
  source: string;
};

export function prefecturaApiUrl(origin: string = PREFECTURA_API_ORIGIN): string {
  return `${origin}${PREFECTURA_API_PATH}`;
}

export function isPrefecturaAllowlistedCity(citySlug: string): boolean {
  return Object.hasOwn(PREFECTURA_STATION_IDS, citySlug);
}

export function parsePrefecturaStationsPayload(
  payload: unknown,
  citySlug: string,
): PrefecturaReading | null {
  if (!isRecord(payload)) {
    throw new PrefecturaError("Prefectura payload must be an object");
  }
  parseSource(payload.source);
  if (!isRecord(payload.stations)) {
    throw new PrefecturaError("Prefectura payload stations must be an object");
  }
  if (!Object.hasOwn(payload.stations, citySlug) || payload.stations[citySlug] === undefined) {
    return null;
  }
  const expectedStationId = PREFECTURA_STATION_IDS[citySlug];
  if (!expectedStationId) {
    return null;
  }
  return parsePrefecturaStationEntry(payload.stations[citySlug], expectedStationId);
}

function parsePrefecturaStationEntry(entry: unknown, expectedStationId: string): PrefecturaReading {
  if (!isRecord(entry)) {
    throw new PrefecturaError("Prefectura station entry must be an object");
  }
  if (entry.prefectura_id !== expectedStationId) {
    throw new PrefecturaError(
      `Prefectura station id mismatch: expected "${expectedStationId}", got "${String(entry.prefectura_id)}"`,
    );
  }
  const centimeters = parseHeightMeters(entry.height_m);
  const observedAt = parseObservedAtArt(entry.observed_at_art);
  return { centimeters, observedAt, source: PREFECTURA_SOURCE };
}

export function parsePrefecturaReading(payload: unknown): PrefecturaReading {
  if (!isRecord(payload)) {
    throw new PrefecturaError("Prefectura payload must be an object");
  }
  const centimeters = parseHeightMeters(payload.height_m);
  const observedAt = parseObservedAtArt(payload.observed_at_art);
  const source = parseSource(payload.source);
  return { centimeters, observedAt, source };
}

export function isPrefecturaStale(observedAt: Date, now: Date): boolean {
  return now.getTime() - observedAt.getTime() > PREFECTURA_STALE_AFTER_HOURS * MS_PER_HOUR;
}

export function formatPrefecturaLine(reading: PrefecturaReading, now: Date): string {
  if (isPrefecturaStale(reading.observedAt, now)) {
    const dayMonth = formatDayMonth(artCalendarDate(reading.observedAt));
    return `${PREFECTURA_STALE_LEAD} (${dayMonth})`;
  }
  const height = formatHeightMeters(reading.centimeters);
  const stamp = formatArtStamp(reading.observedAt);
  return `${PREFECTURA_LEAD} ${height} · ${stamp} (ART) · Fuente: ${reading.source}`;
}

function parseHeightMeters(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new PrefecturaError("Prefectura height_m must be a finite number");
  }
  if (value < LEVEL_MIN_METERS || value > LEVEL_MAX_METERS) {
    throw new PrefecturaError(
      `Prefectura height_m out of range [${LEVEL_MIN_METERS}, ${LEVEL_MAX_METERS}]`,
    );
  }
  if (!hasMaxTwoDecimals(value)) {
    throw new PrefecturaError("Prefectura height_m has more than 2 decimal places");
  }
  return Math.round(value * CENTIMETERS_PER_METER);
}

function hasMaxTwoDecimals(value: number): boolean {
  const rounded = Math.round(value * CENTIMETERS_PER_METER) / CENTIMETERS_PER_METER;
  return Math.abs(value - rounded) < FLOAT_EPSILON;
}

function parseObservedAtArt(value: unknown): Date {
  if (typeof value !== "string" || !value.endsWith(ART_OFFSET_SUFFIX)) {
    throw new PrefecturaError("Prefectura observed_at_art must end with -03:00");
  }
  const utcIso = toUtcIso(value);
  if (utcIso === null) {
    throw new PrefecturaError("Prefectura observed_at_art is not a valid date-time");
  }
  return new Date(utcIso);
}

function parseSource(value: unknown): string {
  if (value !== PREFECTURA_SOURCE) {
    throw new PrefecturaError(`Prefectura source must be "${PREFECTURA_SOURCE}"`);
  }
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
