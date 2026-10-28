import { describe, expect, test } from "vitest";

import {
  HISTORY_DEFAULT_PERIOD_DAYS,
  HISTORY_EMPTY_PERIOD_TEXT,
  HISTORY_ERROR_TEXT,
  HISTORY_GAP_TEXT,
  HISTORY_LOADING_TEXT,
  HISTORY_LOOKBACK_DAYS,
  HISTORY_PERIOD_DAYS,
  HISTORY_SOURCE_TEXT,
  HISTORY_TITLE,
} from "./constants";
import {
  formatHistoryPeriodLabel,
  formatHistoryPoint,
  formatHistorySummary,
  historyLevelMarks,
} from "./history-copy";

describe("history copy", () => {
  test("the chart opens on 30 days until that constant changes", () => {
    expect(HISTORY_DEFAULT_PERIOD_DAYS).toBe(30);
    expect(HISTORY_PERIOD_DAYS).toContain(HISTORY_DEFAULT_PERIOD_DAYS);
  });

  test("one history request covers the longest period", () => {
    expect(HISTORY_LOOKBACK_DAYS).toBe(365);
    expect(HISTORY_LOOKBACK_DAYS).toBe(Math.max(...HISTORY_PERIOD_DAYS));
  });

  test("the title is Altura en los últimos días", () => {
    expect(HISTORY_TITLE).toBe("Altura en los últimos días");
  });

  test("the period buttons say 30, 90, and 365 días", () => {
    expect(formatHistoryPeriodLabel(30)).toBe("30\u00A0días");
    expect(formatHistoryPeriodLabel(90)).toBe("90\u00A0días");
    expect(formatHistoryPeriodLabel(365)).toBe("365\u00A0días");
  });

  test("the level labels are Alerta 6,50 m and Evacuación 7,00 m", () => {
    expect(historyLevelMarks().map((level) => level.label)).toEqual([
      "Alerta 6,50\u00A0m",
      "Evacuación 7,00\u00A0m",
    ]);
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
    expect(formatHistoryPoint({ date: "2026-10-22", centimeters: 650 })).toBe(
      "22/10: 6,50\u00A0m (Alerta)",
    );
    expect(formatHistoryPoint({ date: "2026-10-21", centimeters: 700 })).toBe(
      "21/10: 7,00\u00A0m (Evacuación)",
    );
  });

  test("the history error, the empty period, the gap note, and the source stay verbatim", () => {
    expect(HISTORY_ERROR_TEXT).toBe("No se pudo cargar el historial del INA.");
    expect(HISTORY_EMPTY_PERIOD_TEXT).toBe("Sin lecturas del INA en este período.");
    expect(HISTORY_GAP_TEXT).toBe("Los cortes de la línea son días sin lectura del INA.");
    expect(HISTORY_GAP_TEXT).not.toContain("Sin datos");
    expect(HISTORY_EMPTY_PERIOD_TEXT).not.toContain("Sin datos");
    expect(HISTORY_SOURCE_TEXT).toBe("Fuente: INA, escala Paso de la Patria (serie 18).");
  });

  test("the loading sentence is Cargando el historial del INA.", () => {
    expect(HISTORY_LOADING_TEXT).toBe("Cargando el historial del INA.");
  });
});
