import {
  ART_TIMEZONE_OFFSET,
  HEIGHT_MAX_METERS,
  HEIGHT_MIN_METERS,
  HISTORIC_STATION_ID,
  PORT_NAME,
  RIVER_NAME,
  SOURCE_ATTRIBUTION,
  SPANISH_MONTH_MAP,
} from "./constants.js";
import { PrefecturaParseError } from "./errors.js";
import type { PrefecturaReading } from "./types.js";

type DateTimeComponents = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
};

function isPasoRow(rowHtml: string): boolean {
  const portMatch = rowHtml.match(/<th[^>]*data-label="Puerto:"[^>]*>([\s\S]*?)<\/th>/i);
  const riverMatch = rowHtml.match(/<td[^>]*data-label="Río:"[^>]*>([\s\S]*?)<\/td>/i);
  const historicMatch = rowHtml.match(/<a\b[^>]*href="([^"]*)"/i);

  if (!portMatch?.[1] || !riverMatch?.[1] || !historicMatch?.[1]) {
    return false;
  }

  const portText = portMatch[1].trim();
  const riverText = riverMatch[1].trim();
  const href = historicMatch[1];
  const hasStationId = new RegExp(`[?&]id=${HISTORIC_STATION_ID}(?:\\D|$)`).test(href);

  return portText === PORT_NAME && riverText === RIVER_NAME && hasStationId;
}

function findPasoRow(html: string): string {
  const rowRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  const matches: string[] = [];

  for (const match of html.matchAll(rowRegex)) {
    const rowContent = match[1];
    if (rowContent && isPasoRow(rowContent)) {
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

function extractRowHeight(rowHtml: string): number {
  const match = rowHtml.match(/<td[^>]*data-label="Ultimo Registro:"[^>]*>([\s\S]*?)<\/td>/i);
  if (!match?.[1]) {
    throw new PrefecturaParseError("Missing Ultimo Registro field");
  }

  const raw = match[1].trim();
  const decimalRegex = /^-?\d+(?:\.\d+)?$/;
  if (!decimalRegex.test(raw)) {
    throw new PrefecturaParseError(`Invalid height decimal format: "${raw}"`);
  }

  const height = Number(raw);
  if (!Number.isFinite(height) || height < HEIGHT_MIN_METERS || height > HEIGHT_MAX_METERS) {
    throw new PrefecturaParseError(
      `Height ${height} out of range [${HEIGHT_MIN_METERS}, ${HEIGHT_MAX_METERS}]`,
    );
  }

  return height;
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

function extractRowObservedAt(rowHtml: string): string {
  const match = rowHtml.match(/<td[^>]*data-label="Fecha Hora:"[^>]*>([\s\S]*?)<\/td>/i);
  if (!match?.[1]) {
    throw new PrefecturaParseError("Missing Fecha Hora field");
  }

  const text = match[1].replace(/<[^>]*>/g, "").trim();
  const dateTimeRegex = /^(\d{2})\/([A-Z]{3})\/(\d{2})\s*-\s*(\d{2})(\d{2})$/;
  const parts = text.match(dateTimeRegex);
  if (!parts) {
    throw new PrefecturaParseError(`Invalid date/time format: "${text}"`);
  }

  const [, dayStr, monthStr, yearStr, hourStr, minStr] = parts;
  if (!dayStr || !monthStr || !yearStr || !hourStr || !minStr) {
    throw new PrefecturaParseError("Date/time parts missing");
  }

  const monthNum = SPANISH_MONTH_MAP[monthStr];
  if (!monthNum) {
    throw new PrefecturaParseError(`Unknown Spanish month: "${monthStr}"`);
  }

  const year = 2000 + Number(yearStr);
  const month = Number(monthNum);
  const day = Number(dayStr);
  const hour = Number(hourStr);
  const minute = Number(minStr);

  validateCalendarDateTime({ year, month, day, hour, minute });

  return `${year}-${monthNum}-${dayStr}T${hourStr}:${minStr}:00${ART_TIMEZONE_OFFSET}`;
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
