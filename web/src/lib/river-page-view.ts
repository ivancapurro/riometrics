import { formatDayMonth } from "./calendar-date";
import {
  EMPTY_READINGS_TEXT,
  INA_READING_NOTE_TAIL,
  INA_UNAVAILABLE_TEXT,
  LAST_KNOWN_NOTICE_TEXT,
  LOADING_TEXT,
  MORNING_READING_LEAD,
  RETRY_LABEL,
} from "./constants";
import { formatHeightBandView, stationSlugForHeightBand } from "./height-band";
import {
  formatHeightMeters,
  heightCentimeters,
  parseHeightCentimeters,
} from "./height-centimeters";
import type { LastReading } from "./last-reading";
import { formatReadingAge, isStaleReading, morningReadingAgeMs } from "./reading-age";
import { readingTimePhrase } from "./reading-time";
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
  stationSlug: BuildRiverPageInput["stationSlug"];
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
    stationSlug: input.stationSlug,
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
  const ageMs = morningReadingAgeMs(input.reading, input.now);
  return {
    kind: "reading",
    heightLabel: formatHeightMeters(centimeters),
    heightBand: formatHeightBandView(
      input.stationSlug,
      centimeters,
      input.reading.calendarDate,
      isStaleReading(ageMs),
    ),
    status: riverStatus(centimeters, input.levels),
    morningReadingLine: morningLine(input.reading, ageMs),
    trendLine: trendOf(input, centimeters),
    referenceLevelsLine: input.referenceLevelsLine,
    verificationLine: input.verificationLine,
    staleWarning: isStaleReading(ageMs) ? formatStaleWarning(input.reading.calendarDate) : null,
    notice: null,
    clockSkewMs: ageMs < 0 ? -ageMs : null,
  };
}

export function lastKnownPageView(
  last: LastReading,
  stationSlug: string,
  now: Date,
): ReadingPageView {
  return {
    ...buildRiverPageView({
      reading: {
        height: last.centimeters,
        calendarDate: last.calendarDate,
        observedAtUtc: last.observedAtUtc,
      },
      trendBase: null,
      levels: last.levels,
      stationSlug: stationSlugForHeightBand(stationSlug),
      now,
      verification: null,
    }),
    staleWarning: formatStaleWarning(last.calendarDate),
    notice: LAST_KNOWN_NOTICE_TEXT,
  };
}

function morningLine(reading: MorningReading, ageMs: number): string {
  const when = `${formatDayMonth(reading.calendarDate)} ${readingTimePhrase(reading)}`;
  return `${MORNING_READING_LEAD} ${when}, ${formatReadingAge(ageMs)} ${INA_READING_NOTE_TAIL}`;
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
