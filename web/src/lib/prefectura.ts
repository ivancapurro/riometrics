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
  PREFECTURA_PERIOD_MAX_HOURS,
  PREFECTURA_PERIOD_MIN_HOURS,
  PREFECTURA_PRIMARY_SOURCE_LABEL,
  PREFECTURA_SOURCE,
  PREFECTURA_STALE_AFTER_HOURS,
  PREFECTURA_STALE_LEAD,
  PREFECTURA_STATION_IDS,
  PREFECTURA_TREND_FALL_TEXT,
  PREFECTURA_TREND_HOUR_UNIT,
  PREFECTURA_TREND_LEVEL_TEXT,
  PREFECTURA_TREND_RISE_TEXT,
  PREFECTURA_TREND_SPAN_LEAD,
  PREFECTURA_VARIATION_MAX_ABS_METERS,
  SOURCE_LINE_ART_MARKER,
  SOURCE_LINE_SEPARATOR,
} from "./constants";
import { PrefecturaError } from "./errors";
import { formatHeightMeters } from "./height-centimeters";
import { formatNumberUnit } from "./number-unit";
import { toUtcIso } from "./utc-instant";

const ART_OFFSET_SUFFIX = "-03:00";
const FLOAT_EPSILON = 1e-9;

export type PrefecturaTrend = {
  variationCm: number;
  periodHours: number;
};

export type PrefecturaReading = {
  centimeters: number;
  observedAt: Date;
  source: string;
  trend: PrefecturaTrend | null;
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
  const trend = parseOptionalTrend(entry);
  return { centimeters, observedAt, source: PREFECTURA_SOURCE, trend };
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

export function formatPrefecturaSourceLine(reading: PrefecturaReading): string {
  const stamp = formatArtStamp(reading.observedAt);
  return `${PREFECTURA_PRIMARY_SOURCE_LABEL}${SOURCE_LINE_SEPARATOR}${stamp} ${SOURCE_LINE_ART_MARKER}`;
}

export function formatPrefecturaTrend(trend: PrefecturaTrend | null): string | null {
  if (trend === null) {
    return null;
  }
  const span = `${PREFECTURA_TREND_SPAN_LEAD} ${formatNumberUnit(trend.periodHours, PREFECTURA_TREND_HOUR_UNIT)}`;
  if (trend.variationCm === 0) {
    return `${PREFECTURA_TREND_LEVEL_TEXT} ${span}`;
  }
  const direction = trend.variationCm > 0 ? PREFECTURA_TREND_RISE_TEXT : PREFECTURA_TREND_FALL_TEXT;
  const amount = formatHeightMeters(Math.abs(trend.variationCm));
  return `${direction} ${amount} ${span}`;
}

function parseOptionalTrend(entry: Record<string, unknown>): PrefecturaTrend | null {
  const variationCm = parseVariationCm(entry.variation_m);
  const periodHours = parsePeriodHours(entry.period_h);
  if (variationCm === null || periodHours === null) {
    return null;
  }
  return { variationCm, periodHours };
}

function parseVariationCm(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return null;
  }
  if (Math.abs(value) > PREFECTURA_VARIATION_MAX_ABS_METERS || !hasMaxTwoDecimals(value)) {
    return null;
  }
  const cm = Math.round(value * CENTIMETERS_PER_METER);
  return Object.is(cm, -0) ? 0 : cm;
}

function parsePeriodHours(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isSafeInteger(value)) {
    return null;
  }
  if (value < PREFECTURA_PERIOD_MIN_HOURS || value > PREFECTURA_PERIOD_MAX_HOURS) {
    return null;
  }
  return value;
}

export function parseHeightMeters(value: unknown): number {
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

export function parseObservedAtArt(value: unknown): Date {
  if (typeof value !== "string" || !value.endsWith(ART_OFFSET_SUFFIX)) {
    throw new PrefecturaError("Prefectura observed_at_art must end with -03:00");
  }
  const utcIso = toUtcIso(value);
  if (utcIso === null) {
    throw new PrefecturaError("Prefectura observed_at_art is not a valid date-time");
  }
  return new Date(utcIso);
}

export function parseSource(value: unknown): string {
  if (value !== PREFECTURA_SOURCE) {
    throw new PrefecturaError(`Prefectura source must be "${PREFECTURA_SOURCE}"`);
  }
  return value;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
