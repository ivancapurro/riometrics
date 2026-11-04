import { formatArtClock, isArtMidnight, morningAnchor } from "./art-time";
import { CLOCK_READING_LEAD, MORNING_READING_PHRASE } from "./constants";
import type { MorningReading } from "./types";

/** The real hour of the reading, or null when the stamp is 00:00 ART or missing. */
export function clockStampOf(reading: MorningReading): Date | null {
  if (reading.observedAtUtc === undefined) {
    return null;
  }
  const observedAt = new Date(reading.observedAtUtc);
  return isArtMidnight(observedAt) ? null : observedAt;
}

export function readingAnchor(reading: MorningReading): Date {
  return clockStampOf(reading) ?? morningAnchor(reading.calendarDate);
}

export function readingTimePhrase(reading: MorningReading): string {
  const stamp = clockStampOf(reading);
  if (stamp === null) {
    return MORNING_READING_PHRASE;
  }
  return `${CLOCK_READING_LEAD} ${formatArtClock(stamp)}`;
}
