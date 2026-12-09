import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import {
  PREFECTURA_MONTH_MAP,
  PREFECTURA_STATION_ALLOWLIST,
  PREFECTURA_STATIONS_MAX_ROWS,
  SOURCE_ATTRIBUTION,
} from "./constants.js";
import { PrefecturaParseError } from "./errors.js";
import {
  parsePrefecturaHtml,
  parsePrefecturaPasoDailyReading,
  parsePrefecturaStationsHtml,
} from "./parse-prefectura.js";
import {
  buildHtmlDocument,
  buildPasoRowHtml,
  buildStationRowHtml,
  loadPrefecturaAlturasFixture,
} from "./test/builders.js";

describe("parsePrefecturaHtml", () => {
  test("parses the real Paso de la Patria HTML fixture into height_m, observed_at_art, and source", () => {
    // Arrange
    const fixtureDir = fileURLToPath(new URL("./fixtures", import.meta.url));
    const fixtureHtml = readFileSync(join(fixtureDir, "paso-ok.html"), "utf-8");

    // Act
    const result = parsePrefecturaHtml(fixtureHtml);

    // Assert
    expect(result).toEqual({
      height_m: 7.09,
      observed_at_art: "2026-11-09T14:00:00-03:00",
      source: SOURCE_ATTRIBUTION,
    });
  });

  test("parses all 12 Spanish month abbreviations (ENE through DIC)", () => {
    // Arrange
    const months = [
      { code: "ENE", num: "01" },
      { code: "FEB", num: "02" },
      { code: "MAR", num: "03" },
      { code: "ABR", num: "04" },
      { code: "MAY", num: "05" },
      { code: "JUN", num: "06" },
      { code: "JUL", num: "07" },
      { code: "AGO", num: "08" },
      { code: "SEP", num: "09" },
      { code: "OCT", num: "10" },
      { code: "NOV", num: "11" },
      { code: "DIC", num: "12" },
    ];

    for (const { code, num } of months) {
      const html = buildHtmlDocument(buildPasoRowHtml({ dateTime: `15/${code}/26 - 1000` }));

      // Act
      const result = parsePrefecturaHtml(html);

      // Assert
      expect(result.observed_at_art).toBe(`2026-${num}-15T10:00:00-03:00`);
    }
  });

  test("parses English month abbreviations (JAN, APR, AUG, DEC)", () => {
    // Arrange
    const cases = [
      { dateTime: "01/DEC/26 - 1200", expected: "2026-12-01T12:00:00-03:00" },
      { dateTime: "09/DEC/26 - 1400", expected: "2026-12-09T14:00:00-03:00" },
      { dateTime: "15/JAN/26 - 1000", expected: "2026-01-15T10:00:00-03:00" },
      { dateTime: "10/APR/26 - 0830", expected: "2026-04-10T08:30:00-03:00" },
      { dateTime: "20/AUG/26 - 1845", expected: "2026-08-20T18:45:00-03:00" },
    ];

    for (const { dateTime, expected } of cases) {
      const html = buildHtmlDocument(buildPasoRowHtml({ dateTime }));

      // Act
      const result = parsePrefecturaHtml(html);

      // Assert
      expect(result.observed_at_art).toBe(expected);
    }
  });

  test("rejects HTML when the Paso de la Patria row is missing", () => {
    // Arrange
    const missingRowHtml = buildHtmlDocument(
      `<tr><th data-label="Puerto:">CORRIENTES</th><td data-label="Río:">PARANA</td></tr>`,
    );

    // Act & Assert
    expect(() => parsePrefecturaHtml(missingRowHtml)).toThrow(PrefecturaParseError);
  });

  test("rejects HTML when duplicate Paso de la Patria rows exist", () => {
    // Arrange
    const duplicateRowHtml = buildHtmlDocument(buildPasoRowHtml() + buildPasoRowHtml());

    // Act & Assert
    expect(() => parsePrefecturaHtml(duplicateRowHtml)).toThrow(PrefecturaParseError);
  });

  test("rejects row when station id 120 link or PARANA river label is missing", () => {
    // Arrange
    const wrongStationHtml = buildHtmlDocument(buildPasoRowHtml({ stationId: "999" }));
    const wrongRiverHtml = buildHtmlDocument(buildPasoRowHtml({ river: "URUGUAY" }));

    // Act & Assert
    expect(() => parsePrefecturaHtml(wrongStationHtml)).toThrow(PrefecturaParseError);
    expect(() => parsePrefecturaHtml(wrongRiverHtml)).toThrow(PrefecturaParseError);
  });

  test("rejects non-decimal height values or heights out of bounds", () => {
    // Arrange
    const invalidHeights = ["1 Mts", "7,09", "S/D", "", "-", "-2.01", "15.01", "99.5"];

    for (const height of invalidHeights) {
      const html = buildHtmlDocument(buildPasoRowHtml({ height }));

      // Act & Assert
      expect(() => parsePrefecturaHtml(html)).toThrow(PrefecturaParseError);
    }
  });

  test("rejects malformed or impossible dates and times", () => {
    // Arrange
    const invalidDateTimes = [
      "09/XYZ/26 - 1400", // Unknown 3-letter uppercase month
      "01/dec/26 - 1200", // Lowercase month rejected by uppercase-only regex
      "15/jan/26 - 1000", // Lowercase month rejected by uppercase-only regex
      "31/APR/26 - 1200", // April has 30 days
      "31/NOV/26 - 1400", // November has 30 days
      "29/FEB/25 - 1400", // 2025 is not a leap year
      "09/NOV/26 - 2500", // Invalid hour 25
      "09/NOV/26 - 1460", // Invalid minute 60
      "09/NOV/26", // Missing time part
      "not a date",
    ];

    for (const dateTime of invalidDateTimes) {
      const html = buildHtmlDocument(buildPasoRowHtml({ dateTime }));

      // Act & Assert
      expect(() => parsePrefecturaHtml(html)).toThrow(PrefecturaParseError);
    }
  });

  test("rejects lowercase and mixed-case month tokens while accepting uppercase English and Spanish tokens", () => {
    // Arrange
    const rejected = [
      "01/dec/26 - 1200",
      "15/jan/26 - 1000",
      "01/Dec/26 - 1200",
      "15/Jan/26 - 1000",
      "01/dEc/26 - 1200",
    ];
    const accepted = [
      { dateTime: "01/DEC/26 - 1200", expected: "2026-12-01T12:00:00-03:00" },
      { dateTime: "15/JAN/26 - 1000", expected: "2026-01-15T10:00:00-03:00" },
      { dateTime: "01/DIC/26 - 1200", expected: "2026-12-01T12:00:00-03:00" },
      { dateTime: "15/ENE/26 - 1000", expected: "2026-01-15T10:00:00-03:00" },
    ];

    for (const dateTime of rejected) {
      const html = buildHtmlDocument(buildPasoRowHtml({ dateTime }));

      // Act & Assert
      expect(() => parsePrefecturaHtml(html)).toThrow(PrefecturaParseError);
    }

    for (const { dateTime, expected } of accepted) {
      const html = buildHtmlDocument(buildPasoRowHtml({ dateTime }));

      // Act
      const result = parsePrefecturaHtml(html);

      // Assert
      expect(result.observed_at_art).toBe(expected);
    }
  });
});

