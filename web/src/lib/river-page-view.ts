import { formatDayMonth } from "./calendar-date";
import { EMPTY_READINGS_TEXT, STALE_WARNING_TEXT } from "./constants";
import {
  formatHeightMeters,
  heightCentimeters,
  parseHeightCentimeters,
} from "./height-centimeters";
import { formatReadingAge, isStaleReading, readingAgeMs } from "./reading-age";
import { formatReferenceLevelsLine } from "./reference-levels";
import { riverStatus } from "./river-status";
import type {
  EmptyPageView,
  MorningReading,
  ReadingPageView,
  RiverPageView,
  Verification,
} from "./types";
import { formatVerificationLine } from "./verification-line";

type SharedLines = {
  referenceLevelsLine: string;
  verificationLine: string | null;
};

type ReadingInput = SharedLines & {
  reading: MorningReading;
  now: Date;
};

export function buildRiverPageView(
  reading: MorningReading | null,
  now: Date,
  verification: Verification | null,
): RiverPageView {
  const shared = sharedLines(verification);
  if (reading === null) {
    return emptyView(shared);
  }
  return readingView({ reading, now, ...shared });
}

function sharedLines(verification: Verification | null): SharedLines {
  return {
    referenceLevelsLine: formatReferenceLevelsLine(),
    verificationLine: verification === null ? null : formatVerificationLine(verification),
  };
}

function emptyView(shared: SharedLines): EmptyPageView {
  return {
    kind: "empty",
    emptyMessage: EMPTY_READINGS_TEXT,
    referenceLevelsLine: shared.referenceLevelsLine,
    verificationLine: shared.verificationLine,
  };
}

function readingView(input: ReadingInput): ReadingPageView {
  const centimeters = centimetersOf(input.reading.height);
  const ageMs = readingAgeMs(input.reading.calendarDate, input.now);
  return {
    kind: "reading",
    heightLabel: formatHeightMeters(centimeters),
    statusLabel: riverStatus(centimeters),
    morningReadingLine: morningLine(input.reading.calendarDate, ageMs),
    referenceLevelsLine: input.referenceLevelsLine,
    verificationLine: input.verificationLine,
    staleWarning: isStaleReading(ageMs) ? STALE_WARNING_TEXT : null,
  };
}

function morningLine(calendarDate: string, ageMs: number): string {
  return `Lectura matinal del ${formatDayMonth(calendarDate)} · ${formatReadingAge(ageMs)}`;
}

function centimetersOf(height: string | number): number {
  if (typeof height === "string") {
    return parseHeightCentimeters(height);
  }
  return heightCentimeters(height);
}
