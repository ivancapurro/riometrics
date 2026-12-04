import { describe, expect, test } from "vitest";

import { cityFactory, requireCity } from "../test/builders";
import {
  HISTORY_DEFAULT_PERIOD_DAYS,
  HISTORY_EMPTY_PERIOD_TEXT,
  HISTORY_ERROR_TEXT,
  HISTORY_GAP_TEXT,
  HISTORY_LOADING_TEXT,
  HISTORY_LOOKBACK_DAYS,
  HISTORY_PERIOD_DAYS,
  HISTORY_TITLE,
} from "./constants";
import {
  formatHistoryPeriodLabel,
  formatHistoryPoint,
  formatHistorySource,
  formatHistorySummary,
  formatTrendSummary,
  historyLevelMarks,
} from "./history-copy";

const LEVELS = cityFactory().levels;

describe("history copy", () => {
  test("the chart opens on 30 days until that constant changes", () => {
    expect(HISTORY_DEFAULT_PERIOD_DAYS).toBe(30);
    expect(HISTORY_PERIOD_DAYS).toContain(HISTORY_DEFAULT_PERIOD_DAYS);
  });

  test("one history request covers the longest period", () => {
    expect(HISTORY_LOOKBACK_DAYS).toBe(365);
    expect(HISTORY_LOOKBACK_DAYS).toBe(Math.max(...HISTORY_PERIOD_DAYS));
  });

  test("the title is Altura y tendencia", () => {
    expect(HISTORY_TITLE).toBe("Altura y tendencia");
  });

  test("the period buttons say 7, 30, 90, and 365 días", () => {
    expect([...HISTORY_PERIOD_DAYS]).toEqual([7, 30, 90, 365]);
    expect(formatHistoryPeriodLabel(7)).toBe("7\u00A0días");
    expect(formatHistoryPeriodLabel(30)).toBe("30\u00A0días");
    expect(formatHistoryPeriodLabel(90)).toBe("90\u00A0días");
    expect(formatHistoryPeriodLabel(365)).toBe("365\u00A0días");
  });

  test("the level labels are Alerta 6,50 m and Evacuación 7,00 m", () => {
    expect(historyLevelMarks(LEVELS).map((level) => level.label)).toEqual([
      "Alerta 6,50\u00A0m",
      "Evacuación 7,00\u00A0m",
    ]);
  });

  test("a city without levels draws no level marks", () => {
    expect(historyLevelMarks(null)).toEqual([]);
  });

  test("the summary sentence names the maximum and the minimum", () => {
    expect(
      formatHistorySummary({
        maximum: { date: "2026-10-25", centimeters: 540 },
        minimum: { date: "2026-10-22", centimeters: 420 },
      }),
    ).toBe("En este período: máximo 5,40\u00A0m el 25/10; mínimo 4,20\u00A0m el 22/10.");
  });

  test("a touched point reads DD/MM, the height, and the status", () => {
    expect(formatHistoryPoint({ date: "2026-10-22", centimeters: 650 }, LEVELS)).toBe(
      "22/10: 6,50\u00A0m (Sobre nivel de alerta)",
    );
    expect(formatHistoryPoint({ date: "2026-10-21", centimeters: 700 }, LEVELS)).toBe(
      "21/10: 7,00\u00A0m (Sobre nivel de evacuación)",
    );
  });

  test("a touched point in a city without levels shows only the height", () => {
    expect(formatHistoryPoint({ date: "2026-10-22", centimeters: 650 }, null)).toBe(
      "22/10: 6,50\u00A0m",
    );
  });

  test("the source names the city and its series", () => {
    expect(formatHistorySource(requireCity("paso-de-la-patria"))).toBe(
      "Fuente: INA (Inst. Nacional del Agua), escala Paso de la Patria (serie 18).",
    );
    expect(formatHistorySource(requireCity("goya"))).toBe(
      "Fuente: INA (Inst. Nacional del Agua), escala Goya (serie 23).",
    );
  });

  test("the history error, the empty period, and the gap note stay verbatim", () => {
    expect(HISTORY_ERROR_TEXT).toBe("No se pudo cargar el historial del INA.");
    expect(HISTORY_EMPTY_PERIOD_TEXT).toBe("Sin lecturas del INA en este período.");
    expect(HISTORY_GAP_TEXT).toBe("Los cortes de la línea son días sin lectura del INA.");
    expect(HISTORY_GAP_TEXT).not.toContain("Sin datos");
    expect(HISTORY_EMPTY_PERIOD_TEXT).not.toContain("Sin datos");
  });

  test("the loading sentence is Cargando el historial del INA.", () => {
    expect(HISTORY_LOADING_TEXT).toBe("Cargando el historial del INA.");
  });

  test("the trend summary formats projected points and excludes the anchor before today", () => {
    expect(
      formatTrendSummary({
        todayDate: "2026-10-22",
        label: "Tendencia: INA, estación Corrientes, publicada el 30/10",
        points: [
          { date: "2026-10-20", lowerCm: 480, meanCm: 500, upperCm: 520 },
          { date: "2026-11-03", lowerCm: 640, meanCm: 684, upperCm: 730 },
          { date: "2026-11-10", lowerCm: 510, meanCm: 557, upperCm: 600 },
        ],
      }),
    ).toBe(
      "Tendencia del INA: 03/11: entre 6,40\u00A0m y 7,30\u00A0m (valor medio 6,84\u00A0m); 10/11: entre 5,10\u00A0m y 6,00\u00A0m (valor medio 5,57\u00A0m).",
    );
  });

  test("the trend summary includes a projected point on todayDate", () => {
    expect(
      formatTrendSummary({
        todayDate: "2026-10-22",
        label: "Tendencia: INA, estación Corrientes, publicada el 22/10",
        points: [{ date: "2026-10-22", lowerCm: 500, meanCm: 520, upperCm: 540 }],
      }),
    ).toBe("Tendencia del INA: 22/10: entre 5,00\u00A0m y 5,40\u00A0m (valor medio 5,20\u00A0m).");
  });

  test("the trend summary returns null when there are no points on or after todayDate", () => {
    expect(
      formatTrendSummary({
        todayDate: "2026-10-22",
        label: "Tendencia: INA, estación Corrientes, publicada el 20/10",
        points: [{ date: "2026-10-20", lowerCm: 480, meanCm: 500, upperCm: 520 }],
      }),
    ).toBeNull();
    expect(
      formatTrendSummary({
        todayDate: "2026-10-22",
        label: "Tendencia: INA, estación Corrientes, publicada el 20/10",
        points: [],
      }),
    ).toBeNull();
  });
});