describe("PREFECTURA_MONTH_MAP policy", () => {
  test("every key is a 3-letter uppercase token", () => {
    // Arrange
    const keys = Object.keys(PREFECTURA_MONTH_MAP);

    // Act & Assert
    expect(keys.length).toBeGreaterThan(0);
    for (const key of keys) {
      expect(key).toMatch(/^[A-Z]{3}$/);
    }
  });
});

describe("parsePrefecturaStationsHtml", () => {
  test("parses the real 91-row HTML fixture and returns all 13 allowlisted cities with exact values", () => {
    // Arrange
    const fixtureHtml = loadPrefecturaAlturasFixture();

    // Act
    const result = parsePrefecturaStationsHtml(fixtureHtml);

    // Assert
    expect(result.source).toBe(SOURCE_ATTRIBUTION);
    expect(Object.keys(result.stations).sort()).toEqual([
      "barranqueras",
      "concepcion-del-uruguay",
      "concordia",
      "corrientes",
      "formosa",
      "goya",
      "gualeguaychu",
      "parana",
      "paso-de-la-patria",
      "paso-de-los-libres",
      "rosario",
      "santa-fe",
      "santo-tome",
    ]);
    expect(result.stations["paso-de-la-patria"]).toEqual({
      height_m: 6.98,
      observed_at_art: "2026-11-11T18:00:00-03:00",
      prefectura_id: "120",
      variation_m: 0,
      period_h: 2,
    });
    expect(result.stations.corrientes).toEqual({
      height_m: 6.82,
      observed_at_art: "2026-11-11T18:00:00-03:00",
      prefectura_id: "130",
      variation_m: 0,
      period_h: 2,
    });
    expect(result.stations.barranqueras).toEqual({
      height_m: 6.68,
      observed_at_art: "2026-11-11T18:00:00-03:00",
      prefectura_id: "140",
      variation_m: -0.01,
      period_h: 2,
    });
    expect(result.stations.goya).toEqual({
      height_m: 5.92,
      observed_at_art: "2026-11-11T18:00:00-03:00",
      prefectura_id: "170",
      variation_m: 0,
      period_h: 2,
    });
    expect(result.stations.parana).toEqual({
      height_m: 5.43,
      observed_at_art: "2026-11-11T18:00:00-03:00",
      prefectura_id: "230",
      variation_m: 0,
      period_h: 2,
    });
    expect(result.stations["santa-fe"]).toEqual({
      height_m: 5.33,
      observed_at_art: "2026-11-11T18:00:00-03:00",
      prefectura_id: "240",
      variation_m: 0,
      period_h: 2,
    });
    expect(result.stations.rosario).toEqual({
      height_m: 4.47,
      observed_at_art: "2026-11-11T12:00:00-03:00",
      prefectura_id: "280",
      variation_m: 0.07,
      period_h: 12,
    });
    expect(result.stations.formosa).toEqual({
      height_m: 5.13,
      observed_at_art: "2026-11-11T12:00:00-03:00",
      prefectura_id: "510",
      variation_m: -0.03,
      period_h: 12,
    });
    expect(result.stations["santo-tome"]).toEqual({
      height_m: 10.88,
      observed_at_art: "2026-11-11T12:00:00-03:00",
      prefectura_id: "570",
      variation_m: -0.14,
      period_h: 12,
    });
    expect(result.stations["paso-de-los-libres"]).toEqual({
      height_m: 7.74,
      observed_at_art: "2026-11-11T18:00:00-03:00",
      prefectura_id: "610",
      variation_m: 0.01,
      period_h: 2,
    });
    expect(result.stations.concordia).toEqual({
      height_m: 8.6,
      observed_at_art: "2026-11-11T12:00:00-03:00",
      prefectura_id: "700",
      variation_m: 0.08,
      period_h: 12,
    });
    expect(result.stations["concepcion-del-uruguay"]).toEqual({
      height_m: 3.7,
      observed_at_art: "2026-11-11T12:00:00-03:00",
      prefectura_id: "720",
      variation_m: 0.06,
      period_h: 12,
    });
    expect(result.stations.gualeguaychu).toEqual({
      height_m: 1.92,
      observed_at_art: "2026-11-11T00:00:00-03:00",
      prefectura_id: "740",
      variation_m: -0.04,
      period_h: 12,
    });
  });

  test("disambiguates 740 vs 750: selects GUALEGUAYCHU 740 and ignores BOCA GUALEGUAYCHU 750", () => {
    // Arrange
    const fixtureHtml = loadPrefecturaAlturasFixture();

    // Act
    const result = parsePrefecturaStationsHtml(fixtureHtml);

    // Assert
    expect(result.stations.gualeguaychu).toEqual({
      height_m: 1.92,
      observed_at_art: "2026-11-11T00:00:00-03:00",
      prefectura_id: "740",
      variation_m: -0.04,
      period_h: 12,
    });
    expect(Object.values(result.stations).some((s) => s.prefectura_id === "750")).toBe(false);
  });

  test("response keys come only from the allowlist and never leak extra upstream stations", () => {
    // Arrange
    const fixtureHtml = loadPrefecturaAlturasFixture();

    // Act
    const result = parsePrefecturaStationsHtml(fixtureHtml);

    // Assert
    const allowlistedSlugs = Object.keys(PREFECTURA_STATION_ALLOWLIST);
    for (const slug of Object.keys(result.stations)) {
      expect(allowlistedSlugs).toContain(slug);
    }
    expect(Object.keys(result.stations).length).toBeLessThanOrEqual(allowlistedSlugs.length);
  });

  test("omits station when an allowlist entry matches more than one row", () => {
    // Arrange
    const pasoRow = buildStationRowHtml({
      port: "PASO DE LA PATRIA",
      river: "PARANA",
      stationId: "120",
      height: "7.09",
    });
    const corrientesRow1 = buildStationRowHtml({
      port: "CORRIENTES",
      river: "PARANA",
      stationId: "130",
      height: "6.80",
    });
    const corrientesRow2 = buildStationRowHtml({
      port: "CORRIENTES",
      river: "PARANA",
      stationId: "130",
      height: "6.85",
    });
    const html = buildHtmlDocument(pasoRow + corrientesRow1 + corrientesRow2);

    // Act
    const result = parsePrefecturaStationsHtml(html);

    // Assert
    expect(result.stations["paso-de-la-patria"]).toBeDefined();
    expect(result.stations.corrientes).toBeUndefined();
  });

  test("omits station when matched row has invalid height or S/E while parsing remaining valid stations", () => {
    // Arrange
    const validRow = buildStationRowHtml({
      port: "PASO DE LA PATRIA",
      river: "PARANA",
      stationId: "120",
      height: "7.09",
    });
    const seRow = buildStationRowHtml({
      port: "CORRIENTES",
      river: "PARANA",
      stationId: "130",
      height: "S/E",
    });
    const outOfRangeRow = buildStationRowHtml({
      port: "ROSARIO",
      river: "PARANA",
      stationId: "280",
      height: "19.00",
    });
    const badDateRow = buildStationRowHtml({
      port: "PARANA",
      river: "PARANA",
      stationId: "230",
      dateTime: "31/NOV/26 - 1200",
    });
    const html = buildHtmlDocument(validRow + seRow + outOfRangeRow + badDateRow);

    // Act
    const result = parsePrefecturaStationsHtml(html);

    // Assert
    expect(result.stations["paso-de-la-patria"]).toBeDefined();
    expect(result.stations.corrientes).toBeUndefined();
    expect(result.stations.rosario).toBeUndefined();
    expect(result.stations.parana).toBeUndefined();
  });

  test("throws PrefecturaParseError when zero valid allowlisted stations exist", () => {
    // Arrange
    const emptyHtml = buildHtmlDocument("");
    const invalidHtml = buildHtmlDocument(
      buildStationRowHtml({
        port: "CORRIENTES",
        river: "PARANA",
        stationId: "130",
        height: "S/E",
      }),
    );

    // Act & Assert
    expect(() => parsePrefecturaStationsHtml(emptyHtml)).toThrow(PrefecturaParseError);
    expect(() => parsePrefecturaStationsHtml(invalidHtml)).toThrow(PrefecturaParseError);
  });

  test("throws PrefecturaParseError when the table has more rows than the cap", () => {
    // Arrange
    const row = "<tr><td>x</td></tr>";
    const overCap = buildHtmlDocument(row.repeat(PREFECTURA_STATIONS_MAX_ROWS + 1));

    // Act & Assert
    expect(() => parsePrefecturaStationsHtml(overCap)).toThrow(PrefecturaParseError);
    expect(() => parsePrefecturaStationsHtml(overCap)).toThrow(
      `Prefectura table exceeds ${PREFECTURA_STATIONS_MAX_ROWS} rows`,
    );
  });

  test("extracts positive variation_m and period_h for CRECE rows from the real fixture", () => {
    // Arrange
    const fixtureHtml = loadPrefecturaAlturasFixture();

    // Act
    const { stations } = parsePrefecturaStationsHtml(fixtureHtml);

    // Assert
    expect(stations.rosario).toMatchObject({ variation_m: 0.07, period_h: 12 });
    expect(stations["paso-de-los-libres"]).toMatchObject({ variation_m: 0.01, period_h: 2 });
    expect(stations.concordia).toMatchObject({ variation_m: 0.08, period_h: 12 });
    expect(stations["concepcion-del-uruguay"]).toMatchObject({ variation_m: 0.06, period_h: 12 });
  });

  test("extracts negative variation_m and period_h for BAJA rows from the real fixture", () => {
    // Arrange
    const fixtureHtml = loadPrefecturaAlturasFixture();

    // Act
    const { stations } = parsePrefecturaStationsHtml(fixtureHtml);

    // Assert
    expect(stations.barranqueras).toMatchObject({ variation_m: -0.01, period_h: 2 });
    expect(stations.formosa).toMatchObject({ variation_m: -0.03, period_h: 12 });
    expect(stations["santo-tome"]).toMatchObject({ variation_m: -0.14, period_h: 12 });
    expect(stations.gualeguaychu).toMatchObject({ variation_m: -0.04, period_h: 12 });
  });

  test("extracts zero variation_m and period_h for ESTAC rows from the real fixture", () => {
    // Arrange
    const fixtureHtml = loadPrefecturaAlturasFixture();

    // Act
    const { stations } = parsePrefecturaStationsHtml(fixtureHtml);

    // Assert
    for (const slug of ["paso-de-la-patria", "corrientes", "goya", "parana", "santa-fe"]) {
      expect(stations[slug]).toMatchObject({ variation_m: 0, period_h: 2 });
    }
  });

  test("returns null trend fields when Variacion or Periodo is empty while preserving height and time", () => {
    // Arrange
    const cases = [
      { variation: "", period: "" },
      { variation: "", period: "12" },
      { variation: "0.05", period: "" },
      { variation: undefined, period: undefined },
    ];

    for (const overrides of cases) {
      const html = buildHtmlDocument(buildStationRowHtml(overrides));

      // Act
      const { stations } = parsePrefecturaStationsHtml(html);

      // Assert
      expect(stations["paso-de-la-patria"]).toEqual({
        height_m: 7.09,
        observed_at_art: "2026-11-09T14:00:00-03:00",
        prefectura_id: "120",
        variation_m: null,
        period_h: null,
      });
    }
  });

  test("returns null trend fields when Variacion is S/E, dash, or non-decimal without dropping the station", () => {
    // Arrange
    const invalidVariations = ["S/E", "-", "0,11", "abc", "0.11<script>"];

    for (const variation of invalidVariations) {
      const html = buildHtmlDocument(buildStationRowHtml({ variation, period: "12" }));

      // Act
      const { stations } = parsePrefecturaStationsHtml(html);

      // Assert
      expect(stations["paso-de-la-patria"]).toEqual({
        height_m: 7.09,
        observed_at_art: "2026-11-09T14:00:00-03:00",
        prefectura_id: "120",
        variation_m: null,
        period_h: null,
      });
    }
  });

  test("returns null trend fields when Periodo is invalid without dropping the station", () => {
    // Arrange
    const invalidPeriods = ["0", "-2", "2.5", "169", "S/E", "", "2h", "<b>2</b>"];

    for (const period of invalidPeriods) {
      const html = buildHtmlDocument(buildStationRowHtml({ variation: "0.11", period }));

      // Act
      const { stations } = parsePrefecturaStationsHtml(html);

      // Assert
      expect(stations["paso-de-la-patria"]).toEqual({
        height_m: 7.09,
        observed_at_art: "2026-11-09T14:00:00-03:00",
        prefectura_id: "120",
        variation_m: null,
        period_h: null,
      });
    }
  });

  test("returns null trend fields for out-of-bounds or >2-decimal Variacion and normalizes -0.00 to 0", () => {
    // Arrange
    const outOfBounds = ["17.01", "-17.01", "0.123"];

    for (const variation of outOfBounds) {
      const html = buildHtmlDocument(buildStationRowHtml({ variation, period: "2" }));

      // Act
      const { stations } = parsePrefecturaStationsHtml(html);

      // Assert
      expect(stations["paso-de-la-patria"]).toMatchObject({
        height_m: 7.09,
        variation_m: null,
        period_h: null,
      });
    }

    const negZeroHtml = buildHtmlDocument(buildStationRowHtml({ variation: "-0.00", period: "2" }));

    // Act
    const { stations } = parsePrefecturaStationsHtml(negZeroHtml);
    const station = stations["paso-de-la-patria"];

    // Assert
    expect(Object.is(station?.variation_m, 0)).toBe(true);
    expect(station?.period_h).toBe(2);
  });
});

