import { describe, expect, test } from "vitest";

import { cityFactory, requireCity } from "../test/builders";
import { CITIES } from "./constants";
import { pageSourceLines } from "./page-sources";

const INA_LINE =
  "INA (Instituto Nacional del Agua): el organismo del Estado argentino que mide la altura de los ríos. De ahí salen las alturas, los niveles de alerta y la tendencia.";

describe("sigla footer for a city page", () => {
  test("Paso de la Patria lists INA, the only sigla its page shows", () => {
    expect(pageSourceLines(requireCity("paso-de-la-patria"))).toEqual([INA_LINE]);
  });

  test("Formosa, with no upstream card, lists the same sigla", () => {
    expect(pageSourceLines(requireCity("formosa"))).toEqual([INA_LINE]);
  });

  test("a city without levels still lists INA from its history source", () => {
    const lines = pageSourceLines(cityFactory({ levels: null, forecast: null, upstream: null }));

    expect(lines).toContain(INA_LINE);
  });

  test("every catalog city gets a footer with at least INA", () => {
    for (const city of CITIES) {
      expect(pageSourceLines(city), city.slug).toContain(INA_LINE);
    }
  });
});
