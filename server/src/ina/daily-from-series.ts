import { latestReadingPerDay } from "./daily-readings.js";
import type { DailyReading, SeriesReading } from "./types.js";

export function dailyFromSeries(readings: readonly SeriesReading[]): DailyReading[] {
  const byDate = latestReadingPerDay(readings);
  const daily: DailyReading[] = [];
  for (const reading of byDate.values()) {
    daily.push({ calendarDate: reading.calendarDate, centimeters: reading.centimeters });
  }
  daily.sort((left, right) => left.calendarDate.localeCompare(right.calendarDate));
  return daily;
}
