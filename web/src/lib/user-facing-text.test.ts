import { expect, test } from "vitest";

import { cityFactory, requireCity } from "../test/builders";
import {
  BRAND_NAME,
  EMPTY_READINGS_TEXT,
  FORECAST_EMITTED_LEAD,
  FORECAST_ERROR_TEXT,
  FORECAST_EXPIRED_TEXT,
  FORECAST_LOADING_TEXT,
  FORECAST_NOT_PUBLISHED_TEXT,
  FORECAST_REPORT_LINK_TEXT,
  FORECAST_REPORT_URL,
  FORECAST_STALE_LEAD,
  FORECAST_TITLE,
  INA_UNAVAILABLE_TEXT,
  LOADING_TEXT,
  PAST_DAY_CHIP_LEAD,
  PAST_DAY_LIVE_LEAD,
  PAST_DAY_RETURN_LABEL,
  RECENT_AGE_LABEL,
  RETRY_LABEL,
  TREND_SPAN_UNIT,
  VERIFICATION_LABEL,
} from "./constants";
import { forecastScaleNoteText, forecastScopeText, forecastSourceText } from "./forecast-view";
import { HEIGHT_BAND_COPY_STRINGS } from "./height-band";
import { formatReferenceLevelsLine } from "./reference-levels";
import { formatStaleWarning } from "./stale-warning";
import { formatTrendSpan } from "./trend";

const STALE_EXAMPLE_DATE = "2026-09-01";
const REFERENCE_LINE =
  "Alerta 6,50\u00A0m; Evacuación 7,00\u00A0m. Fuente: INA (Inst. Nacional del Agua).";
const STALE_WARNING_ON_1_SEPTEMBER =
  "Dato viejo: el INA no publicó la lectura de hoy, la altura real puede ser otra.";
const THREE_DAY_SPAN = 3;
const FOUR_DAY_SPAN = 4;
const SEVEN_DAY_SPAN = 7;
const TREND_SPAN_THREE_DAYS = "(en 3\u00A0días)";
const TREND_SPAN_FOUR_DAYS = "(en 4\u00A0días)";
const TREND_SPAN_SEVEN_DAYS = "(en 7\u00A0días)";
const PASO_SCOPE_TEXT =
  "Tendencia a 14\u00A0días. Paso de la Patria no tiene pronóstico propio, así que se usa el de Corrientes.";
const PASO_SCALE_NOTE_TEXT =
  "Ojo: la tendencia es de la escala de Corrientes, no de Paso de la Patria. Las dos escalas no miden lo mismo, así que puede haber un salto de algunos centímetros entre una y otra.";

test("the brand is Riometrics, on the page and in the document title", () => {
  expect(BRAND_NAME).toBe("Riometrics");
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

test("the reference line names Alerta, Evacuación, and Fuente: INA with its full name", () => {
  expect(formatReferenceLevelsLine(cityFactory().levels)).toBe(REFERENCE_LINE);
});

test("a stale warning for 1 September names that ART date", () => {
  expect(formatStaleWarning(STALE_EXAMPLE_DATE)).toBe(STALE_WARNING_ON_1_SEPTEMBER);
});

test("the trend section copy is the approved text and never says Pronóstico del INA", () => {
  expect(FORECAST_TITLE).toBe("Tendencia del INA (Inst. Nacional del Agua)");
  expect(forecastScopeText(requireCity("paso-de-la-patria"))).toBe(PASO_SCOPE_TEXT);
  expect(forecastSourceText(requireCity("paso-de-la-patria"))).toBe(
    "Fuente: INA (Inst. Nacional del Agua), tendencia para Corrientes.",
  );
  expect(FORECAST_EMITTED_LEAD).toBe("Emitido por el INA el");
  expect(FORECAST_STALE_LEAD).toBe("Tendencia vieja: el INA no publicó una nueva desde el");
  expect(FORECAST_EXPIRED_TEXT).toBe("No hay una tendencia vigente del INA para esta ciudad");
  expect(FORECAST_NOT_PUBLISHED_TEXT).toBe("El INA no publica una tendencia para esta ciudad");
  expect(FORECAST_ERROR_TEXT).toBe("No se pudo leer la tendencia del INA.");
  expect(FORECAST_LOADING_TEXT).toBe("Cargando la tendencia del INA.");
  expect(FORECAST_REPORT_LINK_TEXT).toBe("Leer el informe diario del INA");
  expect(FORECAST_REPORT_URL).toBe("https://alerta.ina.gob.ar/a5/diario/reporte_diario");
  expect(FORECAST_TITLE).not.toContain("Pronóstico");
});

test("the scale note names the station and the city the trend is shown for", () => {
  expect(forecastScaleNoteText(requireCity("paso-de-la-patria"))).toBe(PASO_SCALE_NOTE_TEXT);
  expect(forecastScaleNoteText(requireCity("corrientes"))).toBeNull();
});

test("an older trend base says en N días", () => {
  expect(TREND_SPAN_UNIT).toBe("días");
  expect(formatTrendSpan(THREE_DAY_SPAN)).toBe(TREND_SPAN_THREE_DAYS);
  expect(formatTrendSpan(FOUR_DAY_SPAN)).toBe(TREND_SPAN_FOUR_DAYS);
  expect(formatTrendSpan(SEVEN_DAY_SPAN)).toBe(TREND_SPAN_SEVEN_DAYS);
});

test("the height band copy keeps the source line and avoids forbidden words", () => {
  expect(HEIGHT_BAND_COPY_STRINGS).toContain("Fuentes: Prefectura e INA (Inst. Nacional del Agua)");
  for (const text of HEIGHT_BAND_COPY_STRINGS) {
    expect(text).not.toContain("alerta oficial");
    expect(text).not.toContain("récord");
    expect(text).not.toContain("máximo histórico");
    expect(text.toLowerCase()).not.toContain("umbrales");
  }
});

test("the past-day chip, live announcement, and return button use the approved copy", () => {
  expect(PAST_DAY_CHIP_LEAD).toBe("Viendo un día pasado");
  expect(PAST_DAY_LIVE_LEAD).toBe("Viendo el");
  expect(PAST_DAY_RETURN_LABEL).toBe("Volver a hoy");
});
