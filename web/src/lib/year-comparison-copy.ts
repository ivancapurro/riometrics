import type { AnnualPeak } from "./annual-peaks";
import { formatDayMonth, parseCalendarDate } from "./calendar-date";
import { PREFECTURA_PRIMARY_SOURCE_LABEL } from "./constants";
import { formatHeightMeters } from "./height-centimeters";
import type { PrimarySource } from "./types";
import { type ComparisonValue, chosenPastDay } from "./year-comparison";

export const COMPARISON_TITLE = "Hoy contra otros años";

const SELECTED_DAY_TITLE_LEAD = "El ";
const SELECTED_DAY_TITLE_TAIL = " contra otros años";

export function comparisonHeading(day: string | null, today: string): string {
  const pastDay = chosenPastDay(day, today);
  if (pastDay === null) {
    return COMPARISON_TITLE;
  }
  return `${SELECTED_DAY_TITLE_LEAD}${formatDayMonth(pastDay)}${SELECTED_DAY_TITLE_TAIL}`;
}

const PEAKS_TITLE_LEAD = "Picos anuales del INA (Inst. Nacional del Agua) en Paso de la Patria";

export function peaksTitle(rows: readonly { year: number }[]): string {
  const first = rows[0];
  if (first === undefined) {
    return PEAKS_TITLE_LEAD;
  }
  return `${PEAKS_TITLE_LEAD} (desde ${first.year})`;
}

export const SCALE_ZERO_NOTE =
  "No está confirmado que el cero de la escala de Paso de la Patria sea el mismo desde 1956. Las alturas de años viejos pueden no ser comparables con las de hoy.";
export const MISSING_DAY_TEXT = "sin dato";
export const COMPARISON_UNAVAILABLE_TEXT = "Sin dato del INA";
export const INCOMPLETE_YEAR_NOTE = "año incompleto: el pico real pudo ser mayor";
export const COMPARISON_LOADING_TEXT = "Cargando la comparación del INA.";
export const IN_PROGRESS_LABEL = "en curso";

const LAST_READING_NOTICE_LEAD = "Sin lectura de hoy: comparamos el";
const LAST_READING_NOTICE_TAIL: Record<PrimarySource, string> = {
  ina: "la última lectura del INA.",
  prefectura: `la última lectura de ${PREFECTURA_PRIMARY_SOURCE_LABEL}.`,
};
export const PREFECTURA_PEAK_NOTE = `lectura de ${PREFECTURA_PRIMARY_SOURCE_LABEL}`;

export function formatDayMonthYear(value: string): string {
  const date = parseCalendarDate(value);
  return `${formatDayMonth(value)}/${date.year}`;
}

export function formatComparisonLine(label: string, value: ComparisonValue): string {
  switch (value.kind) {
    case "height":
      return `${label}: ${formatHeightMeters(value.centimeters)}`;
    case "missing":
      return `${label}: ${MISSING_DAY_TEXT}`;
    case "unavailable":
      return `${label}: ${COMPARISON_UNAVAILABLE_TEXT}`;
    default: {
      const exhaustive: never = value;
      return exhaustive;
    }
  }
}

export function formatPeakRow(peak: AnnualPeak): string {
  const height = formatHeightMeters(peak.centimeters);
  if (peak.inProgress) {
    return inProgressRow(peak, height);
  }
  return `${peak.year}: ${height} (${formatDayMonth(peak.date)})`;
}

export function formatIncompleteNote(peak: AnnualPeak): string | null {
  if (!peak.incomplete) {
    return null;
  }
  return INCOMPLETE_YEAR_NOTE;
}

export function formatLastReadingNotice(calendarDate: string, source: PrimarySource): string {
  const day = formatDayMonth(calendarDate);
  return `${LAST_READING_NOTICE_LEAD} ${day}, ${LAST_READING_NOTICE_TAIL[source]}`;
}

function inProgressRow(peak: AnnualPeak, height: string): string {
  const through = peak.throughDate ?? peak.date;
  return `${peak.year} (${IN_PROGRESS_LABEL}): ${height} hasta el ${formatDayMonth(through)}`;
}
