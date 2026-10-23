import type { MorningReading, Verification } from "../lib/types";

const READING_MORNING_UTC = "2026-10-22T09:00:00.000Z";

export function reading(overrides: Partial<MorningReading> = {}): MorningReading {
  return {
    height: "7,77",
    calendarDate: "2026-10-22",
    ...overrides,
  };
}

export function succeededVerification(at = new Date("2026-10-22T18:17:00.000Z")): Verification {
  return { at, outcome: "succeeded" };
}

export function msAfterMorning(milliseconds: number): Date {
  return new Date(Date.parse(READING_MORNING_UTC) + milliseconds);
}
