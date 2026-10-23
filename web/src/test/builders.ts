import { MS_PER_HOUR, SERIES_18_ID } from "../lib/constants";
import type { BuildRiverPageInput, MorningReading, Verification } from "../lib/types";

const READING_MORNING_UTC = "2026-10-22T09:00:00.000Z";
const FRESH_READING_AGE_HOURS = 16;

export function reading(overrides: Partial<MorningReading> = {}): MorningReading {
  return {
    height: "7,77",
    calendarDate: "2026-10-22",
    ...overrides,
  };
}

export function pageInput(overrides: Partial<BuildRiverPageInput> = {}): BuildRiverPageInput {
  return {
    reading: reading(),
    previousDay: null,
    now: msAfterMorning(FRESH_READING_AGE_HOURS * MS_PER_HOUR),
    verification: succeededVerification(),
    ...overrides,
  };
}

export function rawObservation(
  input: { timestart?: string; valorText?: string; seriesId?: number; nombre?: string } = {},
): string {
  const timestart = input.timestart ?? "2026-10-22T03:00:00.000Z";
  const valorText = input.valorText ?? "7.77";
  const seriesId = input.seriesId ?? SERIES_18_ID;
  const nombre = input.nombre === undefined ? "" : `,"nombre":${JSON.stringify(input.nombre)}`;
  return `{"series_id":${seriesId},"timestart":${JSON.stringify(timestart)},"valor":${valorText}${nombre}}`;
}

export function rawSeries(points: readonly string[]): string {
  return `[${points.join(",")}]`;
}

export function succeededVerification(at = new Date("2026-10-22T18:17:00.000Z")): Verification {
  return { at, outcome: "succeeded" };
}

export function msAfterMorning(milliseconds: number): Date {
  return new Date(Date.parse(READING_MORNING_UTC) + milliseconds);
}
