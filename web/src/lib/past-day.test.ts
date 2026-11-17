import { describe, expect, test } from "vitest";

import { PAST_DAY_MISSING_TEXT, PAST_DAY_RANGE_HINT } from "./constants";
import { NUMBER_UNIT_SEPARATOR } from "./number-unit";
import {
  adjacentPastDay,
  choosePastDay,
  type PastDayWindow,
  pastDayChipText,
  pastDayHeading,
  pastDayLiveText,
  pastDayWindow,
  reportPastDay,
} from "./past-day";
import type { SeriesReading } from "./types";

const NBSP = NUMBER_UNIT_SEPARATOR;
const MINUS = "\u2212";
const WINDOW: PastDayWindow = { min: "2026-11-02", max: "2026-11-09" };

describe("past day window in ART", () => {
  test("spans today and the thirty days before it", () => {
    expect(pastDayWindow(new Date("2026-11-09T18:00:00.000Z"))).toEqual({
      min: "2026-10-10",
      max: "2026-11-09",
    });
  });

  test("the window rolls at midnight ART, which is 03:00 UTC", () => {
    expect(pastDayWindow(new Date("2026-11-10T02:59:00.000Z"))).toEqual({
      min: "2026-10-10",
      max: "2026-11-09",
    });
    expect(pastDayWindow(new Date("2026-11-10T03:00:00.000Z"))).toEqual({
      min: "2026-10-11",
      max: "2026-11-10",
    });
  });

  test("a month boundary stays on the ART calendar", () => {
    expect(pastDayWindow(new Date("2026-03-01T02:59:00.000Z"))).toEqual({
      min: "2026-01-29",
      max: "2026-02-28",
    });
    expect(pastDayWindow(new Date("2026-03-01T03:00:00.000Z"))).toEqual({
      min: "2026-01-30",
      max: "2026-03-01",
    });
  });

  test("the selectable range is today and the thirty days before it, on the ART clock", () => {
    expect(pastDayWindow(new Date("2026-11-12T02:59:00.000Z"))).toEqual({
      min: "2026-10-12",
      max: "2026-11-11",
    });
    expect(pastDayWindow(new Date("2026-11-12T03:00:00.000Z"))).toEqual({
      min: "2026-10-13",
      max: "2026-11-12",
    });
  });

  test("between 21:00 and 23:59 ART the window stays on the ART date even though UTC is already the next day", () => {
    const windowOnNinth = { min: "2026-10-10", max: "2026-11-09" };
    const twentyOneArt = new Date("2026-11-10T00:00:00.000Z");
    const twentyTwoThirtyArt = new Date("2026-11-10T01:30:00.000Z");
    const twentyThreeFiftyNineArt = new Date("2026-11-10T02:59:00.000Z");

    expect(pastDayWindow(twentyOneArt)).toEqual(windowOnNinth);
    expect(pastDayWindow(twentyTwoThirtyArt)).toEqual(windowOnNinth);
    expect(pastDayWindow(twentyThreeFiftyNineArt)).toEqual(windowOnNinth);
  });
});

describe("steps of one day", () => {
  test("moves one day and stops at the ends of the window", () => {
    expect(adjacentPastDay("2026-11-02", "previous", WINDOW)).toBeNull();
    expect(adjacentPastDay("2026-11-02", "next", WINDOW)).toBe("2026-11-03");
    expect(adjacentPastDay("2026-11-09", "next", WINDOW)).toBeNull();
    expect(adjacentPastDay("2026-11-09", "previous", WINDOW)).toBe("2026-11-08");
  });

  test("crosses a month without skipping a day", () => {
    const window = { min: "2026-02-26", max: "2026-03-05" };

    expect(adjacentPastDay("2026-02-28", "next", window)).toBe("2026-03-01");
    expect(adjacentPastDay("2026-03-01", "previous", window)).toBe("2026-02-28");
  });
});

describe("choosing a day", () => {
  test("accepts a day inside the window and ignores one outside it", () => {
    expect(choosePastDay("2026-11-02", null, WINDOW)).toBe("2026-11-02");
    expect(choosePastDay("2026-11-01", "2026-11-04", WINDOW)).toBe("2026-11-04");
    expect(choosePastDay("2026-11-10", "2026-11-04", WINDOW)).toBe("2026-11-04");
    expect(choosePastDay("2026-11-31", "2026-11-04", WINDOW)).toBe("2026-11-04");
  });

  test("an empty value clears the day", () => {
    expect(choosePastDay("", "2026-11-04", WINDOW)).toBeNull();
  });
});

