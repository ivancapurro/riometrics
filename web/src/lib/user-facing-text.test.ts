import { expect, test } from "vitest";

import {
  EMPTY_READINGS_TEXT,
  INA_UNAVAILABLE_TEXT,
  LOADING_TEXT,
  OG_DESCRIPTION,
  OG_TITLE,
  PAGE_TITLE,
  RECENT_AGE_LABEL,
  RETRY_LABEL,
  SHARE_BUTTON_LABEL,
  SHARE_NO_READING_TEXT,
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

test("the link preview text carries no height and no status label", () => {
  for (const text of [OG_TITLE, OG_DESCRIPTION]) {
    expect(text).not.toMatch(/\d\s?m\b/);
    expect(text).not.toContain("Normal");
    expect(text).not.toContain("Alerta ");
    expect(text).not.toContain("Evacuación");
  }
});

test("the share button says Compartir por WhatsApp", () => {
  expect(SHARE_BUTTON_LABEL).toBe("Compartir por WhatsApp");
});

test("the share text without a reading names the height and the site", () => {
  expect(SHARE_NO_READING_TEXT).toBe(
    "Altura del río Paraná en Paso de la Patria: https://riometrics.vercel.app",
  );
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

test("an older trend base says en N días", () => {
  expect(TREND_SPAN_UNIT).toBe("días");
  expect(formatTrendSpan(THREE_DAY_SPAN)).toBe(TREND_SPAN_THREE_DAYS);
  expect(formatTrendSpan(FOUR_DAY_SPAN)).toBe(TREND_SPAN_FOUR_DAYS);
  expect(formatTrendSpan(SEVEN_DAY_SPAN)).toBe(TREND_SPAN_SEVEN_DAYS);
});
