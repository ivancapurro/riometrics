import { describe, expect, test } from "vitest";
import { currentReading, requireCity } from "../test/builders";
import {
  INA_STATIONS_API_PATH,
  PREFECTURA_API_ORIGIN,
  STATIONS_MAP_FOOTER_TEXT,
  STATUS_ALERT_TEXT,
  STATUS_BELOW_TEXT,
  STATUS_EVACUATION_TEXT,
  UPSTREAM_NO_LEVELS_TEXT,
} from "./constants";
import { NO_CURRENT_READING } from "./current-reading";
import {
  buildStationMapItems,
  type InaStationRecord,
  inaStationsApiUrl,
  parseInaStationsPayload,
  stationsMapFooterText,
  withCityReading,
} from "./ina-stations";

const NBSP = "\u00A0";
const NOW = new Date("2026-11-28T15:00:00.000Z");

type StationOverrides = {
  slug?: string;
  name?: string;
  river?: "PARANA" | "PARAGUAY";
  lon?: number;
  lat?: number;
  levels?: { alertMeters: number; evacuationMeters: number } | null;
  latest?: { meters: number; observedAt: string } | null;
};

function stationRecordFactory(overrides: StationOverrides = {}): InaStationRecord {
  return {
    slug: overrides.slug ?? "paso-de-la-patria",
    name: overrides.name ?? "Paso de la Patria",
    river: overrides.river ?? "PARANA",
    lon: overrides.lon ?? -58.575,
    lat: overrides.lat ?? -27.316,
    levels:
      "levels" in overrides
        ? (overrides.levels ?? null)
        : { alertMeters: 6.5, evacuationMeters: 7.0 },
    latest:
      "latest" in overrides
        ? (overrides.latest ?? null)
        : { meters: 4.12, observedAt: "2026-11-28T11:00:00.000Z" },
  };
}

describe("inaStationsApiUrl", () => {
  test("builds URL from PREFECTURA_API_ORIGIN and INA_STATIONS_API_PATH", () => {
    // Arrange / Act / Assert
    expect(inaStationsApiUrl()).toBe(`${PREFECTURA_API_ORIGIN}${INA_STATIONS_API_PATH}`);
  });
});

describe("parseInaStationsPayload", () => {
  test("accepts a valid INA stations response payload", () => {
    // Arrange
    const payload = {
      source: "INA",
      stations: [stationRecordFactory()],
    };

    // Act
    const parsed = parseInaStationsPayload(payload);

    // Assert
    expect(parsed).toEqual([stationRecordFactory()]);
  });

  test("accepts optional trend values and treats invalid trend values as null", () => {
    // Arrange
    const payload = {
      source: "INA",
      stations: [
        stationRecordFactory({ slug: "posadas" }),
        { ...stationRecordFactory({ slug: "ituzaingo" }), trend: "up" },
        { ...stationRecordFactory({ slug: "itati" }), trend: "down" },
        { ...stationRecordFactory({ slug: "goya" }), trend: "steady" },
        { ...stationRecordFactory({ slug: "formosa" }), trend: null },
        { ...stationRecordFactory({ slug: "pilcomayo" }), trend: "sideways" },
      ],
    };

    // Act
    const parsed = parseInaStationsPayload(payload);

    // Assert
    expect(parsed).not.toBeNull();
    expect(parsed?.map((s) => s.trend)).toEqual([undefined, "up", "down", "steady", null, null]);
  });

  test("rejects malformed payloads or invalid station fields", () => {
    // Arrange
    const invalidPayloads: unknown[] = [
      null,
      {},
      { source: "OTHER", stations: [] },
      { source: "INA", stations: "not-an-array" },
      { source: "INA", stations: [{ slug: 123 }] },
      { source: "INA", stations: [stationRecordFactory({ lon: Number.NaN })] },
    ];

    // Act / Assert
    for (const payload of invalidPayloads) {
      expect(parseInaStationsPayload(payload)).toBeNull();
    }
  });
});

