import { expect, test } from "vitest";
import { cityFactory, forecastRun } from "../test/builders";
import { buildForecastView, forecastScaleNoteText } from "./forecast-view";

const ART_NOON_NOV_2 = new Date("2026-11-02T15:00:00.000Z");
const ART_NOON_NOV_4 = new Date("2026-11-04T15:00:00.000Z");
const ART_NOON_NOV_7 = new Date("2026-11-07T15:00:00.000Z");
const ART_NOON_NOV_8 = new Date("2026-11-08T15:00:00.000Z");
const ART_NOON_NOV_10 = new Date("2026-11-10T15:00:00.000Z");
const ART_NOON_NOV_11 = new Date("2026-11-11T15:00:00.000Z");
const STALE_WARNING =
  "Tendencia vieja: el INA (Inst. Nacional del Agua) no publicó una nueva desde el 30/10.";
const EMITTED_LINE = "Emitido por el INA (Inst. Nacional del Agua) el 30/10.";
const FIRST_POINT_LINE = "03/11: entre 6,40\u00A0m y 7,30\u00A0m (valor medio 6,84\u00A0m)";

test("an emission 8 days old has no stale warning", () => {
  const view = buildForecastView({ run: forecastRun(), now: ART_NOON_NOV_7 });

  expect(view).toMatchObject({ kind: "current", staleWarning: null });
});

test("an emission 9 days old says the INA has not published a new one", () => {
  const view = buildForecastView({ run: forecastRun(), now: ART_NOON_NOV_8 });

  expect(view).toMatchObject({ kind: "current", staleWarning: STALE_WARNING });
});

test("when every point is in the past the view is none", () => {
  const view = buildForecastView({ run: forecastRun(), now: ART_NOON_NOV_11 });

  expect(view).toEqual({ kind: "none" });
});

test("a point dated today counts as current", () => {
  const view = buildForecastView({ run: forecastRun(), now: ART_NOON_NOV_10 });

  expect(view).toEqual({
    kind: "current",
    emittedLine: EMITTED_LINE,
    staleWarning: STALE_WARNING,
    pointLines: ["10/11: entre 5,10\u00A0m y 6,00\u00A0m (valor medio 5,57\u00A0m)"],
  });
});

test("the point line gives the exact text with a comma and two decimals", () => {
  const view = buildForecastView({ run: forecastRun(), now: ART_NOON_NOV_2 });

  expect(view).toMatchObject({ kind: "current", emittedLine: EMITTED_LINE });
  expect(view.kind === "current" ? view.pointLines[0] : null).toBe(FIRST_POINT_LINE);
});

test("the scale note reads both station names from the city, not from fixed text", () => {
  const city = cityFactory({
    name: "Villa Prueba",
    forecast: {
      format: "tabprono-central",
      stationId: 1,
      stationName: "Estación Prueba",
      horizonDays: 14,
    },
  });

  expect(forecastScaleNoteText(city)).toContain(
    "la tendencia es de la escala de Estación Prueba, no de Villa Prueba.",
  );
});

test("points before today are left out of the list", () => {
  const view = buildForecastView({ run: forecastRun(), now: ART_NOON_NOV_4 });

  expect(view.kind === "current" ? view.pointLines : []).toEqual([
    "10/11: entre 5,10\u00A0m y 6,00\u00A0m (valor medio 5,57\u00A0m)",
  ]);
});
