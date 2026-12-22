import { describe, expect, test } from "vitest";

import { heightAnswer, historyAnswerFactory } from "../../test/river-answers";
import {
  HISTORY_EMPTY_PERIOD_TEXT,
  HISTORY_ERROR_TEXT,
  HISTORY_GAP_TEXT,
  STATUS_EVACUATION_TEXT,
} from "../constants";
import { NUMBER_UNIT_SEPARATOR } from "../number-unit";
import { buildRiverCard, CHART_MISMATCH_TEXT } from "./river-card";

describe("the card", () => {
  test("writes the answer's height, status, source, time and notice", () => {
    const height = heightAnswer();

    const card = buildRiverCard({ height, history: historyAnswerFactory() });

    expect(card).toMatchObject({
      ciudad: "Paso de la Patria",
      lugar: "Río Paraná, Corrientes",
      altura: `8,61${NUMBER_UNIT_SEPARATOR}m`,
      estado: { nivel: "evacuation", texto: STATUS_EVACUATION_TEXT },
      lectura: "Prefectura Naval Argentina · 21/12 21:00 (ART)",
      aviso: height.aviso,
    });
  });

  test("keeps the warning of an old reading", () => {
    const height = heightAnswer({ dato_viejo: true, aviso_dato_viejo: "Dato viejo" });

    const card = buildRiverCard({ height, history: null });

    expect(card.aviso_dato_viejo).toBe("Dato viejo");
  });

  test("gives no status to a city without levels", () => {
    const height = heightAnswer({ nivel_alerta_m: null, nivel_evacuacion_m: null });

    const card = buildRiverCard({ height, history: null });

    expect([card.estado, card.niveles]).toEqual([null, null]);
  });

  test.each([
    { line: "Crece 0,02 m en 3 h", direction: "sube" },
    { line: "Baja 0,02 m en 3 h", direction: "baja" },
    { line: "Sin cambios en 3 h", direction: "igual" },
  ])("marks «$line» as $direction and says it is Prefectura's", ({ line, direction }) => {
    const height = heightAnswer({ variacion_prefectura: line, variacion_ina: null });

    const card = buildRiverCard({ height, history: null });

    expect(card.movimientos).toEqual([{ sentido: direction, texto: `${line} (Prefectura)` }]);
  });

  test("shows both sources when they point opposite ways", () => {
    const height = heightAnswer({
      variacion_prefectura: "Baja 0,02 m en 3 h",
      variacion_ina: "Subió 5 cm desde el 20/12",
    });

    const card = buildRiverCard({ height, history: null });

    expect(card.movimientos).toEqual([
      { sentido: "baja", texto: "Baja 0,02 m en 3 h (Prefectura)" },
      { sentido: "sube", texto: "Subió 5 cm desde el 20/12 (INA)" },
    ]);
  });
});

describe("the chart", () => {
  test("ends at the card's height and marks both levels", () => {
    const card = buildRiverCard({ height: heightAnswer(), history: historyAnswerFactory() });

    const texts = card.grafico?.textos ?? [];
    expect(texts.find((text) => text.rol === "valor")?.texto).toBe(card.altura);
    expect(card.grafico?.niveles.map((level) => level.nivel)).toEqual(["alerta", "evacuacion"]);
    expect(card.grafico?.lineas).toHaveLength(1);
    expect(card.niveles).toBeNull();
  });

  test("cuts the line at a day without a reading, and says so", () => {
    const history = historyAnswerFactory({
      faltan_dias: true,
      lecturas: [
        { fecha: "2026-12-17", altura_m: 8.4 },
        { fecha: "2026-12-18", altura_m: 8.45 },
        { fecha: "2026-12-20", altura_m: 8.55 },
        { fecha: "2026-12-21", altura_m: 8.61 },
      ],
    });

    const card = buildRiverCard({ height: heightAnswer(), history });

    expect(card.grafico?.lineas).toHaveLength(2);
    expect(card.grafico?.nota).toBe(HISTORY_GAP_TEXT);
  });

  test("is left out when the history failed, and the levels stay in words", () => {
    const card = buildRiverCard({ height: heightAnswer(), history: null });

    expect(card.grafico).toBeNull();
    expect(card.sin_grafico).toBe(HISTORY_ERROR_TEXT);
    expect(card.niveles).toContain("Evacuación");
  });

  test("is left out when its last reading is not the card's height", () => {
    const history = historyAnswerFactory({
      lectura_actual: heightAnswer({ altura_m: 8.63, hora_art: "22:00" }),
    });

    const card = buildRiverCard({ height: heightAnswer(), history });

    expect(card.grafico).toBeNull();
    expect(card.sin_grafico).toBe(CHART_MISMATCH_TEXT);
  });

  test.each([
    { reason: "a newer height of the same day", last: { fecha: "2026-12-21", altura_m: 8.74 } },
    { reason: "the same height on another day", last: { fecha: "2026-12-22", altura_m: 8.61 } },
  ])("is left out when its line ends at $reason", ({ last }) => {
    const { lecturas } = historyAnswerFactory();
    const history = historyAnswerFactory({ lecturas: [...lecturas.slice(0, -1), last] });

    const card = buildRiverCard({ height: heightAnswer(), history });

    expect(card.grafico).toBeNull();
    expect(card.sin_grafico).toBe(CHART_MISMATCH_TEXT);
  });

  test("is left out when the period has no readings, as with a height from before it", () => {
    const history = historyAnswerFactory({ lecturas: [], maximo: null, minimo: null });

    const card = buildRiverCard({ height: heightAnswer(), history });

    expect(card.grafico).toBeNull();
    expect(card.sin_grafico).toBe(HISTORY_EMPTY_PERIOD_TEXT);
  });
});
