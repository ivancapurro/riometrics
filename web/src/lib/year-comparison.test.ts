import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

import { rawObservation, rawSeries, requireCity } from "../test/builders";
import { type AnnualPeakCatalog, annualPeaksFor, peakRanking } from "./annual-peaks";
import { seriesDayUrl, seriesObservationsUrl } from "./ina-urls";
import { loadYearComparison, runYearComparison } from "./load-year-comparison";
import type { FetchLike, SeriesReading } from "./types";
import {
  COMPARISON_YEARS,
  comparisonAnchor,
  comparisonDay,
  comparisonRowFor,
  readingOnDate,
} from "./year-comparison";
import {
  COMPARISON_TITLE,
  COMPARISON_UNAVAILABLE_TEXT,
  comparisonHeading,
  formatComparisonLine,
  formatLastReadingNotice,
  INCOMPLETE_YEAR_NOTE,
  MISSING_DAY_TEXT,
  PREFECTURA_PEAK_NOTE,
  peakDataNotes,
  peaksTitle,
  scaleZeroNote,
} from "./year-comparison-copy";

const NBSP = "\u00A0";
const PASO = requireCity("paso-de-la-patria");
const NOW = new Date("2026-11-09T15:00:00.000Z");
const LEAP_DAY = new Date("2024-02-29T15:00:00.000Z");
const ANCHOR = "2026-11-09";
const HEIGHT_LINE = `28/10/1998: 5,00${NBSP}m`;
const MISSING_LINE = "28/10/2014: sin dato";
const LAST_READING_NOTICE = "Sin lectura de hoy: comparamos el 07/11, la última lectura del INA.";
const BANNED_FLOOD_WORDS = /récord|máximo histórico|la mayor|superó/i;
const PEAKS_TITLE_LEAD = "Picos anuales del INA (Inst. Nacional del Agua) en Paso de la Patria";
const COMPARISON_SOURCES = [
  "../components/river-comparison.tsx",
  "./year-comparison-copy.ts",
  "./year-comparison.ts",
  "./load-year-comparison.ts",
  "./annual-peaks.ts",
];

describe("comparison copy", () => {
  test("the approved texts stay exact", () => {
    expect(COMPARISON_TITLE).toBe("Hoy contra otros años");
    expect(scaleZeroNote(PASO, 1956)).toBe(
      "No está confirmado que el cero de la escala de Paso de la Patria sea el mismo desde 1956. Las alturas de años viejos pueden no ser comparables con las de hoy.",
    );
    expect(MISSING_DAY_TEXT).toBe("sin dato");
    expect(COMPARISON_UNAVAILABLE_TEXT).toBe("Sin dato del INA");
    expect(INCOMPLETE_YEAR_NOTE).toBe("año incompleto: el pico real pudo ser mayor");
    expect(formatComparisonLine("28/10/1998", { kind: "height", centimeters: 500 })).toBe(
      HEIGHT_LINE,
    );
    expect(formatComparisonLine("28/10/2014", { kind: "missing" })).toBe(MISSING_LINE);
    expect(formatLastReadingNotice("2026-11-07", "ina")).toBe(LAST_READING_NOTICE);
    expect(formatLastReadingNotice("2026-11-07", "prefectura")).toBe(
      "Sin lectura de hoy: comparamos el 07/11, la última lectura de Prefectura Naval.",
    );
    expect(PREFECTURA_PEAK_NOTE).toBe("lectura de Prefectura Naval");
  });

  test("title year equals the first shown year with current catalog", () => {
    const peaks = annualPeaksFor(PASO.slug)?.peaks ?? [];
    const ranking = peakRanking(peaks, null);
    const firstShownYear = ranking.rows[0]?.year;

    expect(firstShownYear).toEqual(expect.any(Number));
    expect(peaks.some((peak) => peak.year === firstShownYear)).toBe(true);
    expect(peaksTitle(PASO, ranking.rows)).toBe(`${PEAKS_TITLE_LEAD} (desde ${firstShownYear})`);
  });

  test("peaksTitle uses rows[0].year so a different first year changes the title", () => {
    expect(peaksTitle(PASO, [{ year: 1975 }])).toBe(`${PEAKS_TITLE_LEAD} (desde 1975)`);
  });

  test("peaksTitle omits desde when the peak list is empty", () => {
    expect(peaksTitle(PASO, [])).toBe(PEAKS_TITLE_LEAD);
  });

  test("another city gets its own name and start year", () => {
    const goya = requireCity("goya");

    expect(peaksTitle(goya, [{ year: 1905 }])).toBe(
      "Picos anuales del INA (Inst. Nacional del Agua) en Goya (desde 1905)",
    );
    expect(scaleZeroNote(goya, 1903)).toContain("la escala de Goya sea el mismo desde 1903.");
  });

  test("a catalog with nothing left out has no data notes", () => {
    expect(peakDataNotes(catalogWith({}))).toEqual([]);
  });

  test("the data notes group the missing years and name each reading left out", () => {
    const notes = peakDataNotes(
      catalogWith({
        missingYears: [1961, 1962, 1963, 1970],
        discarded: [{ date: "2014-06-27", centimeters: 910 }],
      }),
    );

    expect(notes).toEqual([
      "El INA no tiene lecturas de 1961 a 1963, 1970: esos años no están en la lista.",
      `No contamos lecturas del INA que están más de 1 m por encima del día anterior y del siguiente, porque parecen errores: 9,10${NBSP}m el 27/06/2014.`,
    ]);
    expect(notes.join(" ")).not.toMatch(BANNED_FLOOD_WORDS);
  });

  test("comparisonHeading keeps Hoy contra otros años for null or today and formats past dates", () => {
    // Arrange
    const today = "2026-10-22";

    // Act
    const forNull = comparisonHeading(null, today);
    const forToday = comparisonHeading(today, today);
    const forPast = comparisonHeading("2026-10-21", today);

    // Assert
    expect(forNull).toBe(COMPARISON_TITLE);
    expect(forToday).toBe(COMPARISON_TITLE);
    expect(forPast).toBe("El 21/10 contra otros años");
  });
});

