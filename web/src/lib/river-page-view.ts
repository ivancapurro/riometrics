import { formatDayMonth } from "./calendar-date";
import { EMPTY_READINGS_TEXT, INA_UNAVAILABLE_TEXT, LOADING_TEXT, RETRY_LABEL } from "./constants";
import {
  formatHeightMeters,
  heightCentimeters,
  parseHeightCentimeters,
} from "./height-centimeters";
import { formatReadingAge, isStaleReading, readingAgeMs } from "./reading-age";
import { formatReferenceLevelsLine } from "./reference-levels";
import { riverStatus } from "./river-status";
import { formatStaleWarning } from "./stale-warning";
import { formatTrend } from "./trend";
import type {
  BuildRiverPageInput,
  EmptyPageView,
  LoadingPageView,
  MorningReading,
  ReadingPageView,
  UnavailablePageView,
  Verification,
} from "./types";
import { formatVerificationLine } from "./verification-line";

type SharedLines = {
  referenceLevelsLine: string;
  verificationLine: string | null;
};

type ReadingInput = SharedLines & {
  reading: MorningReading;
  trendBase: MorningReading | null;
  now: Date;
};

export function buildRiverPageView(
  input: BuildRiverPageInput & { reading: MorningReading },
): ReadingPageView;
export function buildRiverPageView(input: BuildRiverPageInput & { reading: null }): EmptyPageView;
export function buildRiverPageView(input: BuildRiverPageInput): ReadingPageView | EmptyPageView;
export function buildRiverPageView(input: BuildRiverPageInput): ReadingPageView | EmptyPageView {
  const shared = sharedLines(input.verification);
  if (input.reading === null) {
    return emptyView(shared);
  }
  return readingView({
    reading: input.reading,
    trendBase: input.trendBase,
    now: input.now,
    ...shared,
  });
}

export function loadingPageView(): LoadingPageView {
  return { kind: "loading", message: LOADING_TEXT };
}

export function unavailablePageView(): UnavailablePageView {
  return {
    kind: "unavailable",
    message: INA_UNAVAILABLE_TEXT,
    retryLabel: RETRY_LABEL,
  };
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
    readingDayMonth: formatDayMonth(input.reading.calendarDate),
    morningReadingLine: morningLine(input.reading.calendarDate, ageMs),
    trendLine: trendOf(input, centimeters),
    referenceLevelsLine: input.referenceLevelsLine,
    verificationLine: input.verificationLine,
    staleWarning: isStaleReading(ageMs) ? formatStaleWarning(input.reading.calendarDate) : null,
    clockSkewMs: ageMs < 0 ? -ageMs : null,
  };
}

function morningLine(calendarDate: string, ageMs: number): string {
  return `Lectura matinal del ${formatDayMonth(calendarDate)} · ${formatReadingAge(ageMs)}`;
}

function trendOf(input: ReadingInput, latestCm: number): string | null {
  if (input.trendBase === null) {
    return null;
  }
  return formatTrend({
    latestCm,
    latestDate: input.reading.calendarDate,
    previousCm: centimetersOf(input.trendBase.height),
    previousDate: input.trendBase.calendarDate,
  });
}

function centimetersOf(height: string | number): number {
  if (typeof height === "string") {
    return parseHeightCentimeters(height);
  }
  return heightCentimeters(height);
}
