import {
  ART_TIMEZONE_OFFSET,
  GAUGE_HEIGHT_MAX_METERS,
  HEIGHT_MAX_METERS,
  HEIGHT_MIN_METERS,
  HISTORIC_STATION_ID,
  PERIOD_MAX_HOURS,
  PERIOD_MIN_HOURS,
  PORT_NAME,
  PREFECTURA_MONTH_MAP,
  PREFECTURA_STATION_ALLOWLIST,
  PREFECTURA_STATIONS_MAX_ROWS,
  RIVER_NAME,
  SOURCE_ATTRIBUTION,
  VARIATION_MAX_ABS_METERS,
} from "./constants.js";
import { PrefecturaParseError } from "./errors.js";
import { parseHeightCentimeters } from "./ina/height-centimeters.js";
import type { DailyReading } from "./ina/types.js";
import { PREFECTURA_GAUGE_CATALOG } from "./prefectura-gauges.js";
import type {
  PrefecturaEstado,
  PrefecturaGaugeReading,
  PrefecturaReading,
  PrefecturaStationReading,
  PrefecturaStationSpec,
  PrefecturaStationsResponse,
} from "./types.js";

const ISO_CALENDAR_DATE_LENGTH = 10;

type DateTimeComponents = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
};

const PASO_SPEC: PrefecturaStationSpec = {
  slug: "paso-de-la-patria",
  port: PORT_NAME,
  river: RIVER_NAME,
  prefecturaId: HISTORIC_STATION_ID,
};

export function matchesStationRow(rowHtml: string, spec: PrefecturaStationSpec): boolean {
  const portMatch = rowHtml.match(/<th[^>]*data-label="Puerto:"[^>]*>([\s\S]*?)<\/th>/i);
  const riverMatch = rowHtml.match(/<td[^>]*data-label="Río:"[^>]*>([\s\S]*?)<\/td>/i);
  const historicMatch = rowHtml.match(/<a\b[^>]*href="([^"]*)"/i);

  if (!portMatch?.[1] || !riverMatch?.[1] || !historicMatch?.[1]) {
    return false;
  }

  const portText = portMatch[1].trim();
  const riverText = riverMatch[1].trim();
  const href = historicMatch[1];
  const hasStationId = new RegExp(`[?&]id=${spec.prefecturaId}(?:\\D|$)`).test(href);

  return portText === spec.port && riverText === spec.river && hasStationId;
}

function findPasoRow(html: string): string {
  const rowRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  const matches: string[] = [];

  for (const match of html.matchAll(rowRegex)) {
    const rowContent = match[1];
    if (rowContent && matchesStationRow(rowContent, PASO_SPEC)) {
      matches.push(rowContent);
    }
  }

  if (matches.length !== 1) {
    throw new PrefecturaParseError(
      `Expected exactly 1 Paso de la Patria row, found ${matches.length}`,
    );
  }

  return matches[0] as string;
}

export function assertStationsRowCount(rowCount: number): void {
  if (rowCount <= PREFECTURA_STATIONS_MAX_ROWS) {
    return;
  }
  throw new PrefecturaParseError(`Prefectura table exceeds ${PREFECTURA_STATIONS_MAX_ROWS} rows`);
}

export function extractAllRows(html: string): string[] {
  const rowRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  const rows: string[] = [];
  for (const match of html.matchAll(rowRegex)) {
    if (match[1]) {
      rows.push(match[1]);
    }
  }
  return rows;
}

type RowTrend = {
  variation_m: number | null;
  period_h: number | null;
};

const REGEX_METACHARACTERS = /[.*+?^${}()|[\]\\]/g;
const DECIMAL_TWO_PLACES = /^-?\d+(?:\.\d{1,2})?$/;
const HEIGHT_CELL_LABEL = "Ultimo Registro:";
const HEIGHT_CELL_PATTERN = new RegExp(
  `<td[^>]*data-label="${HEIGHT_CELL_LABEL.replace(REGEX_METACHARACTERS, "\\$&")}"[^>]*>([\\s\\S]*?)<\\/td>`,
  "i",
);

export function parseEstadoText(raw: string): PrefecturaEstado | null {
  const upper = raw.toUpperCase();
  if (upper.includes("CRECE")) {
    return "CRECE";
  }
  if (upper.includes("BAJA")) {
    return "BAJA";
  }
  if (upper.includes("ESTAC")) {
    return "ESTACIONARIO";
  }
  return null;
}

export function parseVariationMeters(rowHtml: string): number | null {
  const match = rowHtml.match(/<td[^>]*data-label="Variacion"[^>]*>([\s\S]*?)<\/td>/i);
  if (!match?.[1]) {
    return null;
  }
  const raw = match[1].trim();
  if (!DECIMAL_TWO_PLACES.test(raw)) {
    return null;
  }
  const variation = Number(raw);
  if (Math.abs(variation) > VARIATION_MAX_ABS_METERS) {
    return null;
  }
  return Object.is(variation, -0) ? 0 : variation;
}