describe("parsePrefecturaPasoDailyReading", () => {
  test("parses the real Paso de la Patria HTML fixture into ART calendarDate and integer centimeters", () => {
    // Arrange
    const fixtureDir = fileURLToPath(new URL("./fixtures", import.meta.url));
    const fixtureHtml = readFileSync(join(fixtureDir, "paso-ok.html"), "utf-8");

    // Act
    const result = parsePrefecturaPasoDailyReading(fixtureHtml);

    // Assert
    expect(result).toEqual({ calendarDate: "2026-11-09", centimeters: 709 });
  });

  test("parses decimal heights into exact integer centimeters without floating-point drift", () => {
    // Arrange
    const cases = [
      { height: "7.74", expectedCm: 774 },
      { height: "7.71", expectedCm: 771 },
      { height: "1.10", expectedCm: 110 },
      { height: "1.07", expectedCm: 107 },
      { height: "8.6", expectedCm: 860 },
      { height: "-0.00", expectedCm: 0 },
    ];

    for (const item of cases) {
      const html = buildHtmlDocument(
        buildPasoRowHtml({ height: item.height, dateTime: "28/OCT/26 - 0600" }),
      );

      // Act
      const result = parsePrefecturaPasoDailyReading(html);

      // Assert
      expect(result.calendarDate).toBe("2026-10-28");
      expect(Object.is(result.centimeters, item.expectedCm)).toBe(true);
    }
  });

  test("rejects out-of-range or non-decimal heights", () => {
    // Arrange
    const invalidHeights = ["19.00", "-2.01", "7,09", "S/E"];

    for (const height of invalidHeights) {
      const html = buildHtmlDocument(buildPasoRowHtml({ height }));

      // Act & Assert
      expect(() => parsePrefecturaPasoDailyReading(html)).toThrow(PrefecturaParseError);
    }
  });
});
