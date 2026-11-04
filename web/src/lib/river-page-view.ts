import { formatDayMonth } from "./calendar-date";
import {
  EMPTY_READINGS_TEXT,
  INA_UNAVAILABLE_TEXT,
  LAST_KNOWN_NOTICE_TEXT,
  LOADING_TEXT,
  MORNING_READING_HOUR_ART,
  MORNING_READING_LEAD,
  MORNING_READING_MINUTE_ART,
  RETRY_LABEL,
} from "./constants";
import {
  formatHeightMeters,
  heightCentimeters,
  parseHeightCentimeters,
} from "./height-centimeters";
import type { LastReading } from "./last-reading";
import { formatReadingAge, isStaleReading, readingAgeMs } from "./reading-age";
import { formatReferenceLevelsLine } from "./reference-levels";
import { riverStatus } from "./river-status";
import { formatStaleWarning } from "./stale-warning";
import { formatTrend } from "./trend";
import type {
  BuildRiverPageInput,
  CityLevels,
  EmptyPageView,
  LoadingPageView,
  MorningReading,
  ReadingPageView,
  UnavailablePageView,
  Verification,
} from "./types";
import { formatVerificationLine } from "./verification-line";

type SharedLines = {
  referenceLevelsLine: string | null;
  verificationLine: string | null;
};

type ReadingInput = SharedLines & {
  reading: MorningReading;
  trendBase: MorningReading | null;
  levels: CityLevels | null;
  now: Date;
};

export function buildRiverPageView(
  input: BuildRiverPageInput & { reading: MorningReading },
): ReadingPageView;
export function buildRiverPageView(input: BuildRiverPageInput & { reading: null }): EmptyPageView;
export function buildRiverPageView(input: BuildRiverPageInput): ReadingPageView | EmptyPageView;
export function buildRiverPageView(input: BuildRiverPageInput): ReadingPageView | EmptyPageView {
  const shared = sharedLines(input.levels, input.verification);
  if (input.reading === null) {
    return emptyView(shared);
  }
  return readingView({
    reading: input.reading,
    trendBase: input.trendBase,
    levels: input.levels,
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

function sharedLines(levels: CityLevels | null, verification: Verification | null): SharedLines {
  return {
    referenceLevelsLine: formatReferenceLevelsLine(levels),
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
    status: riverStatus(centimeters, input.levels),
    morningReadingLine: morningLine(input.reading.calendarDate, ageMs),
    trendLine: trendOf(input, centimeters),
    referenceLevelsLine: input.referenceLevelsLine,
    verificationLine: input.verificationLine,
    staleWarning: isStaleReading(ageMs) ? formatStaleWarning(input.reading.calendarDate) : null,
    notice: null,
    clockSkewMs: ageMs < 0 ? -ageMs : null,
  };
}

export function lastKnownPageView(last: LastReading, now: Date): ReadingPageView {
  return {
    ...buildRiverPageView({
      reading: { height: last.centimeters, calendarDate: last.calendarDate },
      trendBase: null,
      levels: last.levels,
      now,
      verification: null,
    }),
    staleWarning: formatStaleWarning(last.calendarDate),
    notice: LAST_KNOWN_NOTICE_TEXT,
  };
}

function morningLine(calendarDate: string, ageMs: number): string {
  return `${MORNING_READING_LEAD} ${formatDayMonth(calendarDate)} a las ${formatMorningTime()}, ${formatReadingAge(ageMs)}`;
}

function formatMorningTime(): string {
  const minute = String(MORNING_READING_MINUTE_ART).padStart(2, "0");
  return `${MORNING_READING_HOUR_ART}:${minute}`;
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
