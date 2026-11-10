import { formatArtStamp } from "./art-time";
import { formatDayMonth, parseCalendarDate } from "./calendar-date";
import {
  ART_TIME_ZONE,
  OPEN_METEO_FORECAST_PATH,
  OPEN_METEO_ORIGIN,
  RAIN_CONSULTED_LEAD,
  RAIN_CONSULTED_TAIL,
  RAIN_FORECAST_DAYS,
  RAIN_LATITUDE,
  RAIN_LONGITUDE,
  RAIN_MISSING_TEXT,
  RAIN_PLACE_NAME,
  RAIN_UNIT,
  UPSTREAM_LINE_SEPARATOR,
} from "./constants";
import { InvalidCalendarDateError, RainForecastError } from "./errors";
import { formatNumberUnit } from "./number-unit";

export type RainDay = {
  date: string;
  millimeters: number | null;
};

export type RainForecast = {
  days: readonly RainDay[];
};

const DAILY_FIELD = "precipitation_sum";

export function rainForecastUrl(): string {
  const params = new URLSearchParams({
    latitude: String(RAIN_LATITUDE),
    longitude: String(RAIN_LONGITUDE),
    daily: DAILY_FIELD,
    forecast_days: String(RAIN_FORECAST_DAYS),
    timezone: ART_TIME_ZONE,
  });
  return `${OPEN_METEO_ORIGIN}${OPEN_METEO_FORECAST_PATH}?${params.toString()}`;
}

export function parseRainForecast(payload: unknown): RainForecast {
  const daily = dailyOf(payload);
  const dates = calendarDates(daily.time);
  const millimeters = millimetersOf(daily.precipitation_sum);
  if (dates.length !== RAIN_FORECAST_DAYS || millimeters.length !== RAIN_FORECAST_DAYS) {
    throw new RainForecastError("Open-Meteo daily forecast must cover 7 days");
  }
  return { days: pairDays(dates, millimeters) };
}

export function formatRainDayLine(day: RainDay): string {
  const amount = day.millimeters === null ? RAIN_MISSING_TEXT : formatMillimeters(day.millimeters);
  return `${RAIN_PLACE_NAME}${UPSTREAM_LINE_SEPARATOR}${formatDayMonth(day.date)}: ${amount}`;
}

export function formatRainConsultedLine(instant: Date): string {
  return `${RAIN_CONSULTED_LEAD} ${formatArtStamp(instant)} ${RAIN_CONSULTED_TAIL}`;
}

function formatMillimeters(value: number): string {
  return formatNumberUnit(String(value).replace(".", ","), RAIN_UNIT);
}

type DailyBlock = {
  time: unknown;
  precipitation_sum: unknown;
};

function dailyOf(payload: unknown): DailyBlock {
  if (!isRecord(payload) || !isRecord(payload.daily)) {
    throw new RainForecastError("Open-Meteo forecast has no daily block");
  }
  return { time: payload.daily.time, precipitation_sum: payload.daily.precipitation_sum };
}

function calendarDates(value: unknown): string[] {
  if (!Array.isArray(value)) {
    throw new RainForecastError("Open-Meteo daily time is not a list");
  }
  return value.map(calendarDate);
}

function calendarDate(value: unknown): string {
  if (typeof value !== "string") {
    throw new RainForecastError("Open-Meteo day is not a date");
  }
  try {
    parseCalendarDate(value);
  } catch (error) {
    throw dateError(error, value);
  }
  return value;
}

function dateError(error: unknown, value: string): Error {
  if (error instanceof InvalidCalendarDateError) {
    return new RainForecastError(`Open-Meteo date is not a calendar date: ${value}`);
  }
  if (error instanceof Error) {
    return error;
  }
  return new RainForecastError("Open-Meteo date is not a calendar date");
}

function millimetersOf(value: unknown): (number | null)[] {
  if (!Array.isArray(value)) {
    throw new RainForecastError("Open-Meteo precipitation_sum is not a list");
  }
  return value.map(millimeters);
}

function millimeters(value: unknown): number | null {
  if (value === null) {
    return null;
  }
  if (isMillimeters(value)) {
    return value;
  }
  throw new RainForecastError("Open-Meteo precipitation is not millimeters");
}

function isMillimeters(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function pairDays(dates: readonly string[], millimeters: readonly (number | null)[]): RainDay[] {
  return dates.map((date, index) => ({ date, millimeters: millimetersAt(millimeters, index) }));
}

function millimetersAt(values: readonly (number | null)[], index: number): number | null {
  const value = values[index];
  if (value === undefined) {
    throw new RainForecastError("Open-Meteo day is missing precipitation");
  }
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
