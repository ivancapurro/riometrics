import { MS_PER_HOUR, SERIES_18_ID } from "../lib/constants";
import type { ForecastRun } from "../lib/forecast19";
import type { BuildRiverPageInput, MorningReading, Verification } from "../lib/types";
import calibrados19 from "./fixtures/ina-calibrados-19.json";

const READING_MORNING_UTC = "2026-10-22T09:00:00.000Z";
const FRESH_READING_AGE_HOURS = 16;
const FORECAST_CALIBRADO_ID = 289;
const FORECAST_SERIES_ID = 1540;

export type ForecastHour = {
  timestart: string;
  lower: number;
  mean: number;
  upper: number;
};

export type RawForecastRow = { timestart: string; valor: number | string };

export type RawForecastSeries = {
  series_id: number;
  qualifier: string;
  pronosticos: readonly RawForecastRow[];
};

export type RawForecastCorrida = {
  id: number;
  forecast_date: string;
  series: readonly RawForecastSeries[];
};

export function readForecastFixture(): string {
  return JSON.stringify(calibrados19);
}

export function forecastRun(overrides: Partial<ForecastRun> = {}): ForecastRun {
  return {
    issuedDate: "2026-10-30",
    points: [
      { date: "2026-11-03", lowerCm: 640, meanCm: 684, upperCm: 730 },
      { date: "2026-11-10", lowerCm: 510, meanCm: 557, upperCm: 600 },
    ],
    ...overrides,
  };
}

export function forecastCorrida(
  forecastDate: string,
  series: readonly RawForecastSeries[],
): RawForecastCorrida {
  return { id: 1240337, forecast_date: forecastDate, series };
}

export function forecastBands(hours: readonly ForecastHour[]): RawForecastSeries[] {
  return [
    forecastSeries(
      "inferior",
      hours.map((hour) => row(hour.timestart, hour.lower)),
    ),
    forecastSeries(
      "medio",
      hours.map((hour) => row(hour.timestart, hour.mean)),
    ),
    forecastSeries(
      "superior",
      hours.map((hour) => row(hour.timestart, hour.upper)),
    ),
  ];
}

export function forecastSeries(
  qualifier: string,
  pronosticos: readonly RawForecastRow[],
): RawForecastSeries {
  return { series_id: FORECAST_SERIES_ID, qualifier, pronosticos };
}

export function forecastPayload(corridas: readonly (RawForecastCorrida | null)[]): string {
  return JSON.stringify(
    corridas.map((corrida) => ({
      id: FORECAST_CALIBRADO_ID,
      nombre: "tabprono_central",
      corrida,
    })),
  );
}

function row(timestart: string, valor: number): RawForecastRow {
  return { timestart, valor };
}

export function reading(overrides: Partial<MorningReading> = {}): MorningReading {
  return {
    height: "7,77",
    calendarDate: "2026-10-22",
    ...overrides,
  };
}

export function pageInput(overrides: Partial<BuildRiverPageInput> = {}): BuildRiverPageInput {
  return {
    reading: reading(),
    trendBase: null,
    now: msAfterMorning(FRESH_READING_AGE_HOURS * MS_PER_HOUR),
    verification: succeededVerification(),
    ...overrides,
  };
}

export function rawObservation(
  input: { timestart?: string; valorText?: string; seriesId?: number; nombre?: string } = {},
): string {
  const timestart = input.timestart ?? "2026-10-22T03:00:00.000Z";
  const valorText = input.valorText ?? "7.77";
  const seriesId = input.seriesId ?? SERIES_18_ID;
  const nombre = input.nombre === undefined ? "" : `,"nombre":${JSON.stringify(input.nombre)}`;
  return `{"series_id":${seriesId},"timestart":${JSON.stringify(timestart)},"valor":${valorText}${nombre}}`;
}

export function rawSeries(points: readonly string[]): string {
  return `[${points.join(",")}]`;
}

export function succeededVerification(at = new Date("2026-10-22T18:17:00.000Z")): Verification {
  return { at, outcome: "succeeded" };
}

export function msAfterMorning(milliseconds: number): Date {
  return new Date(Date.parse(READING_MORNING_UTC) + milliseconds);
}
