import { describe, expect, test } from "vitest";

import { glossaryLinesFor, siglaLabel } from "./siglas";

const INA_LINE =
  "INA (Instituto Nacional del Agua): el organismo del Estado argentino que mide la altura de los ríos. De ahí salen las alturas, los niveles de alerta y la tendencia.";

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

  test("a sigla inside a compound name counts, as in INA-Litoral", () => {
    expect(glossaryLinesFor(["Datos de INA-Litoral"])).toEqual([INA_LINE]);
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
