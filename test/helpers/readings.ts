import type { Clock, FetchedReading } from "../../src/ingest/ports.ts";

const OBSERVED_AT = "2026-10-20T03:00:00.000Z";

export function fetchedReading(overrides: Partial<FetchedReading> = {}): FetchedReading {
  return {
    source: "INA",
    seriesId: 18,
    stationId: 18,
    level: "1.50",
    observedAt: OBSERVED_AT,
    raw: '{"series_id":18,"valor":"1.50"}',
    ...overrides,
  };
}

export function fixedClock(iso: string): Clock {
  const now = new Date(iso);
  return {
    now(): Date {
      return new Date(now.getTime());
    },
  };
}
