import { describe, expect, test } from "vitest";
import { CITIES, PREFECTURA_SOURCE, UPSTREAM_SOURCE_LINE } from "./constants";
import {
  paraguayStationsFor,
  parseUpstreamGauges,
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

  test("maps height, trend state, variation, and clock, and skips a port with no reading", () => {
    // Arrange
    const gauges = {
      andresito: {
        heightM: 3.3,
        estado: "CRECE" as const,
        variationM: 0.2,
        observedAt: NOON_ART,
      },
      iguazu: {
        heightM: 25.1,
        estado: "ESTACIONARIO" as const,
        variationM: 0,
        observedAt: EVENING_ART,
      },
      posadas: {
        heightM: 0,
        estado: "ESTACIONARIO" as const,
        variationM: 0,
        observedAt: null,
      },
      itati: {
        heightM: null,
        estado: "BAJA" as const,
        variationM: -0.01,
        observedAt: EVENING_ART,
      },
    };

    // Act
    const stations = upstreamStationsFor("paso-de-la-patria", gauges);

    // Assert
    expect(stations.map((station) => station.name)).toEqual([
      "Andresito",
      "Iguazú",
      "Posadas",
      "Itatí",
    ]);
    expect(stations[0]).toMatchObject({
      heightLabel: `3,30${NBSP}m`,
      arrow: "up",
      arrowLabel: "sube",
      variationLabel: `+0,20${NBSP}m`,
      timeLabel: "11/11 12:00",
      observedAtIso: NOON_ART.toISOString(),
    });
    expect(stations[1]).toMatchObject({
      heightLabel: `25,10${NBSP}m`,
      arrow: "steady",
      arrowLabel: "quieto",
      variationLabel: `0,00${NBSP}m`,
      timeLabel: "11/11 18:00",
      observedAtIso: EVENING_ART.toISOString(),
    });
    expect(stations[2]).toMatchObject({
      heightLabel: `0,00${NBSP}m`,
      arrow: "steady",
      arrowLabel: "quieto",
      variationLabel: `0,00${NBSP}m`,
      timeLabel: null,
      observedAtIso: null,
    });
    expect(stations[3]).toMatchObject({
      heightLabel: null,
      arrow: "down",
      arrowLabel: "baja",
      variationLabel: `-0,01${NBSP}m`,
    });
  });
});

describe("the Paraguay ports", () => {
  const gauges = Object.fromEntries(
    ["isla-del-cerrito", "las-palmas", "puerto-bermejo", "formosa"].map((slug) => [
      slug,
      { heightM: 5, estado: "CRECE" as const, variationM: 0.1, observedAt: NOON_ART },
    ]),
  );

  test.each(["paso-de-la-patria", "corrientes"])("reach %s in order, down to the mouth", (slug) => {
    expect(paraguayStationsFor(slug, gauges).map((station) => station.name)).toEqual([
      "Formosa",
      "Puerto Bermejo",
      "Las Palmas",
      "Isla del Cerrito",
    ]);
  });

  test("are not listed for the other cities", () => {
    const listed = CITIES.filter((city) => paraguayStationsFor(city.slug, gauges).length > 0);

    expect(listed.map((city) => city.slug)).toEqual(["paso-de-la-patria", "corrientes"]);
  });

  test("skip a port with no reading", () => {
    const { "las-palmas": _missing, ...rest } = gauges;

    expect(paraguayStationsFor("corrientes", rest).map((station) => station.slug)).toEqual([
      "formosa",
      "puerto-bermejo",
      "isla-del-cerrito",
    ]);
  });
});

describe("parseUpstreamGauges", () => {
  test("reads gauges from the stations payload, drops rows without a valid trend state, and nulls invalid height_m", () => {
    // Arrange
    const payload = {
      source: PREFECTURA_SOURCE,
      gauges: {
        iguazu: {
          height_m: 25.1,
          estado: "ESTACIONARIO",
          variation_m: 0,
          observed_at_art: "2026-11-11T18:00:00-03:00",
        },
        andresito: {
          height_m: 3.3,
          estado: "CRECE",
          variation_m: 0.2,
          observed_at_art: "2026-11-11T12:00:00-03:00",
        },
        bouvier: { height_m: null, estado: "S/E.", variation_m: null, observed_at_art: null },
        itati: {
          height_m: 99,
          estado: "BAJA",
          variation_m: "invalid",
          observed_at_art: "invalid-date",
        },
        posadas: {
          estado: "ESTACIONARIO",
          variation_m: 0,
          observed_at_art: "2026-11-11T12:00:00-03:00",
        },
        ituzaingo: gaugeWithHeight(null),
        "ita-ibate": gaugeWithHeight(Number("-0")),
        corrientes: gaugeWithHeight(-2),
        barranqueras: gaugeWithHeight(60),
        goya: gaugeWithHeight(-2.01),
        esquina: gaugeWithHeight(60.01),
        "la-paz": gaugeWithHeight(3.333),
        parana: gaugeWithHeight("3.3"),
      },
    };

    // Act
    const gauges = parseUpstreamGauges(payload);

    // Assert
    expect(gauges.iguazu).toEqual({
      heightM: 25.1,
      estado: "ESTACIONARIO",
      variationM: 0,
      observedAt: EVENING_ART,
    });
    expect(gauges.andresito?.heightM).toBe(3.3);
    expect(gauges.andresito?.variationM).toBe(0.2);
    expect(gauges.bouvier).toBeUndefined();
    expect(gauges.itati).toEqual({
      heightM: null,
      estado: "BAJA",
      variationM: null,
      observedAt: null,
    });
    expect(gauges.posadas?.heightM).toBeNull();
    expect(gauges.ituzaingo?.heightM).toBeNull();
    expect(Object.is(gauges["ita-ibate"]?.heightM, 0)).toBe(true);
    expect(gauges.corrientes?.heightM).toBe(-2);
    expect(gauges.barranqueras?.heightM).toBe(60);
    expect(gauges.goya?.heightM).toBeNull();
    expect(gauges.esquina?.heightM).toBeNull();
    expect(gauges["la-paz"]?.heightM).toBeNull();
    expect(gauges.parana?.heightM).toBeNull();
  });

  test("returns no gauges when the payload has none", () => {
    expect(parseUpstreamGauges({ source: PREFECTURA_SOURCE, stations: {} })).toEqual({});
    expect(parseUpstreamGauges(null)).toEqual({});
  });

  test("the source line names Prefectura Naval Argentina", () => {
    expect(UPSTREAM_SOURCE_LINE).toBe("Fuente: Prefectura Naval Argentina");
  });
});

function gaugeWithHeight(heightM: unknown): Record<string, unknown> {
  return {
    height_m: heightM,
    estado: "CRECE",
    variation_m: 0.05,
    observed_at_art: "2026-11-11T12:00:00-03:00",
  };
}
