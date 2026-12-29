import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { INA_STATION_ALLOWLIST } from "./ina-stations-constants.js";
import {
  assembleInaStationsResponse,
  InaPayloadError,
  parseInaObservations,
  parseInaObservationsWithTrend,
  parseInaStationsGeoJson,
} from "./parse-ina-stations.js";

const FIXTURE_DIR = fileURLToPath(new URL("./fixtures", import.meta.url));
const NOW = new Date("2026-11-28T15:00:00.000Z");

function loadGeoJsonFixture(): string {
  return readFileSync(join(FIXTURE_DIR, "ina-estaciones.geojson"), "utf-8");
}

function loadObservationsFixture(): string {
  return readFileSync(join(FIXTURE_DIR, "ina-observaciones.json"), "utf-8");
}

type FeatureOverrides = {
  id?: unknown;
  nombre?: string;
  coordinates?: unknown;
  geometryType?: string;
  alert?: unknown;
  evacuation?: unknown;
};

function buildGeoJsonFeature(overrides: FeatureOverrides = {}): Record<string, unknown> {
  return {
    type: "Feature",
    geometry: {
      type: overrides.geometryType ?? "Point",
      coordinates: overrides.coordinates ?? [-58.575, -27.316],
    },
    properties: {
      id: overrides.id ?? 18,
      nombre: overrides.nombre ?? "Paso de la Patria",
      tabla: "alturas_prefe",
      nivel_alerta: "alert" in overrides ? overrides.alert : 6.5,
      nivel_evacuacion: "evacuation" in overrides ? overrides.evacuation : 7.0,
    },
  };
}

function buildFeatureCollection(features: readonly Record<string, unknown>[]): string {
  return JSON.stringify({ type: "FeatureCollection", features });
}

type ObservationOverrides = {
  seriesId?: unknown;
  timestart?: unknown;
  valor?: unknown;
};

function buildObservationRow(overrides: ObservationOverrides = {}): Record<string, unknown> {
  return {
    series_id: overrides.seriesId ?? 18,
    timestart: overrides.timestart ?? "2026-11-28T11:00:00.000Z",
    valor: "valor" in overrides ? overrides.valor : 4.12,
  };
}