test("the comparison modules never use the banned flood words", () => {
  const source = COMPARISON_SOURCES.map((path) => readSource(path)).join("\n");

  expect(source).not.toMatch(BANNED_FLOOD_WORDS);
});

describe("comparisonAnchor", () => {
  test("uses today's reading when it is under 34 hours old", () => {
    const today = reading(ANCHOR, 709);

    expect(comparisonAnchor([reading("2026-11-08", 700), today], NOW)).toEqual({
      kind: "today",
      reading: today,
    });
  });

  test("when today has no reading, compares the last INA reading", () => {
    const last = reading("2026-11-07", 620);

    expect(comparisonAnchor([last], NOW)).toEqual({ kind: "last-reading", reading: last });
  });

  test("a reading older than 34 hours is not treated as today's", () => {
    const stale = reading(ANCHOR, 100, "2026-11-07T15:00:00.000Z");

    expect(comparisonAnchor([stale], NOW).kind).toBe("last-reading");
  });

  test("no usable reading leaves the comparison without an anchor", () => {
    expect(comparisonAnchor([], NOW)).toEqual({ kind: "none" });
  });
});

describe("comparisonRowFor", () => {
  test("reads the same calendar day and ignores the days around it", () => {
    const found = {
      kind: "readings" as const,
      readings: [
        reading("1992-11-08", 800),
        reading("1992-11-10", 810),
        reading("1983-11-08", 100),
        reading("1983-11-09", 510),
      ],
    };

    expect(comparisonRowFor(ANCHOR, 1992, found)).toEqual({
      label: "09/11/1992",
      value: { kind: "missing" },
    });
    expect(comparisonRowFor(ANCHOR, 1983, found)).toEqual({
      label: "09/11/1983",
      value: { kind: "height", centimeters: 510 },
    });
  });

  test("keeps the later reading when the comparison day has two", () => {
    const readings = [
      reading("1983-11-09", 100, "1983-11-09T03:00:00.000Z"),
      reading("1983-11-09", 250, "1983-11-09T18:00:00.000Z"),
    ];

    expect(readingOnDate(readings, "1983-11-09")?.centimeters).toBe(250);
  });

  test("29 February in a year without that date says sin dato and does not use 28 February", () => {
    expect(comparisonDay("2024-02-29", 1983)).toBeNull();
    expect(comparisonDay("2024-02-29", 1992)).toBe("1992-02-29");
    expect(
      comparisonRowFor("2024-02-29", 1983, {
        kind: "readings",
        readings: [reading("1983-02-28", 111)],
      }),
    ).toEqual({ label: "29/02/1983", value: { kind: "missing" } });
    expect(comparisonRowFor("2024-02-29", 1983, { kind: "failed" }).value).toEqual({
      kind: "missing",
    });
  });

  test("a failed request for a real date is Sin dato del INA, not sin dato", () => {
    expect(comparisonRowFor(ANCHOR, 2014, { kind: "failed" })).toEqual({
      label: "09/11/2014",
      value: { kind: "unavailable" },
    });
  });
});