describe("the height of a past day", () => {
  test("formats a higher morning reading against the previous day, not today", () => {
    const report = reportPastDay(
      [
        morningReading("2026-11-01", 378),
        morningReading("2026-11-02", 400),
        morningReading("2026-11-09", 365),
      ],
      "2026-11-02",
    );

    expect(report).toEqual({
      kind: "reading",
      headline: `4,00${NBSP}m`,
      dateLine: "lunes 02/11/2026 · lectura de la mañana",
      comparisonLine: `+0,22${NBSP}m respecto del 01/11`,
    });
    expect(report.kind === "reading" && report.headline).not.toMatch(/\d{2}:\d{2}/);
    expect(report.kind === "reading" && report.dateLine).not.toMatch(/\d{2}:\d{2}/);
  });

  test("formats a lower morning reading with a minus sign against the previous day", () => {
    const report = reportPastDay(
      [morningReading("2026-11-07", 365), morningReading("2026-11-08", 353)],
      "2026-11-08",
    );

    expect(report).toEqual({
      kind: "reading",
      headline: `3,53${NBSP}m`,
      dateLine: "domingo 08/11/2026 · lectura de la mañana",
      comparisonLine: `${MINUS}0,12${NBSP}m respecto del 07/11`,
    });
  });

  test("a reading level with the previous day says igual que and names that date", () => {
    const report = reportPastDay(
      [morningReading("2026-11-07", 365), morningReading("2026-11-08", 365)],
      "2026-11-08",
    );

    expect(report).toEqual({
      kind: "reading",
      headline: `3,65${NBSP}m`,
      dateLine: "domingo 08/11/2026 · lectura de la mañana",
      comparisonLine: "igual que el 07/11",
    });
  });

  test("the selected day with no previous-day reading shows only its height", () => {
    const report = reportPastDay(
      [morningReading("2026-11-07", 400), morningReading("2026-11-09", 365)],
      "2026-11-09",
    );

    expect(report).toEqual({
      kind: "reading",
      headline: `3,65${NBSP}m`,
      dateLine: "lunes 09/11/2026 · lectura de la mañana",
      comparisonLine: null,
    });
  });

  test("does not fall back to a later day when the previous day has no reading", () => {
    const report = reportPastDay(
      [morningReading("2026-11-07", 400), morningReading("2026-11-09", 365)],
      "2026-11-07",
    );

    expect(report).toEqual({
      kind: "reading",
      headline: `4,00${NBSP}m`,
      dateLine: "sábado 07/11/2026 · lectura de la mañana",
      comparisonLine: null,
    });
  });

  test("a day with no reading is missing and a neighbouring day is not used", () => {
    const report = reportPastDay(
      [morningReading("2026-11-07", 400), morningReading("2026-11-09", 365)],
      "2026-11-08",
    );

    expect(PAST_DAY_MISSING_TEXT).toBe("Sin dato para ese día");
    expect(PAST_DAY_RANGE_HINT).toBe("Solo se puede elegir hasta 30 días atrás");
    expect(report).toEqual({ kind: "missing" });
  });

  test("two readings on the picked day use the later one and do not blend them", () => {
    const earlier = morningReading("2026-11-08", 100);
    const later = {
      ...morningReading("2026-11-08", 200),
      observedAtUtc: "2026-11-08T15:00:00.000Z",
    };
    const report = reportPastDay(
      [morningReading("2026-11-07", 200), earlier, later, morningReading("2026-11-09", 200)],
      "2026-11-08",
    );

    expect(report).toEqual({
      kind: "reading",
      headline: `2,00${NBSP}m`,
      dateLine: "domingo 08/11/2026 · lectura de la mañana",
      comparisonLine: "igual que el 07/11",
    });
  });

  test("formats the heading, status chip and live announcement for a past day", () => {
    expect(pastDayHeading("2026-11-11")).toBe("miércoles 11/11/2026");
    expect(pastDayChipText("2026-11-11")).toBe("Viendo un día pasado · 11/11/2026");
    expect(pastDayLiveText("2026-11-11")).toBe("Viendo el miércoles 11/11/2026");
  });
});

function morningReading(calendarDate: string, centimeters: number): SeriesReading {
  return {
    centimeters,
    calendarDate,
    observedAtUtc: `${calendarDate}T03:00:00.000Z`,
  };
}