describe("parseInaStationsGeoJson + assembleInaStationsResponse", () => {
  test("parses real-shaped fixtures in exact allowlist order with display names", () => {
    // Arrange
    const geoById = parseInaStationsGeoJson(loadGeoJsonFixture());
    const latestById = parseInaObservations(loadObservationsFixture(), NOW);

    // Act
    const response = assembleInaStationsResponse(geoById, latestById);

    // Assert
    expect(response.source).toBe("INA");
    expect(response.stations.map((s) => s.slug)).toEqual(INA_STATION_ALLOWLIST.map((s) => s.slug));
    expect(response.stations.map((s) => s.name)).toEqual([
      "Posadas",
      "Ituzaingó",
      "Itatí",
      "Paso de la Patria",
      "Corrientes",
      "Barranqueras",
      "Bella Vista",
      "Goya",
      "Formosa",
      "Pilcomayo",
    ]);
    expect(response.stations[0]).toEqual({
      slug: "posadas",
      name: "Posadas",
      river: "PARANA",
      lon: -55.896,
      lat: -27.367,
      levels: { alertMeters: 5.4, evacuationMeters: 6.1 },
      latest: { meters: 2.25, observedAt: "2026-11-28T11:00:00.000Z" },
      trend: null,
    });
    expect(response.stations[8]).toMatchObject({
      slug: "formosa",
      name: "Formosa",
      river: "PARAGUAY",
      latest: { meters: 8.45, observedAt: "2026-11-28T11:00:00.000Z" },
    });
    expect(response.stations[9]).toMatchObject({
      slug: "pilcomayo",
      name: "Pilcomayo",
      river: "PARAGUAY",
      latest: { meters: 2.9, observedAt: "2026-11-28T11:00:00.000Z" },
    });
  });

  test("filters out non-allowlisted station IDs from GeoJSON and observations", () => {
    // Arrange
    const geoById = parseInaStationsGeoJson(loadGeoJsonFixture());
    const latestById = parseInaObservations(loadObservationsFixture(), NOW);

    // Assert
    expect(geoById.has(29)).toBe(false);
    expect(geoById.has(99)).toBe(false);
    expect(latestById.has(99)).toBe(false);
  });

  test("drops stations with invalid coordinates, non-Point geometry, or coordinates outside bbox", () => {
    // Arrange
    const json = buildFeatureCollection([
      buildGeoJsonFeature({ id: 14, coordinates: [-62.1, -27.3] }),
      buildGeoJsonFeature({ id: 15, coordinates: [-52.9, -27.3] }),
      buildGeoJsonFeature({ id: 17, coordinates: [-58.2, -31.1] }),
      buildGeoJsonFeature({ id: 18, coordinates: [-58.5, -23.9] }),
      buildGeoJsonFeature({ id: 19, coordinates: [Number.NaN, -27.4] }),
      buildGeoJsonFeature({ id: 20, geometryType: "Polygon", coordinates: [-58.9, -27.4] }),
      buildGeoJsonFeature({ id: 22, coordinates: [-59.048, -28.508] }),
    ]);

    // Act
    const geoById = parseInaStationsGeoJson(json);
    const response = assembleInaStationsResponse(geoById, null);

    // Assert
    expect(response.stations.map((s) => s.slug)).toEqual(["bella-vista"]);
  });

  test("drops stations missing from GeoJSON without failing the response", () => {
    // Arrange
    const json = buildFeatureCollection([buildGeoJsonFeature({ id: 18 })]);
    const geoById = parseInaStationsGeoJson(json);

    // Act
    const response = assembleInaStationsResponse(geoById, null);

    // Assert
    expect(response.stations).toHaveLength(1);
    expect(response.stations[0]?.slug).toBe("paso-de-la-patria");
  });

  test("sets levels to null when thresholds are <= 0, alert >= evacuation, non-finite, or null", () => {
    // Arrange
    const json = buildFeatureCollection([
      buildGeoJsonFeature({ id: 14, alert: 0, evacuation: 5.0 }),
      buildGeoJsonFeature({ id: 15, alert: -1, evacuation: 4.0 }),
      buildGeoJsonFeature({ id: 17, alert: 7.0, evacuation: 7.0 }),
      buildGeoJsonFeature({ id: 18, alert: 7.5, evacuation: 7.0 }),
      buildGeoJsonFeature({ id: 19, alert: null, evacuation: 7.0 }),
      buildGeoJsonFeature({ id: 20, alert: "6.0", evacuation: 6.5 }),
      buildGeoJsonFeature({ id: 22, alert: 6.0, evacuation: 6.4 }),
    ]);

    // Act
    const geoById = parseInaStationsGeoJson(json);
    const response = assembleInaStationsResponse(geoById, null);

    // Assert
    const bySlug = new Map(response.stations.map((s) => [s.slug, s]));
    expect(bySlug.get("posadas")?.levels).toBeNull();
    expect(bySlug.get("ituzaingo")?.levels).toBeNull();
    expect(bySlug.get("itati")?.levels).toBeNull();
    expect(bySlug.get("paso-de-la-patria")?.levels).toBeNull();
    expect(bySlug.get("corrientes")?.levels).toBeNull();
    expect(bySlug.get("barranqueras")?.levels).toBeNull();
    expect(bySlug.get("bella-vista")?.levels).toEqual({
      alertMeters: 6.0,
      evacuationMeters: 6.4,
    });
  });

  test("sets latest to null for every station when latestById is null", () => {
    // Arrange
    const geoById = parseInaStationsGeoJson(loadGeoJsonFixture());

    // Act
    const response = assembleInaStationsResponse(geoById, null);

    // Assert
    expect(response.stations).toHaveLength(10);
    expect(response.stations.every((s) => s.latest === null)).toBe(true);
  });

  test("throws InaPayloadError for malformed JSON or non-FeatureCollection payloads", () => {
    // Arrange / Act / Assert
    expect(() => parseInaStationsGeoJson("{not json")).toThrow(InaPayloadError);
    expect(() => parseInaStationsGeoJson(JSON.stringify({ type: "Feature" }))).toThrow(
      InaPayloadError,
    );
    expect(() =>
      parseInaStationsGeoJson(JSON.stringify({ type: "FeatureCollection", features: "bad" })),
    ).toThrow(InaPayloadError);
  });
});