describe("loadYearComparison", () => {
  test("asks INA for one short day per comparison year and not the full series", async () => {
    const seen: string[] = [];
    const result = await loadYearComparison({
      city: PASO,
      fetch: recordingFetch(seen, {
        recentDate: ANCHOR,
        days: { "1983-11-09": dayBody("1983-11-09", "5.10") },
      }),
      now: () => NOW,
    });

    expect(result.kind).toBe("ready");
    expect(seen).toContain(seriesObservationsUrl(PASO.seriesId, NOW));
    for (const year of COMPARISON_YEARS) {
      expect(seen).toContain(seriesDayUrl(PASO.seriesId, requiredDay(ANCHOR, year)));
    }
    expect(seen.some((url) => url.includes("timestart=1956-01-01"))).toBe(false);
    if (result.kind !== "ready") {
      return;
    }
    expect(result.rows.find((row) => row.label === "09/11/1983")?.value).toEqual({
      kind: "height",
      centimeters: 510,
    });
    expect(result.rows.find((row) => row.label === "09/11/1992")?.value).toEqual({
      kind: "missing",
    });
  });

  test("a past day shows its reading taken at 06:00", async () => {
    const rows = await rowsOnDec29({
      "1983-12-28T09:00:00.000Z": "5.18",
      "1983-12-29T09:00:00.000Z": "5.25",
      "1983-12-30T09:00:00.000Z": "5.28",
    });

    expect(rows.get("29/12/1983")).toEqual({ kind: "height", centimeters: 525 });
  });

  test("a past day with several readings shows the last one of that ART day", async () => {
    const rows = await rowsOnDec29({
      "2014-12-29T03:00:00.000Z": "3.34",
      "2014-12-30T02:59:00.000Z": "3.36",
      "2014-12-30T03:00:00.000Z": "3.38",
    });

    expect(rows.get("29/12/2014")).toEqual({ kind: "height", centimeters: 336 });
  });

  test("a past day without readings says sin dato and never borrows a neighbour", async () => {
    const rows = await rowsOnDec29({
      "1992-12-29T02:59:00.000Z": "5.10",
      "1992-12-30T03:00:00.000Z": "4.85",
    });

    expect(rows.get("29/12/1992")).toEqual({ kind: "missing" });
  });

  test("a past day over 15 m keeps its height", async () => {
    const rows = await rowsOnDec29({ "1983-12-29T10:00:00.000Z": "17.20" });

    expect(rows.get("29/12/1983")).toEqual({ kind: "height", centimeters: 1720 });
  });

  test("with the day of the current reading asks INA only for the past years", async () => {
    const seen: string[] = [];

    const result = await loadYearComparison({
      city: PASO,
      currentDate: ANCHOR,
      fetch: recordingFetch(seen, {
        recentDate: ANCHOR,
        days: { "1983-11-09": dayBody("1983-11-09", "5.10") },
      }),
      now: () => NOW,
    });

    expect(seen).toHaveLength(COMPARISON_YEARS.length);
    expect(seen).not.toContain(seriesObservationsUrl(PASO.seriesId, NOW));
    expect(result).toMatchObject({
      kind: "ready",
      anchor: { kind: "current", calendarDate: ANCHOR },
      live: null,
    });
  });

  test("does not request 29 February from a year that does not have that date", async () => {
    const seen: string[] = [];
    const result = await loadYearComparison({
      city: PASO,
      fetch: recordingFetch(seen, {
        recentDate: "2024-02-29",
        days: { "1992-02-29": dayBody("1992-02-29", "4.20") },
      }),
      now: () => LEAP_DAY,
    });

    expect(seen).toContain(seriesDayUrl(PASO.seriesId, "1992-02-29"));
    expect(seen.some((url) => url.includes("1983-02-"))).toBe(false);
    if (result.kind !== "ready") {
      throw new Error("Expected a comparison");
    }
    expect(result.rows.find((row) => row.label === "29/02/1983")?.value).toEqual({
      kind: "missing",
    });
  });

  test("when one year fails, that row says Sin dato del INA and the others stay", async () => {
    const result = await loadYearComparison({
      city: PASO,
      fetch: async (url) => {
        if (new URL(url).searchParams.get("timestart")?.startsWith("1983-11-09")) {
          return new Response("no", { status: 500 });
        }
        return new Response(dayBody(ANCHOR, "7.09"), { status: 200 });
      },
      now: () => NOW,
    });

    if (result.kind !== "ready") {
      throw new Error("Expected a comparison");
    }
    expect(result.rows.find((row) => row.label === "09/11/1983")?.value).toEqual({
      kind: "unavailable",
    });
    expect(result.rows.find((row) => row.label === "09/11/1992")?.value).toEqual({
      kind: "missing",
    });
  });

  test("when the recent series fails, the comparison is unavailable and no year is requested", async () => {
    const seen: string[] = [];
    const result = await loadYearComparison({
      city: PASO,
      fetch: async (url) => {
        seen.push(url);
        throw new TypeError("offline");
      },
      now: () => NOW,
    });

    expect(result).toEqual({ kind: "unavailable" });
    expect(seen.every((url) => url === seriesObservationsUrl(PASO.seriesId, NOW))).toBe(true);
    expect(seen.some((url) => url.includes("1983-"))).toBe(false);
  });

  test("an empty recent series does not ask for the other years", async () => {
    const seen: string[] = [];
    const result = await loadYearComparison({
      city: PASO,
      fetch: async (url) => {
        seen.push(url);
        return new Response("[]", { status: 200 });
      },
      now: () => NOW,
    });

    expect(result).toEqual({ kind: "empty" });
    expect(seen).toEqual([seriesObservationsUrl(PASO.seriesId, NOW)]);
  });

  test("an aborted request reports nothing", async () => {
    const controller = new AbortController();
    controller.abort();
    let published = false;

    await runYearComparison({
      city: PASO,
      fetch: async () => new Response("[]", { status: 200 }),
      now: () => NOW,
      signal: controller.signal,
      onView: () => {
        published = true;
      },
    });

    expect(published).toBe(false);
  });

  test("with a selected past day, anchors on that day, queries that calendar date per year, and keeps today in live", async () => {
    // Arrange
    const pastDay = "2026-11-02";
    const seen: string[] = [];
    const recentBody = recentObservations([
      { date: pastDay, meters: "6.40" },
      { date: ANCHOR, meters: "7.09" },
    ]);

    // Act
    const result = await loadYearComparison({
      city: PASO,
      day: pastDay,
      fetch: recordingFetch(seen, {
        recentBody,
        days: { "1983-11-02": dayBody("1983-11-02", "5.10") },
      }),
      now: () => NOW,
    });

    // Assert
    expect(result.kind).toBe("ready");
    if (result.kind !== "ready") {
      return;
    }
    expect(result.anchor).toEqual({ kind: "today", reading: reading(pastDay, 640) });
    expect(result.live).toEqual(reading(ANCHOR, 709));
    for (const year of COMPARISON_YEARS) {
      expect(seen).toContain(seriesDayUrl(PASO.seriesId, requiredDay(pastDay, year)));
    }
    expect(result.rows.find((row) => row.label === "02/11/1983")?.value).toEqual({
      kind: "height",
      centimeters: 510,
    });
  });

  test("when the selected past day has no reading in recent series, returns missing anchor, loads comparison rows, and keeps today in live", async () => {
    // Arrange
    const pastDay = "2026-11-02";
    const seen: string[] = [];

    // Act
    const result = await loadYearComparison({
      city: PASO,
      day: pastDay,
      fetch: recordingFetch(seen, {
        recentDate: ANCHOR,
        days: { "1983-11-02": dayBody("1983-11-02", "5.10") },
      }),
      now: () => NOW,
    });

    // Assert
    expect(result.kind).toBe("ready");
    if (result.kind !== "ready") {
      return;
    }
    expect(result.anchor).toEqual({ kind: "missing", calendarDate: pastDay });
    expect(result.live).toEqual(reading(ANCHOR, 709));
    expect(seen).toContain(seriesDayUrl(PASO.seriesId, "1983-11-02"));
    expect(result.rows.find((row) => row.label === "02/11/1983")?.value).toEqual({
      kind: "height",
      centimeters: 510,
    });
  });

  test("when day equals today in ART and today has no reading yet, uses the live last-reading anchor instead of missing", async () => {
    // Arrange
    const lastReadingDate = "2026-11-07";
    const seen: string[] = [];
    const recentBody = recentObservations([{ date: lastReadingDate, meters: "6.20" }]);

    // Act
    const result = await loadYearComparison({
      city: PASO,
      day: ANCHOR,
      fetch: recordingFetch(seen, {
        recentBody,
        days: { "1983-11-07": dayBody("1983-11-07", "5.10") },
      }),
      now: () => NOW,
    });

    // Assert
    expect(result.kind).toBe("ready");
    if (result.kind !== "ready") {
      return;
    }
    expect(result.anchor).toEqual({
      kind: "last-reading",
      reading: reading(lastReadingDate, 620),
    });
    expect(result.live).toEqual(reading(lastReadingDate, 620));
    expect(seen).toContain(seriesDayUrl(PASO.seriesId, "1983-11-07"));
  });
});

