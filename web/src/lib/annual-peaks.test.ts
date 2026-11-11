import { describe, expect, test } from "vitest";

import {
  ANNUAL_PEAK_RANK_COUNT,
  type AnnualPeak,
  AnnualPeaksError,
  PASO_ANNUAL_PEAKS,
  parseAnnualPeaks,
  peakRanking,
} from "./annual-peaks";
import type { SeriesReading } from "./types";
import { formatIncompleteNote, formatPeakRow, INCOMPLETE_YEAR_NOTE } from "./year-comparison-copy";

const NBSP = "\u00A0";
const BANNED_FLOOD_WORDS = /récord|máximo histórico|la mayor|superó/i;
const RANKED_YEARS = [1966, 1982, 1983, 1990, 1992, 1997, 1998, 2015, 2016, 2026];
const IN_PROGRESS_ROW = `2026 (en curso): 7,77${NBSP}m hasta el 09/11`;
const RAISED_ROW = `2026 (en curso): 9,00${NBSP}m hasta el 09/11`;
const LATER_ROW = `2026 (en curso): 7,77${NBSP}m hasta el 10/11`;

describe("the Paso de la Patria peak catalog", () => {
  test("1983, 1992 and 1998 match the INA control peaks", () => {
    expect(peakOf(1983)).toMatchObject({ centimeters: 954, date: "1983-06-21" });
    expect(peakOf(1992)).toMatchObject({ centimeters: 890, date: "1992-06-07" });
    expect(peakOf(1998)).toMatchObject({ centimeters: 869, date: "1998-05-04" });
    expect(formatPeakRow(peakOf(1983))).toBe(`1983: 9,54${NBSP}m (21/06)`);
    expect(formatPeakRow(peakOf(1992))).toBe(`1992: 8,90${NBSP}m (07/06)`);
    expect(formatPeakRow(peakOf(1998))).toBe(`1998: 8,69${NBSP}m (04/05)`);
  });

  test("names INA series 18 as the source and starts in 1956", () => {
    expect(PASO_ANNUAL_PEAKS.seriesId).toBe(18);
    expect(PASO_ANNUAL_PEAKS.fromYear).toBe(1956);
    expect(PASO_ANNUAL_PEAKS.source).toContain(
      "https://alerta.ina.gob.ar/a5/obs/puntual/series/18/observaciones",
    );
    expect(PASO_ANNUAL_PEAKS.source).toContain("Paso de la Patria");
    expect(PASO_ANNUAL_PEAKS.peaks.every((peak) => peak.year >= 1956)).toBe(true);
    expect(PASO_ANNUAL_PEAKS.peaks[0]?.year).toBe(1956);
  });

  test("1956 and 1987 are the incomplete years and say the peak may have been higher", () => {
    const incomplete = PASO_ANNUAL_PEAKS.peaks
      .filter((peak) => peak.incomplete)
      .map((peak) => peak.year);

    expect(incomplete).toEqual([1956, 1987]);
    expect(formatIncompleteNote(peakOf(1956))).toBe(INCOMPLETE_YEAR_NOTE);
    expect(formatIncompleteNote(peakOf(1987))).toBe(INCOMPLETE_YEAR_NOTE);
    expect(formatIncompleteNote(peakOf(1983))).toBeNull();
  });

  test("a catalog without an in-progress year is refused", () => {
    const closed = {
      year: 1983,
      centimeters: 954,
      date: "1983-06-21",
      incomplete: false,
      inProgress: false,
      throughDate: null,
    };

    expect(() =>
      parseAnnualPeaks({ source: "INA", seriesId: 18, fromYear: 1956, peaks: [closed] }),
    ).toThrow(AnnualPeaksError);
  });
});

