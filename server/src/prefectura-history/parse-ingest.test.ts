import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import {
  PREFECTURA_STATION_ALLOWLIST,
  PREFECTURA_STATIONS_MAX_ROWS,
  STORED_HEIGHT_MAX_METERS,
} from "../constants.js";
import { PrefecturaParseError } from "../errors.js";
import { buildHtmlDocument, loadPrefecturaAlturasFixture } from "../test/builders.js";
import { parsePrefecturaIngestHtml } from "./parse-ingest.js";

const FIXTURE_NOW = new Date("2026-11-11T15:00:00.000Z");

type IngestRowOverrides = {
  port?: string;
  river?: string;
  height?: string;
  variation?: string;
  period?: string;
  dateTime?: string;
  estado?: string;
  prevHeight?: string;
  prevDateTime?: string;
  alert?: string;
  evacuation?: string;
  stationId?: string;
};

function buildIngestRowHtml(overrides: IngestRowOverrides = {}): string {
  const port = overrides.port ?? "PASO DE LA PATRIA";
  const river = overrides.river ?? "PARANA";
  const height = overrides.height ?? "3.50";
  const variation = overrides.variation ?? "0.10";
  const period = overrides.period ?? "12";
  const dateTime = overrides.dateTime ?? "<b>11/NOV/26 - 1200</b>";
  const estado = overrides.estado ?? "CRECE";
  const prevHeight = overrides.prevHeight ?? "3.40";
  const prevDateTime = overrides.prevDateTime ?? "11/NOV/26 - 0000";
  const alert = overrides.alert ?? "6.50";
  const evacuation = overrides.evacuation ?? "7.00";
  const stationId = overrides.stationId ?? "120";

  return `
    <tr>
      <th data-label="Puerto:">${port}</th>
      <td data-label="Río:">${river}</td>
      <td data-label="Ultimo Registro:">${height}</td>
      <td data-label="Variacion">${variation}</td>
      <td data-label="Periodo">${period}</td>
      <td data-label="Fecha Hora:">${dateTime}</td>
      <td data-label="Estado:">${estado}</td>
      <td data-label="Registro Anterior:">${prevHeight}</td>
      <td data-label="Fecha Anterior:">${prevDateTime}</td>
      <td data-label="Alerta:">${alert}</td>
      <td data-label="Evacuación:">${evacuation}</td>
      <td><a href="/alturas/?page=historico&tiempo=7&id=${stationId}">Histórico</a></td>
    </tr>
  `;
}

