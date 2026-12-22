import { artCalendarDate, formatArtClock } from "./art-time";
import { formatDayMonth } from "./calendar-date";
import {
  ART_MIDNIGHT_CLOCK,
  EMPTY_READINGS_TEXT,
  INA_READING_NOTE_TAIL,
  INA_SOURCE_LABEL,
  INA_UNAVAILABLE_TEXT,
  LAST_KNOWN_NOTICE_TEXT,
  LOADING_TEXT,
  MORNING_READING_LEAD,
  RETRY_LABEL,
  SOURCE_LINE_ART_MARKER,
  SOURCE_LINE_SEPARATOR,
} from "./constants";
import { formatHeightBandView, stationSlugForHeightBand } from "./height-band";
import {
  formatHeightMeters,
  heightCentimeters,
  parseHeightCentimeters,
} from "./height-centimeters";
import type { LastReading } from "./last-reading";
import {
  formatPrefecturaSourceLine,
  formatPrefecturaTrend,
  isPrefecturaStale,
  type PrefecturaReading,
} from "./prefectura";
import { formatReadingAge, isStaleReading, morningReadingAgeMs } from "./reading-age";
import { clockStampOf, readingAnchor, readingTimePhrase } from "./reading-time";
import { formatReferenceLevelsLine } from "./reference-levels";
import { riverStatus } from "./river-status";
import { formatStaleWarning } from "./stale-warning";
import { formatTrend } from "./trend";
import type {
  BuildRiverPageInput,
  City,
  CityLevels,
  EmptyPageView,
  LoadingPageView,
  MorningReading,
  ReadingPageView,
  SeriesReading,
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
    primarySource: "ina",
    measurement: inaMeasurement(input.reading, centimeters),
    observedAt: readingAnchor(input.reading),
    heightLabel: formatHeightMeters(centimeters),
    heightBand: formatHeightBandView(
      input.stationSlug,
      centimeters,
      input.reading.calendarDate,
      isStaleReading(ageMs),
    ),
    status: riverStatus(centimeters, input.levels),
    sourceLine: formatInaSourceLine(input.reading),
    morningReadingLine: morningLine(input.reading, ageMs),
    trendLine: trendOf(input, centimeters),
    prefecturaTrendLine: null,
    referenceLevelsLine: input.referenceLevelsLine,
    verificationLine: input.verificationLine,
    staleWarning: isStaleReading(ageMs) ? formatStaleWarning(input.reading.calendarDate) : null,
    notice: null,
    clockSkewMs: ageMs < 0 ? -ageMs : null,
  };
}

function inaMeasurement(reading: MorningReading, centimeters: number): SeriesReading {
  return {
    centimeters,
    calendarDate: reading.calendarDate,
    observedAtUtc: reading.observedAtUtc ?? readingAnchor(reading).toISOString(),
  };
}

export type BuildPrefecturaPageInput = {
  reading: PrefecturaReading;
  city: City;
  now: Date;
  inaTrendLine: string | null;
};

export function buildPrefecturaPageView(input: BuildPrefecturaPageInput): ReadingPageView {
  const { reading, city, now } = input;
  const calendarDate = artCalendarDate(reading.observedAt);
  const stale = isPrefecturaStale(reading.observedAt, now);
  return {
    kind: "reading",
    primarySource: "prefectura",
    measurement: {
      centimeters: reading.centimeters,
      calendarDate,
      observedAtUtc: reading.observedAt.toISOString(),
    },
    observedAt: reading.observedAt,
    heightLabel: formatHeightMeters(reading.centimeters),
    heightBand: formatHeightBandView(
      stationSlugForHeightBand(city.slug),
      reading.centimeters,
      calendarDate,
      stale,
    ),
    status: riverStatus(reading.centimeters, city.levels),
    sourceLine: formatPrefecturaSourceLine(reading),
    morningReadingLine: null,
    trendLine: input.inaTrendLine,
    prefecturaTrendLine: formatPrefecturaTrend(reading.trend),
    referenceLevelsLine: formatReferenceLevelsLine(city.levels),
    verificationLine: null,
    staleWarning: stale ? formatStaleWarning(calendarDate) : null,
    notice: null,
    clockSkewMs: null,
  };
}

export function formatInaTimestamp(observedAt: Date): string {
  const dayMonth = formatDayMonth(artCalendarDate(observedAt));
  const clock = formatArtClock(observedAt);
  return clock === ART_MIDNIGHT_CLOCK ? dayMonth : `${dayMonth} ${clock}`;
}

function formatInaSourceLine(reading: MorningReading): string {
  const dayMonth = formatDayMonth(reading.calendarDate);
  const stamp = clockStampOf(reading);
  const when = stamp === null ? dayMonth : `${formatInaTimestamp(stamp)} ${SOURCE_LINE_ART_MARKER}`;
  return `${INA_SOURCE_LABEL}${SOURCE_LINE_SEPARATOR}${when}`;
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