function readSource(path: string): string {
  return readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");
}

function reading(calendarDate: string, centimeters: number, observedAtUtc?: string): SeriesReading {
  return {
    centimeters,
    calendarDate,
    observedAtUtc: observedAtUtc ?? `${calendarDate}T03:00:00.000Z`,
  };
}

function dayBody(date: string, meters: string): string {
  return rawSeries([
    rawObservation({ timestart: `${date}T03:00:00.000Z`, valorText: meters, seriesId: 18 }),
  ]);
}

function recentObservations(entries: readonly { date: string; meters: string }[]): string {
  return rawSeries(
    entries.map((entry) =>
      rawObservation({
        timestart: `${entry.date}T03:00:00.000Z`,
        valorText: entry.meters,
        seriesId: PASO.seriesId,
      }),
    ),
  );
}

function requiredDay(anchorDate: string, year: number): string {
  const day = comparisonDay(anchorDate, year);
  if (day === null) {
    throw new Error(`Missing comparison day for ${year}`);
  }
  return day;
}

async function rowsOnDec29(heights: Record<string, string>) {
  const result = await loadYearComparison({
    city: PASO,
    currentDate: "2026-12-29",
    fetch: inaRangeFetch(heights),
    now: () => new Date("2026-12-29T15:00:00.000Z"),
  });
  if (result.kind !== "ready") {
    throw new Error("Expected a comparison");
  }
  return new Map(result.rows.map((row) => [row.label, row.value]));
}

