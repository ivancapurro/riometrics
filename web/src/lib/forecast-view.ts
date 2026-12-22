import { artCalendarDate } from "./art-time";
import { calendarDaysBetween, formatDayMonth } from "./calendar-date";
import {
  FORECAST_EMITTED_LEAD,
  FORECAST_HORIZON_LEAD,
  FORECAST_STALE_AFTER_DAYS,
  FORECAST_STALE_LEAD,
} from "./constants";
import { formatHeightMeters } from "./height-centimeters";
import { formatNumberUnit } from "./number-unit";
import { siglaLabel } from "./siglas";
import type { City, ForecastPoint, ForecastRun } from "./types";

export type ForecastNoneView = { kind: "none" };

export type ForecastCurrentView = {
  kind: "current";
  emittedLine: string;
  staleWarning: string | null;
  pointLines: readonly string[];
};

export type ForecastView = ForecastNoneView | ForecastCurrentView;

export type ForecastViewInput = {
  run: ForecastRun;
  now: Date;
};

export function buildForecastView(input: ForecastViewInput): ForecastView {
  const today = artCalendarDate(input.now);
  const upcoming = upcomingPoints(input.run, today);
  if (upcoming.length === 0) {
    return { kind: "none" };
  }
  return {
    kind: "current",
    emittedLine: emittedLine(input.run.issuedDate),
    staleWarning: staleWarning(input.run.issuedDate, today),
    pointLines: upcoming.map(pointLine),
  };
}

export function upcomingPoints(run: ForecastRun, today: string): ForecastPoint[] {
  return run.points.filter((point) => point.date >= today);
}

export function forecastScopeText(city: City): string | null {
  const source = city.forecast;
  if (source === null) {
    return null;
  }
  const horizon = `${FORECAST_HORIZON_LEAD} ${formatNumberUnit(source.horizonDays, "días")}.`;
  if (source.stationName === city.name) {
    return horizon;
  }
  return `${horizon} ${city.name} no tiene pronóstico propio, así que se usa el de ${source.stationName}.`;
}

export function forecastSourceText(city: City): string | null {
  if (city.forecast === null) {
    return null;
  }
  return `Fuente: ${siglaLabel("INA")}, tendencia para ${city.forecast.stationName}.`;
}

export function forecastScaleNoteText(city: City): string | null {
  const source = city.forecast;
  if (source === null || source.stationName === city.name) {
    return null;
  }
  return `Ojo: la tendencia es de la escala de ${source.stationName}, no de ${city.name}. Las dos escalas no miden lo mismo, así que puede haber un salto de algunos centímetros entre una y otra.`;
}

function emittedLine(issuedDate: string): string {
  return `${FORECAST_EMITTED_LEAD} ${formatDayMonth(issuedDate)}.`;
}

function staleWarning(issuedDate: string, today: string): string | null {
  if (calendarDaysBetween(today, issuedDate) <= FORECAST_STALE_AFTER_DAYS) {
    return null;
  }
  return `${FORECAST_STALE_LEAD} ${formatDayMonth(issuedDate)}.`;
}

export function pointLine(point: ForecastPoint): string {
  const lower = formatHeightMeters(point.lowerCm);
  const upper = formatHeightMeters(point.upperCm);
  const mean = formatHeightMeters(point.meanCm);
  return `${formatDayMonth(point.date)}: entre ${lower} y ${upper} (valor medio ${mean})`;
}