function parsePeriodHours(rowHtml: string): number | null {
  const match = rowHtml.match(/<td[^>]*data-label="Periodo"[^>]*>([\s\S]*?)<\/td>/i);
  if (!match?.[1]) {
    return null;
  }
  const raw = match[1].trim();
  if (!/^[1-9]\d*$/.test(raw)) {
    return null;
  }
  const hours = Number(raw);
  if (hours < PERIOD_MIN_HOURS || hours > PERIOD_MAX_HOURS) {
    return null;
  }
  return hours;
}

function extractRowTrend(rowHtml: string): RowTrend {
  const variation_m = parseVariationMeters(rowHtml);
  const period_h = parsePeriodHours(rowHtml);
  if (variation_m === null || period_h === null) {
    return { variation_m: null, period_h: null };
  }
  return { variation_m, period_h };
}

function parseStationRow(
  rows: readonly string[],
  spec: PrefecturaStationSpec,
): PrefecturaStationReading | null {
  const matching = rows.filter((row) => matchesStationRow(row, spec));
  if (matching.length !== 1) {
    return null;
  }
  const rowHtml = matching[0];
  if (!rowHtml) {
    return null;
  }
  try {
    const height_m = extractRowHeight(rowHtml);
    const observed_at_art = extractRowObservedAt(rowHtml);
    return {
      height_m,
      observed_at_art,
      prefectura_id: spec.prefecturaId,
      ...extractRowTrend(rowHtml),
    };
  } catch (error) {
    if (error instanceof PrefecturaParseError) {
      return null;
    }
    throw error;
  }
}

export function parseHeightText(raw: string): number {
  const trimmed = raw.trim();
  const decimalRegex = /^-?\d+(?:\.\d+)?$/;
  if (!decimalRegex.test(trimmed)) {
    throw new PrefecturaParseError(`Invalid height decimal format: "${trimmed}"`);
  }

  const height = Number(trimmed);
  if (!Number.isFinite(height) || height < HEIGHT_MIN_METERS || height > HEIGHT_MAX_METERS) {
    throw new PrefecturaParseError(
      `Height ${height} out of range [${HEIGHT_MIN_METERS}, ${HEIGHT_MAX_METERS}]`,
    );
  }

  return height;
}

function extractRowHeightText(rowHtml: string): string {
  const match = rowHtml.match(HEIGHT_CELL_PATTERN);
  if (!match?.[1]) {
    throw new PrefecturaParseError("Missing Ultimo Registro field");
  }

  return match[1];
}

function extractRowHeight(rowHtml: string): number {
  return parseHeightText(extractRowHeightText(rowHtml));
}

function validateCalendarDateTime(components: DateTimeComponents): void {
  const { year, month, day, hour, minute } = components;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    throw new PrefecturaParseError(`Invalid time: ${hour}:${minute}`);
  }

  const date = new Date(Date.UTC(year, month - 1, day, hour, minute, 0, 0));
  const isConsistent =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day &&
    date.getUTCHours() === hour &&
    date.getUTCMinutes() === minute;

  if (!isConsistent) {
    throw new PrefecturaParseError(`Invalid calendar date: ${year}-${month}-${day}`);
  }
}

export function parseObservedAtText(raw: string): string {
  const text = raw.replace(/<[^>]*>/g, "").trim();
  const dateTimeRegex = /^(\d{2})\/([A-Z]{3})\/(\d{2})\s*-\s*(\d{2})(\d{2})$/;
  const parts = text.match(dateTimeRegex);
  if (!parts) {
    throw new PrefecturaParseError(`Invalid date/time format: "${text}"`);
  }

  const [, dayStr, monthStr, yearStr, hourStr, minStr] = parts;
  if (!dayStr || !monthStr || !yearStr || !hourStr || !minStr) {
    throw new PrefecturaParseError("Date/time parts missing");
  }

  const monthNum = PREFECTURA_MONTH_MAP[monthStr];
  if (!monthNum) {
    throw new PrefecturaParseError(`Unknown month: "${monthStr}"`);
  }

  const year = 2000 + Number(yearStr);
  const month = Number(monthNum);
  const day = Number(dayStr);
  const hour = Number(hourStr);
  const minute = Number(minStr);

  validateCalendarDateTime({ year, month, day, hour, minute });

  return `${year}-${monthNum}-${dayStr}T${hourStr}:${minStr}:00${ART_TIMEZONE_OFFSET}`;
}

