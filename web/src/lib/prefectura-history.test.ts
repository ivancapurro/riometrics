import { describe, expect, test } from "vitest";
import { PREFECTURA_SOURCE } from "./constants";
import { PrefecturaError } from "./errors";
import { parsePrefecturaHistoryPayload, prefecturaHistoryApiUrl } from "./prefectura-history";

type RawReading = {
  observed_at_art: string;
  height_m: number;
  alert_level_m: number | null;
  evacuation_level_m: number | null;
};

type RawPayloadOverrides = {
  station?: string;
  prefectura_id?: string;
  days?: number;
  source?: string;
  readings?: RawReading[];
};

function buildPayload(overrides: RawPayloadOverrides = {}): Record<string, unknown> {
  return {
    station: overrides.station ?? "corrientes",
    prefectura_id: overrides.prefectura_id ?? "130",
    days: overrides.days ?? 7,
    source: overrides.source ?? PREFECTURA_SOURCE,
    readings: overrides.readings ?? [
      {
        observed_at_art: "2026-11-11T12:00:00-03:00",
        height_m: 3.45,
        alert_level_m: 6.5,
        evacuation_level_m: 7.0,
      },
      {
        observed_at_art: "2026-11-10T12:00:00-03:00",
        height_m: 3.2,
        alert_level_m: 6.4,
        evacuation_level_m: null,
      },
    ],
  };
}

describe("prefecturaHistoryApiUrl", () => {
  test("builds /api/prefectura/history URL with station and days query parameters", () => {
    // Arrange & Act
    const defaultOriginUrl = prefecturaHistoryApiUrl({ station: "corrientes", days: 7 });
    const customOriginUrl = prefecturaHistoryApiUrl({
      station: "paso-de-la-patria",
      days: 30,
      origin: "https://example.test",
    });

    // Assert
    expect(defaultOriginUrl).toBe(
      "https://riometrics-server.vercel.app/api/prefectura/history?station=corrientes&days=7",
    );
    expect(customOriginUrl).toBe(
      "https://example.test/api/prefectura/history?station=paso-de-la-patria&days=30",
    );
  });
});

describe("parsePrefecturaHistoryPayload", () => {
  test("parses valid payload into sorted ART Date points and extracts latest non-null Prefectura levels", () => {
    // Arrange
    const payload = buildPayload({
      readings: [
        {
          observed_at_art: "2026-11-11T12:00:00-03:00",
          height_m: 3.45,
          alert_level_m: null,
          evacuation_level_m: 7.0,
        },
        {
          observed_at_art: "2026-11-10T12:00:00-03:00",
          height_m: 3.2,
          alert_level_m: 6.5,
          evacuation_level_m: 6.9,
        },
      ],
    });

    // Act
    const series = parsePrefecturaHistoryPayload({
      payload,
      citySlug: "corrientes",
      days: 7,
    });

    // Assert
    expect(series.station).toBe("corrientes");
    expect(series.days).toBe(7);
    expect(series.points).toEqual([
      {
        observedAt: new Date("2026-11-10T15:00:00.000Z"),
        centimeters: 320,
        alertCm: 650,
        evacuationCm: 690,
      },
      {
        observedAt: new Date("2026-11-11T15:00:00.000Z"),
        centimeters: 345,
        alertCm: null,
        evacuationCm: 700,
      },
    ]);
    expect(series.levels).toEqual({
      alertCm: 650,
      evacuationCm: 700,
    });
  });

  test.each([
    ["wrong source", buildPayload({ source: "Other Source" })],
    ["mismatched station", buildPayload({ station: "rosario" })],
    ["mismatched prefectura_id", buildPayload({ prefectura_id: "280" })],
    ["mismatched days", buildPayload({ days: 30 })],
    [
      "height below -2 m",
      buildPayload({
        readings: [
          {
            observed_at_art: "2026-11-11T12:00:00-03:00",
            height_m: -2.01,
            alert_level_m: null,
            evacuation_level_m: null,
          },
        ],
      }),
    ],
    [
      "height above 15 m",
      buildPayload({
        readings: [
          {
            observed_at_art: "2026-11-11T12:00:00-03:00",
            height_m: 15.01,
            alert_level_m: null,
            evacuation_level_m: null,
          },
        ],
      }),
    ],
    [
      "height with more than 2 decimals",
      buildPayload({
        readings: [
          {
            observed_at_art: "2026-11-11T12:00:00-03:00",
            height_m: 3.456,
            alert_level_m: null,
            evacuation_level_m: null,
          },
        ],
      }),
    ],
    [
      "non -03:00 timestamp",
      buildPayload({
        readings: [
          {
            observed_at_art: "2026-11-11T15:00:00Z",
            height_m: 3.45,
            alert_level_m: null,
            evacuation_level_m: null,
          },
        ],
      }),
    ],
  ])("rejects %s", (_label, payload) => {
    // Act & Assert
    expect(() =>
      parsePrefecturaHistoryPayload({
        payload,
        citySlug: "corrientes",
        days: 7,
      }),
    ).toThrow(PrefecturaError);
  });
});
