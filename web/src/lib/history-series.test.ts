import { describe, expect, test } from "vitest";

import { currentReading, rawObservation, rawSeries } from "../test/builders";
import { artCalendarDate, morningAnchor } from "./art-time";
import { calendarDaysBetween } from "./calendar-date";
import { MS_PER_HOUR, MS_PER_MINUTE } from "./constants";
import { LOADING_CURRENT_READING, NO_CURRENT_READING } from "./current-reading";
import {
  buildHistorySeries,
  type HistoryPoint,
  type HistorySeries,
  historySourceKind,
  mergeCurrentReading,
} from "./history-series";
import { parseSeriesText } from "./parse-series";
import { isStaleReading, readingAgeMs } from "./reading-age";
import type { SeriesReading } from "./types";

const NOW = new Date("2026-10-22T18:00:00.000Z");
const PERIOD_DAYS = 30;
const SEVEN_DAY_PERIOD = 7;
const COUNT_BOTH_ENDS = 1;
const PASO_SERIES_ID = 18;

describe("buildHistorySeries", () => {
  test("keeps the later reading when one day has two", () => {
    const series = buildHistorySeries({
      readings: [
        point("2026-10-22", 400, "2026-10-22T09:00:00.000Z"),
        point("2026-10-22", 450, "2026-10-22T15:00:00.000Z"),
      ],
      now: NOW,
      periodDays: PERIOD_DAYS,
    });

    expect(series.points).toEqual([{ date: "2026-10-22", centimeters: 450 }]);
  });

  test("a missing day is a gap and does not invent a value", () => {
    const series = buildHistorySeries({
      readings: [
        point("2026-10-18", 400),
        point("2026-10-19", 410),
        point("2026-10-21", 430),
        point("2026-10-22", 440),
      ],
      now: NOW,
      periodDays: PERIOD_DAYS,
    });

    expect(series.points.map((item) => item.date)).toEqual([
      "2026-10-18",
      "2026-10-19",
      "2026-10-21",
      "2026-10-22",
    ]);
    expect(series.hasGap).toBe(true);
  });

  test("consecutive days are not a gap", () => {
    const series = buildHistorySeries({
      readings: [point("2026-10-20", 400), point("2026-10-21", 410), point("2026-10-22", 420)],
      now: NOW,
      periodDays: PERIOD_DAYS,
    });

    expect(series.hasGap).toBe(false);
  });

  test("7 days is today and the 6 previous days, with the same heights as 30 days", () => {
    const readings = [
      point("2026-10-15", 200),
      point("2026-10-16", 400),
      point("2026-10-17", 410),
      point("2026-10-22", 510),
    ];
    const week = buildHistorySeries({ readings, now: NOW, periodDays: SEVEN_DAY_PERIOD });
    const month = buildHistorySeries({ readings, now: NOW, periodDays: PERIOD_DAYS });

    expect(week.domainStart).toBe("2026-10-16");
    expect(week.domainEnd).toBe("2026-10-22");
    expect(inclusiveDays(week)).toBe(SEVEN_DAY_PERIOD);
    expect(week.points).toEqual([
      { date: "2026-10-16", centimeters: 400 },
      { date: "2026-10-17", centimeters: 410 },
      { date: "2026-10-22", centimeters: 510 },
    ]);
    expect(pointsFrom(month, week.domainStart)).toEqual(week.points);
  });

  test("a missing day inside 7 days is a gap and does not invent a value", () => {
    const series = buildHistorySeries({
      readings: [
        point("2026-10-18", 400),
        point("2026-10-19", 410),
        point("2026-10-21", 430),
        point("2026-10-22", 440),
      ],
      now: NOW,
      periodDays: SEVEN_DAY_PERIOD,
    });

    expect(series.points.map((item) => item.date)).toEqual([
      "2026-10-18",
      "2026-10-19",
      "2026-10-21",
      "2026-10-22",
    ]);
    expect(series.hasGap).toBe(true);
  });

  test("the 30-day window drops the day before it", () => {
    const series = buildHistorySeries({
      readings: [point("2026-09-21", 200), point("2026-09-22", 400), point("2026-10-22", 510)],
      now: NOW,
      periodDays: PERIOD_DAYS,
    });

    expect(series.domainStart).toBe("2026-09-22");
    expect(series.domainEnd).toBe("2026-10-22");
    expect(series.points.map((item) => item.date)).toEqual(["2026-09-22", "2026-10-22"]);
  });

  test("a tie names the latest day for the maximum and the minimum", () => {
    const series = buildHistorySeries({
      readings: [point("2026-10-20", 500), point("2026-10-21", 400), point("2026-10-22", 500)],
      now: NOW,
      periodDays: PERIOD_DAYS,
    });

    expect(series.extremes).toEqual({
      maximum: { date: "2026-10-22", centimeters: 500 },
      minimum: { date: "2026-10-21", centimeters: 400 },
    });
  });

  test("a reading exactly 40 h old is not stale and is not plotted as today", () => {
    const readingDate = "2026-10-21";
    const now = new Date(morningAnchor(readingDate).getTime() + 40 * MS_PER_HOUR);
    const series = buildHistorySeries({
      readings: [point(readingDate, 520)],
      now,
      periodDays: PERIOD_DAYS,
    });

    expect(isStaleReading(readingAgeMs(readingDate, now))).toBe(false);
    expect(artCalendarDate(now)).toBe("2026-10-22");
    expect(series.points).toEqual([{ date: readingDate, centimeters: 520 }]);
  });

  test("a reading 40 h and 1 min old is stale and the last point is that reading", () => {
    const readingDate = "2026-10-21";
    const now = new Date(morningAnchor(readingDate).getTime() + 40 * MS_PER_HOUR + MS_PER_MINUTE);
    const series = buildHistorySeries({
      readings: [point(readingDate, 520)],
      now,
      periodDays: PERIOD_DAYS,
    });

    expect(isStaleReading(readingAgeMs(readingDate, now))).toBe(true);
    expect(artCalendarDate(now)).toBe("2026-10-22");
    expect(series.points.map((item) => item.date)).toEqual([readingDate]);
    expect(series.points.some((item) => item.date === artCalendarDate(now))).toBe(false);
  });

  test("one missing day between two readings is a gap", () => {
    const series = buildHistorySeries({
      readings: [point("2026-10-20", 400), point("2026-10-22", 410)],
      now: NOW,
      periodDays: PERIOD_DAYS,
    });

    expect(series.points.map((item) => item.date)).toEqual(["2026-10-20", "2026-10-22"]);
    expect(series.hasGap).toBe(true);
  });

  test("a 23:30 ART reading is drawn on that ART date", () => {
    const now = new Date("2026-10-23T02:30:00.000Z");
    const body = rawSeries([
      rawObservation({ timestart: "2026-10-22T02:30:00.000Z", valorText: "5.10" }),
    ]);
    const series = buildHistorySeries({
      readings: parseSeriesText(body, PASO_SERIES_ID, now),
      now,
      periodDays: PERIOD_DAYS,
    });

    expect(series.points).toEqual([{ date: "2026-10-21", centimeters: 510 }]);
  });

  test("just before ART midnight the 30-day window ends on that ART date", () => {
    const now = new Date("2026-10-23T02:30:00.000Z");
    const series = buildHistorySeries({
      readings: [point("2026-10-22", 510)],
      now,
      periodDays: PERIOD_DAYS,
    });

    expect(series.domainEnd).toBe("2026-10-22");
    expect(series.domainStart).toBe("2026-09-22");
  });

  test("a rejected reading is not part of the series", () => {
    const body = rawSeries([
      rawObservation({ timestart: "2026-10-22T09:00:00.000Z", valorText: "5.10" }),
      rawObservation({ timestart: "2026-10-21T09:00:00.000Z", valorText: "1e1" }),
      rawObservation({ timestart: "2026-10-20T09:00:00.000Z", valorText: "4.00", seriesId: 99 }),
    ]);
    const series = buildHistorySeries({
      readings: parseSeriesText(body, PASO_SERIES_ID, NOW),
      now: NOW,
      periodDays: PERIOD_DAYS,
    });

    expect(series.points).toEqual([{ date: "2026-10-22", centimeters: 510 }]);
  });
});