function extractRowObservedAt(rowHtml: string): string {
  const match = rowHtml.match(/<td[^>]*data-label="Fecha Hora:"[^>]*>([\s\S]*?)<\/td>/i);
  if (!match?.[1]) {
    throw new PrefecturaParseError("Missing Fecha Hora field");
  }

  return parseObservedAtText(match[1]);
}

export function parsePrefecturaHtml(html: string): PrefecturaReading {
  const row = findPasoRow(html);
  const height_m = extractRowHeight(row);
  const observed_at_art = extractRowObservedAt(row);

  return {
    height_m,
    observed_at_art,
    source: SOURCE_ATTRIBUTION,
  };
}

export function parsePrefecturaPasoDailyReading(html: string): DailyReading {
  const row = findPasoRow(html);
  const rawHeight = extractRowHeightText(row);
  parseHeightText(rawHeight);
  const observedAtArt = extractRowObservedAt(row);
  const parsedCentimeters = parseHeightCentimeters(rawHeight.trim());
  const centimeters = Object.is(parsedCentimeters, -0) ? 0 : parsedCentimeters;

  return {
    calendarDate: observedAtArt.slice(0, ISO_CALENDAR_DATE_LENGTH),
    centimeters,
  };
}

export function parsePrefecturaStationsHtml(html: string): PrefecturaStationsResponse {
  const rows = extractAllRows(html);
  assertStationsRowCount(rows.length);
  const stations: Record<string, PrefecturaStationReading> = {};

  for (const spec of Object.values(PREFECTURA_STATION_ALLOWLIST)) {
    const reading = parseStationRow(rows, spec);
    if (reading) {
      stations[spec.slug] = reading;
    }
  }

  if (Object.keys(stations).length === 0) {
    throw new PrefecturaParseError("No valid allowlisted stations found");
  }

  return {
    stations,
    gauges: parseGaugeMap(rows),
    source: SOURCE_ATTRIBUTION,
  };
}

function parseGaugeMap(rows: readonly string[]): Record<string, PrefecturaGaugeReading> {
  const gauges: Record<string, PrefecturaGaugeReading> = {};
  for (const spec of PREFECTURA_GAUGE_CATALOG) {
    const reading = parseGaugeReading(rows, spec);
    if (reading !== null) {
      gauges[spec.slug] = reading;
    }
  }
  return gauges;
}

function parseGaugeReading(
  rows: readonly string[],
  spec: PrefecturaStationSpec,
): PrefecturaGaugeReading | null {
  const rowHtml = singleMatchingRow(rows, spec);
  if (rowHtml === null) {
    return null;
  }
  const estado = estadoOf(rowHtml);
  if (estado === null) {
    return null;
  }
  return {
    height_m: parseGaugeHeightMeters(rowHtml),
    estado,
    variation_m: parseVariationMeters(rowHtml),
    observed_at_art: observedAtOrNull(rowHtml),
  };
}

function parseGaugeHeightMeters(rowHtml: string): number | null {
  const raw = labeledCell(rowHtml, HEIGHT_CELL_LABEL);
  if (raw === null || !DECIMAL_TWO_PLACES.test(raw)) {
    return null;
  }
  const height = Number(raw);
  if (!Number.isFinite(height) || height < HEIGHT_MIN_METERS || height > GAUGE_HEIGHT_MAX_METERS) {
    return null;
  }
  return Object.is(height, -0) ? 0 : height;
}

function singleMatchingRow(rows: readonly string[], spec: PrefecturaStationSpec): string | null {
  const matching = rows.filter((row) => matchesStationRow(row, spec));
  if (matching.length !== 1) {
    return null;
  }
  return matching[0] ?? null;
}

function estadoOf(rowHtml: string): PrefecturaEstado | null {
  const raw = labeledCell(rowHtml, "Estado:");
  if (raw === null) {
    return null;
  }
  return parseEstadoText(raw);
}

function observedAtOrNull(rowHtml: string): string | null {
  const raw = labeledCell(rowHtml, "Fecha Hora:");
  if (raw === null) {
    return null;
  }
  try {
    return parseObservedAtText(raw);
  } catch (error) {
    if (error instanceof PrefecturaParseError) {
      return null;
    }
    throw error;
  }
}

function labeledCell(rowHtml: string, label: string): string | null {
  const escaped = label.replace(REGEX_METACHARACTERS, "\\$&");
  const pattern = new RegExp(`<td[^>]*data-label="${escaped}"[^>]*>([\\s\\S]*?)<\\/td>`, "i");
  const match = rowHtml.match(pattern);
  if (!match?.[1]) {
    return null;
  }
  const text = match[1].replace(/<[^>]*>/g, "").trim();
  return text.length === 0 ? null : text;
}
