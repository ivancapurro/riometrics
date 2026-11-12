import type { SeriesReading } from "./types.js";

export function latestReadingPerDay(
  readings: readonly SeriesReading[],
): Map<string, SeriesReading> {
  const byDate = new Map<string, SeriesReading>();
  for (const reading of readings) {
    keepLater(byDate, reading);
  }
  return byDate;
}

function keepLater(byDate: Map<string, SeriesReading>, reading: SeriesReading): void {
  const current = byDate.get(reading.calendarDate);
  if (current === undefined || reading.observedAtUtc >= current.observedAtUtc) {
    byDate.set(reading.calendarDate, reading);
  }
}