/** Answers like INA: only what was measured between the two instants. A bare date is 00:00 ART. */
function inaRangeFetch(heights: Record<string, string>): FetchLike {
  return async (url) => {
    const params = new URL(url).searchParams;
    const from = inaInstant(params.get("timestart"));
    const to = inaInstant(params.get("timeend"));
    const inRange = Object.entries(heights).filter(([timestart]) => {
      const instant = Date.parse(timestart);
      return instant >= from && instant <= to;
    });
    const rows = inRange.map(([timestart, valorText]) =>
      rawObservation({ timestart, valorText, seriesId: PASO.seriesId }),
    );
    return new Response(rawSeries(rows), { status: 200 });
  };
}

function inaInstant(value: string | null): number {
  const text = value ?? "";
  return Date.parse(text.length === 10 ? `${text}T00:00:00-03:00` : text);
}

function recordingFetch(
  seen: string[],
  input: { recentDate?: string; recentBody?: string; days: Record<string, string> },
): FetchLike {
  return async (url) => {
    seen.push(url);
    const params = new URL(url).searchParams;
    const start = params.get("timestart")?.slice(0, 10) ?? null;
    const end = params.get("timeend")?.slice(0, 10) ?? null;
    if (start !== null && start === end) {
      return new Response(input.days[start] ?? "[]", { status: 200 });
    }
    const recent = input.recentBody ?? dayBody(input.recentDate ?? ANCHOR, "7.09");
    return new Response(recent, { status: 200 });
  };
}

function catalogWith(overrides: Partial<AnnualPeakCatalog>): AnnualPeakCatalog {
  return {
    source: "INA",
    seriesId: 18,
    fromYear: 1956,
    missingYears: [],
    discarded: [],
    peaks: [],
    ...overrides,
  };
}
