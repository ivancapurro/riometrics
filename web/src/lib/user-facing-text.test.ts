import { expect, test } from "vitest";

import {
  EMPTY_READINGS_TEXT,
  FORECAST_EMITTED_LEAD,
  FORECAST_ERROR_TEXT,
  FORECAST_LOADING_TEXT,
  FORECAST_NONE_TEXT,
  FORECAST_REPORT_LINK_TEXT,
  FORECAST_REPORT_URL,
  FORECAST_SCOPE_TEXT,
  FORECAST_SOURCE_TEXT,
  FORECAST_STALE_LEAD,
  FORECAST_TITLE,
  INA_UNAVAILABLE_TEXT,
  LOADING_TEXT,
  PAGE_TITLE,
  RECENT_AGE_LABEL,
  RETRY_LABEL,
  TREND_SPAN_UNIT,
  VERIFICATION_LABEL,
} from "./constants";
import { formatReferenceLevelsLine } from "./reference-levels";
import { formatStaleWarning } from "./stale-warning";
import { formatTrendSpan } from "./trend";

const STALE_EXAMPLE_DATE = "2026-09-01";
const REFERENCE_LINE = "Alerta 6,50\u00A0m · Evacuación 7,00\u00A0m (fuente: INA)";
const STALE_WARNING_ON_1_SEPTEMBER =
  "Dato viejo: la última lectura del INA es del 01/09. La altura real puede ser otra.";
const THREE_DAY_SPAN = 3;
const FOUR_DAY_SPAN = 4;
const SEVEN_DAY_SPAN = 7;
const TREND_SPAN_THREE_DAYS = "(en 3\u00A0días)";
const TREND_SPAN_FOUR_DAYS = "(en 4\u00A0días)";
const TREND_SPAN_SEVEN_DAYS = "(en 7\u00A0días)";

test("the page title is Río Paraná en Paso de la Patria", () => {
  expect(PAGE_TITLE).toBe("Río Paraná en Paso de la Patria");
});

test("the empty state says El INA no tiene lecturas recientes", () => {
  expect(EMPTY_READINGS_TEXT).toBe("El INA no tiene lecturas recientes");
});

test("the unavailable sentence is the current INA no responde text", () => {
  expect(INA_UNAVAILABLE_TEXT).toBe("INA no responde. No se pudo leer la altura del río.");
});

test("the retry button says Reintentar", () => {
  expect(RETRY_LABEL).toBe("Reintentar");
});

test("the loading sentence is the current Cargando text", () => {
  expect(LOADING_TEXT).toBe("Cargando la lectura del INA…");
});

test("a clock behind the morning reading says recién", () => {
  expect(RECENT_AGE_LABEL).toBe("recién");
});

test("the verification label says Última verificación", () => {
  expect(VERIFICATION_LABEL).toBe("Última verificación");
});

test("the reference line names Alerta, Evacuación, and fuente: INA", () => {
  expect(formatReferenceLevelsLine()).toBe(REFERENCE_LINE);
});

test("a stale warning for 1 September names that ART date", () => {
  expect(formatStaleWarning(STALE_EXAMPLE_DATE)).toBe(STALE_WARNING_ON_1_SEPTEMBER);
});

test("the trend section copy is the approved text and never says Pronóstico del INA", () => {
  expect(FORECAST_TITLE).toBe("Tendencia del INA");
  expect(FORECAST_SCOPE_TEXT).toBe(
    "Tendencia para Corrientes. Paso de la Patria no tiene pronóstico propio, así que se usa el de Corrientes.",
  );
  expect(FORECAST_EMITTED_LEAD).toBe("Emitido por el INA el");
  expect(FORECAST_STALE_LEAD).toBe("Tendencia vieja: el INA no publicó una nueva desde el");
  expect(FORECAST_NONE_TEXT).toBe("No hay una tendencia vigente del INA para Corrientes.");
  expect(FORECAST_ERROR_TEXT).toBe("No se pudo leer la tendencia del INA.");
  expect(FORECAST_LOADING_TEXT).toBe("Cargando la tendencia del INA.");
  expect(FORECAST_REPORT_LINK_TEXT).toBe("Leer el informe diario del INA");
  expect(FORECAST_REPORT_URL).toBe("https://alerta.ina.gob.ar/a5/diario/reporte_diario");
  expect(FORECAST_SOURCE_TEXT).toBe("Fuente: INA, tendencia para Corrientes.");
  expect(FORECAST_TITLE).not.toContain("Pronóstico");
});

test("an older trend base says en N días", () => {
  expect(TREND_SPAN_UNIT).toBe("días");
  expect(formatTrendSpan(THREE_DAY_SPAN)).toBe(TREND_SPAN_THREE_DAYS);
  expect(formatTrendSpan(FOUR_DAY_SPAN)).toBe(TREND_SPAN_FOUR_DAYS);
  expect(formatTrendSpan(SEVEN_DAY_SPAN)).toBe(TREND_SPAN_SEVEN_DAYS);
});