describe("mergeCurrentReading", () => {
  test("appends a current Prefectura reading that is newer than the INA series", () => {
    const inaReadings = [point("2026-12-20", 849, "2026-12-20T03:00:00.000Z")];
    const current = currentReading({ source: "prefectura" });

    const merged = mergeCurrentReading(inaReadings, current);

    expect(merged.prefecturaDate).toBe("2026-12-21");
    expect(merged.readings).toEqual([...inaReadings, current.reading]);
  });

  test("appends a current INA reading that the series does not have yet, with no Prefectura date", () => {
    const inaReadings = [point("2026-12-20", 849, "2026-12-20T03:00:00.000Z")];
    const current = currentReading({ source: "ina" });

    const merged = mergeCurrentReading(inaReadings, current);

    expect(merged.prefecturaDate).toBeNull();
    expect(merged.readings).toEqual([...inaReadings, current.reading]);
  });

  test("keeps the readings unchanged when the series already ends in the current one", () => {
    const inaReadings = [point("2026-12-21", 858, "2026-12-21T03:00:00.000Z")];
    const current = currentReading({
      source: "ina",
      centimeters: 858,
      observedAtUtc: "2026-12-21T03:00:00.000Z",
    });

    const merged = mergeCurrentReading(inaReadings, current);

    expect(merged.prefecturaDate).toBeNull();
    expect(merged.readings).toBe(inaReadings);
  });

  test.each([LOADING_CURRENT_READING, NO_CURRENT_READING])(
    "keeps the readings unchanged while the current reading is $kind",
    (current) => {
      const inaReadings = [point("2026-12-20", 849, "2026-12-20T03:00:00.000Z")];

      const merged = mergeCurrentReading(inaReadings, current);

      expect(merged.prefecturaDate).toBeNull();
      expect(merged.readings).toBe(inaReadings);
    },
  );
});

