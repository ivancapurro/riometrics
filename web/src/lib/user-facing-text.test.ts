import { expect, test } from "vitest";

import {
  EMPTY_READINGS_TEXT,
  INA_UNAVAILABLE_TEXT,
  LOADING_TEXT,
  PAGE_TITLE,
  RECENT_AGE_LABEL,
  RETRY_LABEL,
  VERIFICATION_LABEL,
} from "./constants";
import { formatReferenceLevelsLine } from "./reference-levels";
import { formatStaleWarning } from "./stale-warning";

const STALE_EXAMPLE_DATE = "2026-09-01";
const REFERENCE_LINE = "Alerta 6,50\u00A0m · Evacuación 7,00\u00A0m (fuente: INA)";
const STALE_WARNING_ON_1_SEPTEMBER =
  "Dato viejo: la última lectura del INA es del 01/09. La altura real puede ser otra.";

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
