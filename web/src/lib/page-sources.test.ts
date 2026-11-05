import { describe, expect, test } from "vitest";

import { cityFactory, requireCity } from "../test/builders";
import { satelliteDataFixture } from "../test/satellite-fixture";
import { CITIES, SATELLITE_SOURCES_LINE } from "./constants";
import type { EnsoCardView } from "./enso-copy";
import { pageSourceLines } from "./page-sources";

const INA_LINE =
  "INA (Instituto Nacional del Agua): el organismo del Estado argentino que mide la altura de los ríos. De ahí salen las alturas, los niveles de alerta y la tendencia.";
const NOAA_LINE =
  "NOAA: la agencia de clima de Estados Unidos (de ahí sale el dato de El Niño y La Niña)";
const ENSO_CARD: EnsoCardView = {
  title: "El Niño: está activo",
  paragraphs: [],
  sourceLine: "Dato de NOAA (EE. UU.), actualizado el 8/10.",
};

describe("sigla footer for a city page", () => {
  test("Paso de la Patria lists INA and then the satellite credit", () => {
    expect(pageSourceLines(requireCity("paso-de-la-patria"), null, satelliteDataFixture)).toEqual([
      INA_LINE,
      SATELLITE_SOURCES_LINE,
    ]);
  });

  test("a city with no satellite pair gets no satellite credit", () => {
    expect(pageSourceLines(requireCity("goya"), null, satelliteDataFixture)).not.toContain(
      SATELLITE_SOURCES_LINE,
    );
  });

  test("Formosa, with no upstream card, lists the same sigla", () => {
    expect(pageSourceLines(requireCity("formosa"), null, satelliteDataFixture)).toEqual([INA_LINE]);
  });

  test("a city without levels still lists INA from its history source", () => {
    const lines = pageSourceLines(
      cityFactory({ levels: null, forecast: null, upstream: null }),
      null,
      satelliteDataFixture,
    );

    expect(lines).toContain(INA_LINE);
  });

  test("every catalog city gets a footer with at least INA", () => {
    for (const city of CITIES) {
      expect(pageSourceLines(city, null, satelliteDataFixture), city.slug).toContain(INA_LINE);
    }
  });

  test("with the El Niño card on the page, the footer lists NOAA after INA and before the satellite credit", () => {
    expect(
      pageSourceLines(requireCity("paso-de-la-patria"), ENSO_CARD, satelliteDataFixture),
    ).toEqual([INA_LINE, NOAA_LINE, SATELLITE_SOURCES_LINE]);
  });

  test("with no El Niño card, NOAA is not listed", () => {
    expect(
      pageSourceLines(requireCity("paso-de-la-patria"), null, satelliteDataFixture),
    ).not.toContain(NOAA_LINE);
  });
});
