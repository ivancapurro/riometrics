import { formatDayMonth } from "./calendar-date";
import {
  MORNING_READING_LEAD,
  STALE_WARNING_LEAD,
  UPSTREAM_LINE_SEPARATOR,
  UPSTREAM_NO_LEVELS_TEXT,
} from "./constants";
import { formatHeightMeters } from "./height-centimeters";
import { isStaleReading, readingAgeMs } from "./reading-age";
import { riverStatus } from "./river-status";
import { formatTrend } from "./trend";
import type {
  SeriesReading,
  UpstreamGauge,
  UpstreamReadingView,
  UpstreamTrendArrow,
} from "./types";

export type UpstreamReadingInput = {
  gauge: UpstreamGauge;
  latest: SeriesReading;
  trendBase: SeriesReading | null;
  now: Date;
};

export function buildUpstreamReadingView(input: UpstreamReadingInput): UpstreamReadingView {
  const ageMs = readingAgeMs(input.latest.calendarDate, input.now);
  return {
    readingLine: readingLine(input),
    staleWarning: isStaleReading(ageMs) ? staleWarningLine(input.latest.calendarDate) : null,
    trendArrow: trendArrow(input.latest, input.trendBase),
  };
}

function trendArrow(
  latest: SeriesReading,
  trendBase: SeriesReading | null,
): UpstreamTrendArrow | null {
  if (trendBase === null) {
    return null;
  }
  const delta = latest.centimeters - trendBase.centimeters;
  if (delta > 0) {
    return "up";
  }
  if (delta < 0) {
    return "down";
  }
  return "steady";
}

function readingLine(input: UpstreamReadingInput): string {
  const { gauge, latest } = input;
  const parts = [
    formatHeightMeters(latest.centimeters),
    `${MORNING_READING_LEAD} ${formatDayMonth(latest.calendarDate)}`,
    trendLine(input),
    riverStatus(latest.centimeters, gauge.levels)?.label ?? UPSTREAM_NO_LEVELS_TEXT,
  ];
  return parts.filter((part) => part !== null).join(UPSTREAM_LINE_SEPARATOR);
}

function trendLine({ latest, trendBase }: UpstreamReadingInput): string | null {
  if (trendBase === null) {
    return null;
  }
  return formatTrend({
    latestCm: latest.centimeters,
    latestDate: latest.calendarDate,
    previousCm: trendBase.centimeters,
    previousDate: trendBase.calendarDate,
  });
}

function staleWarningLine(calendarDate: string): string {
  return `${STALE_WARNING_LEAD} (${formatDayMonth(calendarDate)})`;
}
