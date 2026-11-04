import { describe, expect, test } from "vitest";

import { glossaryLinesFor, siglaLabel } from "./siglas";

const INA_LINE =
  "INA (Instituto Nacional del Agua): el organismo del Estado argentino que mide la altura de los ríos. De ahí salen las alturas, los niveles de alerta y la tendencia.";
const NOAA_LINE =
  "NOAA (Administración Nacional Oceánica y Atmosférica de Estados Unidos): el organismo que sigue la temperatura del océano Pacífico y dice si estamos en El Niño o La Niña.";
const SMN_LINE =
  "SMN (Servicio Meteorológico Nacional): el organismo argentino que pronostica el tiempo.";

describe("sigla labels", () => {
  test("INA is written with its full name in parentheses", () => {
    expect(siglaLabel("INA")).toBe("INA (Instituto Nacional del Agua)");
  });
});

describe("glossary lines", () => {
  test("a source line names the sigla and gets its glossary line", () => {
    expect(glossaryLinesFor(["Fuente: INA (Instituto Nacional del Agua), escala Goya."])).toEqual([
      INA_LINE,
    ]);
  });

  test("a sigla inside a compound name counts, as in INA-SMN", () => {
    expect(glossaryLinesFor(["Boletín de Perspectivas Hidroclimáticas, INA-SMN"])).toEqual([
      INA_LINE,
      SMN_LINE,
    ]);
  });

  test("lists the glossary lines in glossary order, whatever the text order", () => {
    expect(glossaryLinesFor(["Ver el aviso de NOAA", "Fuente: INA (Instituto"])).toEqual([
      INA_LINE,
      NOAA_LINE,
    ]);
  });

  test("a sigla that is not on the page gets no line", () => {
    expect(glossaryLinesFor(["Alerta 6,50 m; Evacuación 7,00 m."])).toEqual([]);
  });

  test("a word that only contains the letters does not count", () => {
    expect(glossaryLinesFor(["La Argentina tiene MINAS y ina en minúscula."])).toEqual([]);
  });

  test("no texts give no lines", () => {
    expect(glossaryLinesFor([])).toEqual([]);
  });
});