describe("parsePrefecturaIngestHtml", () => {
  test("extracts all 13 allowlisted stations from fixture HTML including current and valid previous readings", () => {
    // Arrange
    const html = loadPrefecturaAlturasFixture();

    // Act
    const rows = parsePrefecturaIngestHtml(html, new Date("2026-11-11T22:00:00.000Z"));

    // Assert
    const slugs = new Set(rows.map((row) => row.stationSlug));
    for (const slug of Object.keys(PREFECTURA_STATION_ALLOWLIST)) {
      expect(slugs.has(slug)).toBe(true);
    }

    const pasoRows = rows.filter((row) => row.stationSlug === "paso-de-la-patria");
    expect(pasoRows).toHaveLength(2);

    const current = pasoRows.find((row) => row.variationM !== null);
    const previous = pasoRows.find((row) => row.variationM === null);
    expect(current).toBeDefined();
    expect(previous).toBeDefined();
    expect(previous?.trend).toBeNull();
    expect(previous?.alertLevelM).toBeNull();
    expect(previous?.evacuationLevelM).toBeNull();
  });

  test("maps Estado values to CRECE | BAJA | ESTACIONARIO | null and parses Alerta / Evacuacion", () => {
    // Arrange
    const html = buildHtmlDocument(
      [
        buildIngestRowHtml({
          port: "PASO DE LA PATRIA",
          stationId: "120",
          estado: "CRECE",
          alert: "6.50",
          evacuation: "7.00",
        }),
        buildIngestRowHtml({
          port: "CORRIENTES",
          stationId: "130",
          estado: "BAJA",
          alert: "-",
          evacuation: "7.00",
        }),
        buildIngestRowHtml({
          port: "BARRANQUERAS",
          stationId: "140",
          estado: "ESTAC.",
          alert: "6.00",
          evacuation: "-",
        }),
        buildIngestRowHtml({
          port: "GOYA",
          stationId: "170",
          estado: "ALERTA CRECE",
          alert: "5.20",
          evacuation: "5.70",
        }),
        buildIngestRowHtml({
          port: "PARANA",
          stationId: "230",
          estado: "EVACUACION BAJA",
          alert: "4.70",
          evacuation: "5.00",
        }),
        buildIngestRowHtml({
          port: "ROSARIO",
          stationId: "280",
          estado: "S/E.",
          alert: "-",
          evacuation: "-",
        }),
      ].join(""),
    );

    // Act
    const rows = parsePrefecturaIngestHtml(html, FIXTURE_NOW);

    // Assert
    const currentBySlug = new Map(
      rows
        .filter((row) => row.observedAtIso === "2026-11-11T12:00:00-03:00")
        .map((row) => [row.stationSlug, row]),
    );
    expect(currentBySlug.get("paso-de-la-patria")?.trend).toBe("CRECE");
    expect(currentBySlug.get("paso-de-la-patria")?.alertLevelM).toBe(6.5);
    expect(currentBySlug.get("paso-de-la-patria")?.evacuationLevelM).toBe(7);

    expect(currentBySlug.get("corrientes")?.trend).toBe("BAJA");
    expect(currentBySlug.get("corrientes")?.alertLevelM).toBeNull();
    expect(currentBySlug.get("corrientes")?.evacuationLevelM).toBe(7);

    expect(currentBySlug.get("barranqueras")?.trend).toBe("ESTACIONARIO");
    expect(currentBySlug.get("barranqueras")?.alertLevelM).toBe(6);
    expect(currentBySlug.get("barranqueras")?.evacuationLevelM).toBeNull();

    expect(currentBySlug.get("goya")?.trend).toBe("CRECE");
    expect(currentBySlug.get("parana")?.trend).toBe("BAJA");
    expect(currentBySlug.get("rosario")?.trend).toBeNull();
  });

  test("discards non-allowlisted stations, S/E, non-numeric heights, out-of-range heights, invalid dates, and future timestamps > 15 min", () => {
    // Arrange
    const html = buildHtmlDocument(
      [
        buildIngestRowHtml({
          port: "CAXIA (BRASIL)",
          river: "IGUAZU",
          stationId: "999",
        }),
        buildIngestRowHtml({
          port: "CORRIENTES",
          stationId: "130",
          height: "S/E",
          prevHeight: "S/E",
        }),
        buildIngestRowHtml({
          port: "BARRANQUERAS",
          stationId: "140",
          height: "abc",
          prevHeight: "-2.50",
        }),
        buildIngestRowHtml({
          port: "GOYA",
          stationId: "170",
          height: "15.01",
          prevHeight: "3.10",
          prevDateTime: "31/FEB/26 - 1200",
        }),
        buildIngestRowHtml({
          port: "PARANA",
          stationId: "230",
          height: "4.10",
          dateTime: "<b>11/NOV/26 - 1216</b>",
          prevHeight: "4.05",
          prevDateTime: "11/NOV/26 - 1215",
        }),
        buildIngestRowHtml({
          port: "PASO DE LA PATRIA",
          stationId: "120",
          height: "3.50",
          dateTime: "<b>11/NOV/26 - 1200</b>",
          prevHeight: "3.40",
          prevDateTime: "11/NOV/26 - 0000",
        }),
      ].join(""),
    );

    // Act
    const rows = parsePrefecturaIngestHtml(html, FIXTURE_NOW);

    // Assert
    expect(rows.some((row) => row.stationSlug === "corrientes")).toBe(false);
    expect(rows.some((row) => row.stationSlug === "barranqueras")).toBe(false);
    expect(rows.some((row) => row.stationSlug === "goya")).toBe(false);
    const paranaRows = rows.filter((row) => row.stationSlug === "parana");
    expect(paranaRows).toHaveLength(1);
    expect(paranaRows[0]?.observedAtIso).toBe("2026-11-11T12:15:00-03:00");
    expect(rows.filter((row) => row.stationSlug === "paso-de-la-patria")).toHaveLength(2);
  });

  test("a height the table does not accept is left out and the other stations are saved", () => {
    // Arrange
    const migration = readFileSync(
      new URL("../../db/migrations/0001_prefectura_readings.sql", import.meta.url),
      "utf8",
    );
    const html = buildHtmlDocument(
      [
        buildIngestRowHtml({ port: "GOYA", stationId: "170", height: "16.33", prevHeight: "S/E" }),
        buildIngestRowHtml({ port: "PASO DE LA PATRIA", stationId: "120", height: "3.50" }),
      ].join(""),
    );

    // Act
    const rows = parsePrefecturaIngestHtml(html, FIXTURE_NOW);

    // Assert
    expect(migration).toContain(`height_m <= ${STORED_HEIGHT_MAX_METERS})`);
    expect(rows.some((row) => row.stationSlug === "goya")).toBe(false);
    expect(rows.some((row) => row.stationSlug === "paso-de-la-patria")).toBe(true);
  });

  test("deduplicates identical (stationSlug, observedAtIso) keeping current reading metadata", () => {
    // Arrange
    const html = buildHtmlDocument(
      buildIngestRowHtml({
        port: "PASO DE LA PATRIA",
        stationId: "120",
        height: "3.55",
        variation: "0.05",
        dateTime: "<b>11/NOV/26 - 1200</b>",
        estado: "CRECE",
        prevHeight: "3.50",
        prevDateTime: "11/NOV/26 - 1200",
        alert: "6.50",
        evacuation: "7.00",
      }),
    );

    // Act
    const rows = parsePrefecturaIngestHtml(html, FIXTURE_NOW);

    // Assert
    expect(rows).toHaveLength(1);
    expect(rows[0]).toEqual({
      stationSlug: "paso-de-la-patria",
      prefecturaId: "120",
      observedAtIso: "2026-11-11T12:00:00-03:00",
      heightM: 3.55,
      variationM: 0.05,
      trend: "CRECE",
      alertLevelM: 6.5,
      evacuationLevelM: 7,
    });
  });

  test("fails closed with PrefecturaParseError on unrecognized HTML, > 500 rows, or 0 valid allowlisted stations", () => {
    // Arrange
    const unrecognizedHtml = "<html><body><div>nothing here</div></body></html>";
    const tooManyRowsHtml = buildHtmlDocument(
      Array.from({ length: PREFECTURA_STATIONS_MAX_ROWS + 1 }, () =>
        buildIngestRowHtml({ port: "OTRO", river: "PARANA", stationId: "999" }),
      ).join(""),
    );
    const zeroValidHtml = buildHtmlDocument(
      buildIngestRowHtml({
        port: "PASO DE LA PATRIA",
        stationId: "120",
        height: "S/E",
        prevHeight: "S/E",
      }),
    );

    // Act & Assert
    expect(() => parsePrefecturaIngestHtml(unrecognizedHtml, FIXTURE_NOW)).toThrow(
      PrefecturaParseError,
    );
    expect(() => parsePrefecturaIngestHtml(tooManyRowsHtml, FIXTURE_NOW)).toThrow(
      PrefecturaParseError,
    );
    expect(() => parsePrefecturaIngestHtml(zeroValidHtml, FIXTURE_NOW)).toThrow(
      PrefecturaParseError,
    );
  });
});