describe("historySourceKind", () => {
  test("returns ina-and-prefectura when the Prefectura date is plotted", () => {
    const series = buildHistorySeries({
      readings: [point("2026-10-21", 510), point("2026-10-22", 580)],
      now: NOW,
      periodDays: SEVEN_DAY_PERIOD,
    });

    expect(historySourceKind(series, "2026-10-22")).toBe("ina-and-prefectura");
  });

  test("returns ina when the Prefectura date falls outside the selected period", () => {
    const series = buildHistorySeries({
      readings: [point("2026-10-12", 500), point("2026-10-22", 510)],
      now: NOW,
      periodDays: SEVEN_DAY_PERIOD,
    });

    expect(historySourceKind(series, "2026-10-12")).toBe("ina");
  });

  test("returns ina when no Prefectura date was merged", () => {
    const series = buildHistorySeries({
      readings: [point("2026-10-22", 510)],
      now: NOW,
      periodDays: PERIOD_DAYS,
    });

    expect(historySourceKind(series, null)).toBe("ina");
  });
});

function inclusiveDays(series: HistorySeries): number {
  return calendarDaysBetween(series.domainEnd, series.domainStart) + COUNT_BOTH_ENDS;
}

function pointsFrom(series: HistorySeries, start: string): readonly HistoryPoint[] {
  return series.points.filter((item) => item.date >= start);
}

function point(date: string, centimeters: number, observedAtUtc?: string): SeriesReading {
  return {
    centimeters,
    calendarDate: date,
    observedAtUtc: observedAtUtc ?? `${date}T09:00:00.000Z`,
  };
}
