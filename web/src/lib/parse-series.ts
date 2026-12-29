import { artCalendarDate } from "./art-time";
import { LEVEL_MAX_CM, LEVEL_MIN_CM, PAST_LEVEL_MAX_CM } from "./constants";
import { InaPayloadError, InvalidClockError, InvalidHeightError } from "./errors";
import { parseHeightCentimeters } from "./height-centimeters";
import { quoteValorNumbers } from "./quote-valor";
import type { SeriesReading } from "./types";
import { toUtcIso } from "./utc-instant";

export function parseSeriesText(
  body: string,
  seriesId: number,
  now: Date,
): readonly SeriesReading[] {
  return seriesReadings(body, { seriesId, now, maxCm: LEVEL_MAX_CM });
}

/** For the days of past years: big floods on the Uruguay went over the limit of today's page. */
export function parsePastYearText(
  body: string,
  seriesId: number,
  now: Date,
): readonly SeriesReading[] {
  return seriesReadings(body, { seriesId, now, maxCm: PAST_LEVEL_MAX_CM });
}

type AcceptedRows = { seriesId: number; now: Date; maxCm: number };

function seriesReadings(body: string, accepted: AcceptedRows): SeriesReading[] {
  const payload = parsePayload(body);
  if (!Array.isArray(payload)) {
    throw new InaPayloadError("INA series payload must be an array");
  }
  return collectReadings(payload, accepted);
}

function parsePayload(body: string): unknown {
  try {
    return JSON.parse(quoteValorNumbers(body)) as unknown;
  } catch (error) {
    if (error instanceof InaPayloadError) {
      throw error;
    }
    throw new InaPayloadError("INA response was not valid JSON", error);
  }
}

function collectReadings(payload: readonly unknown[], accepted: AcceptedRows): SeriesReading[] {
  const readings: SeriesReading[] = [];
  for (const item of payload) {
    const reading = acceptItem(item, accepted);
    if (reading !== null) {
      readings.push(reading);
    }
  }
  readings.sort((left, right) => left.observedAtUtc.localeCompare(right.observedAtUtc));
  return readings;
}

type SeriesRow = { series_id: number; timestart: string; valor: unknown };

function acceptItem(item: unknown, accepted: AcceptedRows): SeriesReading | null {
  const row = seriesRow(item);
  if (row.series_id !== accepted.seriesId) {
    return null;
  }
  const observedAtUtc = observedAt(row.timestart);
  if (observedAtUtc === null || isFuture(observedAtUtc, accepted.now)) {
    return null;
  }
  const centimeters = centimetersInRange(row.valor, accepted.maxCm);
  if (centimeters === null) {
    return null;
  }
  return readingFrom(centimeters, observedAtUtc);
}

/** A row without the INA fields means the format changed: the whole payload is refused. */
function seriesRow(item: unknown): SeriesRow {
  if (!isSeriesRow(item)) {
    throw new InaPayloadError("INA series row does not have the expected fields");
  }
  return item;
}

function isSeriesRow(value: unknown): value is SeriesRow {
  return (
    isRecord(value) &&
    typeof value.series_id === "number" &&
    typeof value.timestart === "string" &&
    "valor" in value
  );
}

function readingFrom(centimeters: number, observedAtUtc: string): SeriesReading {
  return {
    centimeters,
    observedAtUtc,
    calendarDate: artCalendarDate(new Date(observedAtUtc)),
  };
}

function observedAt(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  return toUtcIso(value);
}

function isFuture(observedAtUtc: string, now: Date): boolean {
  const nowMs = now.getTime();
  if (Number.isNaN(nowMs)) {
    throw new InvalidClockError("now must be a valid instant");
  }
  return new Date(observedAtUtc).getTime() > nowMs;
}

function centimetersInRange(valor: unknown, maxCm: number): number | null {
  if (typeof valor !== "string") {
    return null;
  }
  return rangedCentimeters(valor, maxCm);
}

function rangedCentimeters(text: string, maxCm: number): number | null {
  const centimeters = strictCentimeters(text);
  if (centimeters === null || centimeters < LEVEL_MIN_CM || centimeters > maxCm) {
    return null;
  }
  return centimeters;
}

function strictCentimeters(text: string): number | null {
  try {
    return parseHeightCentimeters(text);
  } catch (error) {
    if (error instanceof InvalidHeightError) {
      return null;
    }
    throw error;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
