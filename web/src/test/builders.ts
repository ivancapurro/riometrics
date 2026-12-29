import type { AnnualPeak, AnnualPeakCatalog } from "../lib/annual-peaks";
import { findCity } from "../lib/cities";
import type { CityStore } from "../lib/city-storage";
import { DEFAULT_CITY_SLUG, MS_PER_HOUR } from "../lib/constants";
import type { CurrentReading } from "../lib/current-reading";
import type {
  BuildRiverPageInput,
  City,
  ForecastRun,
  MorningReading,
  PrimarySource,
  SeriesReading,
  Verification,
} from "../lib/types";
import calibrados19 from "./fixtures/ina-calibrados-19.json";
import calibrados19Nov3 from "./fixtures/ina-calibrados-19-2026-11-03.json";
import calibrados57 from "./fixtures/ina-calibrados-57.json";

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

export function readNovember3ForecastFixture(): string {
  return JSON.stringify(calibrados19Nov3);
}

export function readParaguayForecastFixture(): string {
  return JSON.stringify(calibrados57);
}

export function requireCity(slug: string): City {
  const city = findCity(slug);
  if (city === null) {
    throw new Error(`Test city ${slug} is not in the catalog`);
  }
  return city;
}

export function cityFactory(overrides: Partial<City> = {}): City {
  return { ...requireCity(DEFAULT_CITY_SLUG), ...overrides };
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
    levels: cityFactory().levels,
    stationSlug: null,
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
  const seriesId = input.seriesId ?? cityFactory().seriesId;
  const nombre = input.nombre === undefined ? "" : `,"nombre":${JSON.stringify(input.nombre)}`;
  return `{"series_id":${seriesId},"timestart":${JSON.stringify(timestart)},"valor":${valorText}${nombre}}`;
}

export function rawSeries(points: readonly string[]): string {
  return `[${points.join(",")}]`;
}

export function memoryCityStore(): CityStore {
  const items = new Map<string, string>();
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => {
      items.set(key, value);
    },
  };
}

export function succeededVerification(at = new Date("2026-10-22T18:17:00.000Z")): Verification {
  return { at, outcome: "succeeded" };
}

export function msAfterMorning(milliseconds: number): Date {
  return new Date(Date.parse(READING_MORNING_UTC) + milliseconds);
}

export function currentReading(
  overrides: Partial<SeriesReading> & { source?: PrimarySource } = {},
): CurrentReading {
  const { source = "prefectura", ...reading } = overrides;
  return {
    kind: "reading",
    source,
    reading: {
      centimeters: 861,
      calendarDate: "2026-12-21",
      observedAtUtc: "2026-12-22T00:00:00.000Z",
      ...reading,
    },
  };
}

const PEAK_ON_NOV_9: Partial<AnnualPeak> = {
  centimeters: 777,
  date: "2026-10-23",
  throughDate: "2026-11-09",
};

/** Paso de la Patria's catalog as it was on 09/11/2026, so new INA data does not move the tests. */
export function pasoCatalogOnNov9(catalog: AnnualPeakCatalog): AnnualPeakCatalog {
  return {
    ...catalog,
    peaks: catalog.peaks.map((peak) => (peak.inProgress ? { ...peak, ...PEAK_ON_NOV_9 } : peak)),
  };
}
