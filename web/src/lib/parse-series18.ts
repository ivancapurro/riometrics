import { artCalendarDate } from "./art-time";
import { LEVEL_MAX_CM, LEVEL_MIN_CM, SERIES_18_ID } from "./constants";
import { InaPayloadError, InvalidClockError, InvalidHeightError } from "./errors";
import { parseHeightCentimeters } from "./height-centimeters";
import { quoteValorNumbers } from "./quote-valor";
import type { SeriesReading } from "./types";
import { toUtcIso } from "./utc-instant";

export function parseSeries18Text(body: string, now: Date): readonly SeriesReading[] {
  const payload = parsePayload(body);
  if (!Array.isArray(payload)) {
    throw new InaPayloadError("INA series 18 payload must be an array");
  }
  return acceptedReadings(payload, now);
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

function acceptedReadings(payload: readonly unknown[], now: Date): SeriesReading[] {
  const readings = collectReadings(payload, now);
  if (payload.length > 0 && readings.length === 0) {
    throw new InaPayloadError("INA series 18 payload failed validation");
  }
  return readings;
}

function collectReadings(payload: readonly unknown[], now: Date): SeriesReading[] {
  const readings: SeriesReading[] = [];
  for (const item of payload) {
    const reading = acceptItem(item, now);
    if (reading !== null) {
      readings.push(reading);
    }
  }
  readings.sort((left, right) => left.observedAtUtc.localeCompare(right.observedAtUtc));
  return readings;
}

function acceptItem(item: unknown, now: Date): SeriesReading | null {
  if (!isRecord(item) || item.series_id !== SERIES_18_ID) {
    return null;
  }
  const observedAtUtc = observedAt(item.timestart);
  if (observedAtUtc === null || isFuture(observedAtUtc, now)) {
    return null;
  }
  const centimeters = centimetersInRange(item.valor);
  if (centimeters === null) {
    return null;
  }
  return readingFrom(centimeters, observedAtUtc);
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

function centimetersInRange(valor: unknown): number | null {
  if (typeof valor !== "string") {
    return null;
  }
  return rangedCentimeters(valor);
}

function rangedCentimeters(text: string): number | null {
  const centimeters = strictCentimeters(text);
  if (centimeters === null || centimeters < LEVEL_MIN_CM || centimeters > LEVEL_MAX_CM) {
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
