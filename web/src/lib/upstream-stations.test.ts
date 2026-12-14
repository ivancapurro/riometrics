import { describe, expect, test } from "vitest";
import { CITIES, PREFECTURA_SOURCE, UPSTREAM_SOURCE_LINE } from "./constants";
import {
  parseUpstreamGauges,
  upstreamMeta,
  upstreamStationSlugs,
  upstreamStationsFor,
} from "./upstream-stations";

const NBSP = "\u00A0";
const NOON_ART = new Date("2026-11-11T15:00:00.000Z");
const EVENING_ART = new Date("2026-11-11T21:00:00.000Z");

describe("upstream station lists", () => {
  test("every city has a static upstream list, farthest first", () => {
    for (const city of CITIES) {
      expect(upstreamStationSlugs(city.slug).length).toBeGreaterThan(0);
    }
    expect(upstreamStationSlugs("paso-de-la-patria")).toEqual([
      "andresito",
      "iguazu",
      "posadas",
      "ituzaingo",
      "ita-ibate",
      "itati",
    ]);
    expect(upstreamStationSlugs("corrientes").at(-1)).toBe("paso-de-la-patria");
  });

  test("maps Estado to an arrow, variation, and clock, and skips a port with no reading", () => {
    // Arrange
    const gauges = {
      andresito: { estado: "CRECE" as const, variationM: 0.2, observedAt: NOON_ART },
      iguazu: { estado: "ESTACIONARIO" as const, variationM: 0, observedAt: EVENING_ART },
      itati: { estado: "BAJA" as const, variationM: -0.01, observedAt: EVENING_ART },
    };

    // Act
    const stations = upstreamStationsFor("paso-de-la-patria", gauges);

    // Assert
    expect(stations.map((station) => station.name)).toEqual(["Andresito", "Iguazú", "Itatí"]);
    expect(stations[0]).toMatchObject({
      arrow: "up",
      arrowLabel: "sube",
      variationLabel: `+0,20${NBSP}m`,
      timeLabel: "11/11 12:00",
    });
    expect(stations[1]).toMatchObject({
      arrow: "steady",
      arrowLabel: "quieto",
      variationLabel: `0,00${NBSP}m`,
      timeLabel: "11/11 18:00",
    });
    expect(stations[2]).toMatchObject({
      arrow: "down",
      arrowLabel: "baja",
      variationLabel: `-0,01${NBSP}m`,
    });
    expect(upstreamMeta(stations[0] ?? fail("Andresito"))).toBe(`+0,20${NBSP}m · 11/11 12:00`);
  });
});

describe("parseUpstreamGauges", () => {
  test("reads gauges from the stations payload and drops a row without Estado", () => {
    // Arrange
    const payload = {
      source: PREFECTURA_SOURCE,
      gauges: {
        iguazu: {
          estado: "ESTACIONARIO",
          variation_m: 0,
          observed_at_art: "2026-11-11T18:00:00-03:00",
        },
        andresito: {
          estado: "CRECE",
          variation_m: 0.2,
          observed_at_art: "2026-11-11T12:00:00-03:00",
        },
        bouvier: { estado: "S/E.", variation_m: null, observed_at_art: null },
        itati: { estado: "BAJA", variation_m: "no", observed_at_art: "ayer" },
      },
    };

    // Act
    const gauges = parseUpstreamGauges(payload);

    // Assert
    expect(gauges.iguazu).toEqual({
      estado: "ESTACIONARIO",
      variationM: 0,
      observedAt: EVENING_ART,
    });
    expect(gauges.andresito?.variationM).toBe(0.2);
    expect(gauges.bouvier).toBeUndefined();
    expect(gauges.itati).toEqual({ estado: "BAJA", variationM: null, observedAt: null });
  });

  test("returns no gauges when the payload has none", () => {
    expect(parseUpstreamGauges({ source: PREFECTURA_SOURCE, stations: {} })).toEqual({});
    expect(parseUpstreamGauges(null)).toEqual({});
  });

  test("the source line names Prefectura Naval Argentina", () => {
    expect(UPSTREAM_SOURCE_LINE).toBe("Fuente: Prefectura Naval Argentina");
  });
});

function fail(message: string): never {
  throw new Error(message);
}
