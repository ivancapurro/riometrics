import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { SOURCE_ATTRIBUTION } from "./constants.js";
import { PrefecturaParseError } from "./errors.js";
import { parsePrefecturaHtml } from "./parse-prefectura.js";

type RowOverrides = {
  port?: string;
  river?: string;
  height?: string;
  dateTime?: string;
  stationId?: string;
};

function buildPasoRowHtml(overrides: RowOverrides = {}): string {
  const port = overrides.port ?? "PASO DE LA PATRIA";
  const river = overrides.river ?? "PARANA";
  const height = overrides.height ?? "7.09";
  const dateTime = overrides.dateTime ?? "<b>09/NOV/26 - 1400</b>";
  const stationId = overrides.stationId ?? "120";

  return `
    <tr>
      <th data-label="Puerto:">${port}</th>
      <td data-label="Río:">${river}</td>
      <td data-label="Ultimo Registro:">${height}</td>
      <td data-label="Fecha Hora:">${dateTime}</td>
      <td><a href="/alturas/?page=historico&tiempo=7&id=${stationId}">Histórico</a></td>
    </tr>
  `;
}

function buildHtmlDocument(tableContent: string): string {
  return `<!DOCTYPE html><html><body><table>${tableContent}</table></body></html>`;
}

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
      "09/DEC/26 - 1400", // Non-Spanish abbreviation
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
});