describe("parseInaObservations", () => {
  test("keeps a flood over 15 m", () => {
    const rows = [
      buildObservationRow({ seriesId: 20, valor: 16.33, timestart: "2026-11-28T15:00:00.000Z" }),
    ];

    expect(parseInaObservations(JSON.stringify(rows), NOW).get(20)?.meters).toBe(16.33);
  });

  test("ignores out-of-range, non-finite, invalid ISO, and future observations", () => {
    // Arrange
    const rows = [
      buildObservationRow({ seriesId: 14, valor: -2.01 }),
      buildObservationRow({ seriesId: 15, valor: 20.01 }),
      buildObservationRow({ seriesId: 17, valor: "4.5" }),
      buildObservationRow({ seriesId: 18, timestart: "not-a-date" }),
      buildObservationRow({ seriesId: 19, timestart: "2026-11-28T15:00:01.000Z" }),
      buildObservationRow({ seriesId: 20, valor: 3.95, timestart: "2026-11-28T15:00:00.000Z" }),
    ];

    // Act
    const latestById = parseInaObservations(JSON.stringify(rows), NOW);

    // Assert
    expect(latestById.size).toBe(1);
    expect(latestById.get(20)).toEqual({
      meters: 3.95,
      observedAt: "2026-11-28T15:00:00.000Z",
    });
  });

  test("selects the latest valid observation per series regardless of array order", () => {
    // Arrange
    const rows = [
      buildObservationRow({ seriesId: 14, timestart: "2026-11-28T12:00:00.000Z", valor: 2.5 }),
      buildObservationRow({ seriesId: 14, timestart: "2026-11-28T09:00:00.000Z", valor: 2.1 }),
      buildObservationRow({ seriesId: 14, timestart: "2026-11-28T14:00:00.000Z", valor: 99.0 }),
    ];

    // Act
    const latestById = parseInaObservations(JSON.stringify(rows), NOW);

    // Assert
    expect(latestById.get(14)).toEqual({
      meters: 2.5,
      observedAt: "2026-11-28T12:00:00.000Z",
    });
  });

  test("throws InaPayloadError when observations payload is not a JSON array", () => {
    // Arrange / Act / Assert
    expect(() => parseInaObservations("{bad", NOW)).toThrow(InaPayloadError);
    expect(() => parseInaObservations(JSON.stringify({ rows: [] }), NOW)).toThrow(InaPayloadError);
  });
});

describe("parseInaObservationsWithTrend", () => {
  test("computes up, down, and steady trends against the latest reading of the most recent previous ART day", () => {
    // Arrange
    const rows = [
      buildObservationRow({ seriesId: 14, timestart: "2026-11-26T15:00:00.000Z", valor: 9.0 }),
      buildObservationRow({ seriesId: 14, timestart: "2026-11-27T09:00:00.000Z", valor: 1.5 }),
      buildObservationRow({ seriesId: 14, timestart: "2026-11-27T21:00:00.000Z", valor: 2.0 }),
      buildObservationRow({ seriesId: 14, timestart: "2026-11-28T06:00:00.000Z", valor: 1.8 }),
      buildObservationRow({ seriesId: 14, timestart: "2026-11-28T11:00:00.000Z", valor: 2.25 }),
      buildObservationRow({ seriesId: 15, timestart: "2026-11-27T11:00:00.000Z", valor: 3.0 }),
      buildObservationRow({ seriesId: 15, timestart: "2026-11-28T11:00:00.000Z", valor: 2.85 }),
      buildObservationRow({ seriesId: 17, timestart: "2026-11-27T11:00:00.000Z", valor: 4.124 }),
      buildObservationRow({ seriesId: 17, timestart: "2026-11-28T11:00:00.000Z", valor: 4.121 }),
    ];

    // Act
    const byId = parseInaObservationsWithTrend(JSON.stringify(rows), NOW);

    // Assert
    expect(byId.get(14)?.trend).toBe("up");
    expect(byId.get(15)?.trend).toBe("down");
    expect(byId.get(17)?.trend).toBe("steady");
  });

  test("uses ART calendar date boundaries (02:59Z is previous ART day, 03:00Z is current ART day)", () => {
    // Arrange: 02:59Z = 23:59 ART on 2026-11-27; 03:00Z = 00:00 ART on 2026-11-28
    const rows = [
      buildObservationRow({ seriesId: 18, timestart: "2026-11-28T02:59:00.000Z", valor: 4.0 }),
      buildObservationRow({ seriesId: 18, timestart: "2026-11-28T03:00:00.000Z", valor: 4.1 }),
      buildObservationRow({ seriesId: 19, timestart: "2026-11-28T03:00:00.000Z", valor: 4.0 }),
      buildObservationRow({ seriesId: 19, timestart: "2026-11-28T11:00:00.000Z", valor: 4.2 }),
    ];

    // Act
    const byId = parseInaObservationsWithTrend(JSON.stringify(rows), NOW);

    // Assert
    expect(byId.get(18)?.trend).toBe("up");
    expect(byId.get(19)?.trend).toBeNull();
  });

  test("returns trend null when observations are null or only one ART day exists", () => {
    // Arrange
    const geoById = parseInaStationsGeoJson(
      buildFeatureCollection([buildGeoJsonFeature({ id: 18 })]),
    );

    // Act
    const response = assembleInaStationsResponse(geoById, null);

    // Assert
    expect(response.stations[0]?.trend).toBeNull();
  });
});