describe("buildStationMapItems", () => {
  test("assigns below, alert, and evacuation tones with inclusive threshold borders", () => {
    // Arrange
    const stations = [
      stationRecordFactory({
        slug: "posadas",
        latest: { meters: 6.49, observedAt: "2026-11-28T11:00:00.000Z" },
      }),
      stationRecordFactory({
        slug: "itati",
        latest: { meters: 6.5, observedAt: "2026-11-28T11:00:00.000Z" },
      }),
      stationRecordFactory({
        slug: "corrientes",
        latest: { meters: 7.0, observedAt: "2026-11-28T11:00:00.000Z" },
      }),
    ];

    // Act
    const items = buildStationMapItems({ stations, currentCitySlug: "rosario", now: NOW });

    // Assert
    expect(items[0]?.tone).toBe("below");
    expect(items[0]?.statusLabel).toBe(STATUS_BELOW_TEXT);
    expect(items[1]?.tone).toBe("alert");
    expect(items[1]?.statusLabel).toBe(STATUS_ALERT_TEXT);
    expect(items[2]?.tone).toBe("evacuation");
    expect(items[2]?.statusLabel).toBe(STATUS_EVACUATION_TEXT);
  });

  test("assigns stale tone when reading age exceeds STALE_READING_AFTER_HOURS even if above alert", () => {
    // Arrange: 41 hours before NOW (2026-11-28T15:00:00Z -> 2026-11-26T22:00:00Z)
    const stations = [
      stationRecordFactory({
        latest: { meters: 8.5, observedAt: "2026-11-26T22:00:00.000Z" },
      }),
    ];

    // Act
    const [item] = buildStationMapItems({ stations, currentCitySlug: "rosario", now: NOW });

    // Assert
    expect(item?.tone).toBe("stale");
  });

  test("assigns nodata tone with 'Sin dato' (never 0) and null timeText when latest is null", () => {
    // Arrange
    const stations = [stationRecordFactory({ latest: null })];

    // Act
    const [item] = buildStationMapItems({ stations, currentCitySlug: "rosario", now: NOW });

    // Assert
    expect(item?.tone).toBe("nodata");
    expect(item?.heightText).toBe("Sin dato");
    expect(item?.timeText).toBeNull();
  });

  test("assigns nolevels tone with UPSTREAM_NO_LEVELS_TEXT when fresh reading has levels: null", () => {
    // Arrange
    const stations = [stationRecordFactory({ levels: null })];

    // Act
    const [item] = buildStationMapItems({ stations, currentCitySlug: "rosario", now: NOW });

    // Assert
    expect(item?.tone).toBe("nolevels");
    expect(item?.statusLabel).toBe(UPSTREAM_NO_LEVELS_TEXT);
  });

  test("formats height with formatHeightMeters and time in ART (omitting 00:00 clock)", () => {
    // Arrange: 2026-11-28T11:00:00Z = 28/11 08:00 ART; 2026-11-28T03:00:00Z = 28/11 00:00 ART
    const stations = [
      stationRecordFactory({
        slug: "posadas",
        latest: { meters: 4.12, observedAt: "2026-11-28T11:00:00.000Z" },
      }),
      stationRecordFactory({
        slug: "itati",
        latest: { meters: 3.5, observedAt: "2026-11-28T03:00:00.000Z" },
      }),
    ];

    // Act
    const items = buildStationMapItems({ stations, currentCitySlug: "rosario", now: NOW });

    // Assert
    expect(items[0]?.heightText).toBe(`4,12${NBSP}m`);
    expect(items[0]?.timeText).toBe("28/11 08:00");
    expect(items[1]?.heightText).toBe(`3,50${NBSP}m`);
    expect(items[1]?.timeText).toBe("28/11");
  });

  test("highlights only the station matching currentCitySlug", () => {
    // Arrange
    const stations = [
      stationRecordFactory({ slug: "posadas" }),
      stationRecordFactory({ slug: "corrientes" }),
    ];

    // Act
    const corrientesItems = buildStationMapItems({
      stations,
      currentCitySlug: "corrientes",
      now: NOW,
    });
    const rosarioItems = buildStationMapItems({ stations, currentCitySlug: "rosario", now: NOW });

    // Assert
    expect(corrientesItems.map((i) => i.highlighted)).toEqual([false, true]);
    expect(rosarioItems.map((i) => i.highlighted)).toEqual([false, false]);
  });

  test("exposes trend on StationMapItem and preserves undefined vs null including nodata stations", () => {
    // Arrange
    const stations: InaStationRecord[] = [
      stationRecordFactory({ slug: "posadas" }),
      { ...stationRecordFactory({ slug: "ituzaingo" }), trend: "up" },
      { ...stationRecordFactory({ slug: "itati" }), trend: "down" },
      { ...stationRecordFactory({ slug: "goya" }), trend: "steady" },
      { ...stationRecordFactory({ slug: "formosa" }), trend: null },
      stationRecordFactory({ slug: "pilcomayo", latest: null }),
      { ...stationRecordFactory({ slug: "bella-vista", latest: null }), trend: null },
    ];

    // Act
    const items = buildStationMapItems({ stations, currentCitySlug: "rosario", now: NOW });

    // Assert
    expect(items.map((i) => i.trend)).toEqual([
      undefined,
      "up",
      "down",
      "steady",
      null,
      undefined,
      null,
    ]);
  });
});

describe("the page's current reading on the map", () => {
  const paso = requireCity("paso-de-la-patria");
  const current = currentReading({
    source: "prefectura",
    centimeters: 861,
    calendarDate: "2026-11-28",
    observedAtUtc: "2026-11-28T14:00:00.000Z",
  });
  const itati = stationRecordFactory({
    slug: "itati",
    latest: { meters: 7.8, observedAt: "2026-11-28T11:00:00.000Z" },
  });
  const pasoStation = stationRecordFactory({
    slug: paso.slug,
    latest: { meters: 8.58, observedAt: "2026-11-28T03:00:00.000Z" },
  });

  test("replaces the height and time of the page's city and leaves the other stations", () => {
    const stations = withCityReading({
      stations: [itati, pasoStation],
      citySlug: paso.slug,
      current,
    });
    const items = buildStationMapItems({ stations, currentCitySlug: paso.slug, now: NOW });

    expect(items[0]?.heightText).toBe(`7,80${NBSP}m`);
    expect(items[1]?.heightText).toBe(`8,61${NBSP}m`);
    expect(items[1]?.timeText).toBe("28/11 11:00");
    expect(items[0]?.sourceLabel).toBe("INA");
    expect(items[1]?.sourceLabel).toBe("Prefectura Naval");
  });

  test("keeps the INA stations while there is no current reading", () => {
    const stations = [itati, pasoStation];

    expect(withCityReading({ stations, citySlug: paso.slug, current: NO_CURRENT_READING })).toBe(
      stations,
    );
  });

  test("the footer names Prefectura only when a station shows its reading", () => {
    const inaCurrent = currentReading({ source: "ina" });

    expect(stationsMapFooterText({ stations: [itati, pasoStation], city: paso, current })).toBe(
      `${STATIONS_MAP_FOOTER_TEXT} Paso de la Patria: Prefectura Naval Argentina.`,
    );
    expect(stationsMapFooterText({ stations: [itati], city: paso, current })).toBe(
      STATIONS_MAP_FOOTER_TEXT,
    );
    expect(
      stationsMapFooterText({ stations: [pasoStation], city: paso, current: inaCurrent }),
    ).toBe(STATIONS_MAP_FOOTER_TEXT);
  });
});