describe("peakRanking", () => {
  test("lists the ten highest peaks ordered by year ascending and marks 2026 as in progress", () => {
    const ranking = peakRanking(PASO_ANNUAL_PEAKS.peaks, null);

    expect(ranking.rows.map((peak) => peak.year)).toEqual(RANKED_YEARS);
    expect(ranking.rows).toHaveLength(ANNUAL_PEAK_RANK_COUNT);
    expect(ranking.inProgressNote).toBeNull();
    expect(formatPeakRow(peakIn(ranking.rows, 2026))).toBe(IN_PROGRESS_ROW);
    expect(ranking.rows.map(formatPeakRow).join("\n")).not.toMatch(BANNED_FLOOD_WORDS);
  });

  test("a live height above a ranked peak keeps 2026 with the raised height and orders rows by year ascending", () => {
    const ranking = peakRanking(PASO_ANNUAL_PEAKS.peaks, reading("2026-11-09", 900));

    expect(ranking.rows.map((peak) => peak.year)).toEqual(RANKED_YEARS);
    expect(ranking.rows[ranking.rows.length - 1]?.year).toBe(2026);
    expect(ranking.rows[0]?.year).toBe(1966);
    expect(formatPeakRow(peakIn(ranking.rows, 2026))).toBe(RAISED_ROW);
    expect(formatPeakRow(peakIn(ranking.rows, 2026))).not.toMatch(BANNED_FLOOD_WORDS);
  });

  test("a lower reading later in the year keeps the stored peak and moves the through date", () => {
    const ranking = peakRanking(PASO_ANNUAL_PEAKS.peaks, reading("2026-11-10", 700));

    expect(peakIn(ranking.rows, 2026).centimeters).toBe(777);
    expect(formatPeakRow(peakIn(ranking.rows, 2026))).toBe(LATER_ROW);
  });

  test("a live reading does not change the stored peaks", () => {
    const stored = peakOf(2026).centimeters;

    peakRanking(PASO_ANNUAL_PEAKS.peaks, reading("2026-11-09", 900));

    expect(peakOf(2026).centimeters).toBe(stored);
  });

  test("an in-progress year below the ten highest is still shown, after the ranking", () => {
    const peaks = [
      ...closedPeaks(),
      peakFactory({
        year: 2026,
        centimeters: 100,
        date: "2026-01-15",
        inProgress: true,
        throughDate: "2026-01-15",
      }),
    ];

    const ranking = peakRanking(peaks, null);

    expect(ranking.rows.some((peak) => peak.year === 2026)).toBe(false);
    expect(ranking.inProgressNote?.year).toBe(2026);
    expect(formatPeakRow(requiredPeak(ranking.inProgressNote))).toContain("(en curso)");
  });
});

function peakOf(year: number): AnnualPeak {
  return requiredPeak(PASO_ANNUAL_PEAKS.peaks.find((peak) => peak.year === year));
}

function peakIn(peaks: readonly AnnualPeak[], year: number): AnnualPeak {
  return requiredPeak(peaks.find((peak) => peak.year === year));
}

function requiredPeak(peak: AnnualPeak | null | undefined): AnnualPeak {
  if (peak === undefined || peak === null) {
    throw new Error("Expected a peak");
  }
  return peak;
}

function reading(calendarDate: string, centimeters: number): SeriesReading {
  return {
    centimeters,
    calendarDate,
    observedAtUtc: `${calendarDate}T03:00:00.000Z`,
  };
}

function closedPeaks(): AnnualPeak[] {
  const peaks: AnnualPeak[] = [];
  for (let index = 0; index < ANNUAL_PEAK_RANK_COUNT; index += 1) {
    peaks.push(peakFactory({ year: 1970 + index, centimeters: 900 - index }));
  }
  return peaks;
}

function peakFactory(
  overrides: Partial<AnnualPeak> & Pick<AnnualPeak, "year" | "centimeters">,
): AnnualPeak {
  return {
    date: `${overrides.year}-06-01`,
    incomplete: false,
    inProgress: false,
    throughDate: null,
    ...overrides,
  };
}
