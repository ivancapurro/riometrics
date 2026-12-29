import { artCalendarDate, formatArtClock } from "./art-time";
import { cityCanonicalUrl } from "./city-metadata";
import {
  CENTIMETERS_PER_METER,
  CITY_OFFICIAL_REFERRAL_TEXT,
  FORECAST_REPORT_URL,
  type HistoryPeriodDays,
  PARAGUAY_GROUP_HINT,
  PREFECTURA_SOURCE,
  UNOFFICIAL_NOTICE_TEXT,
  UPSTREAM_ARROW_DOWN_LABEL,
  UPSTREAM_ARROW_STEADY_LABEL,
  UPSTREAM_ARROW_UP_LABEL,
} from "./constants";
import { type CurrentReading, type CurrentReadingState, currentReadingOf } from "./current-reading";
import { forecastScaleNoteText } from "./forecast-view";
import {
  buildHistorySeries,
  type HistoryPoint,
  type HistorySourceKind,
  historySourceKind,
  mergeCurrentReading,
} from "./history-series";
import { NUMBER_UNIT_SEPARATOR } from "./number-unit";
import { isPrefecturaStale } from "./prefectura";
import { isStaleReading, morningReadingAgeMs } from "./reading-age";
import { clockStampOf } from "./reading-time";
import { riverStatus } from "./river-status";
import { siglaLabel } from "./siglas";
import { formatStaleWarning } from "./stale-warning";
import type {
  City,
  ForecastPoint,
  MorningReading,
  PrimarySource,
  ReadingPageView,
  SeriesReading,
} from "./types";
import type { UpstreamArrow, UpstreamGaugeReading, UpstreamStationView } from "./upstream-stations";

/**
 * The answers an LLM reads. Field names are in Spanish, like the page, and are a public contract:
 * see specs/020-webmcp/spec.md before renaming one.
 */
export type AnswerNotice = {
  aviso: string;
  pagina: string;
};

type CityHeader = {
  ciudad: string;
  rio: string;
  provincia: string;
  nivel_alerta_m: number | null;
  nivel_evacuacion_m: number | null;
};

export type MeasurementAnswer = {
  altura_m: number;
  estado: string | null;
  fecha: string;
  /** Null when the INA publishes the day's reading without an hour. */
  hora_art: string | null;
  fuente: string;
  dato_viejo: boolean;
};

export type CurrentHeightAnswer = CityHeader &
  MeasurementAnswer &
  AnswerNotice & {
    variacion_ina: string | null;
    variacion_prefectura: string | null;
    aviso_dato_viejo: string | null;
  };

export type UpstreamPortAnswer = {
  puerto: string;
  altura_m: number | null;
  movimiento: string;
  variacion_m: number | null;
  fecha: string | null;
  hora_art: string | null;
  dato_viejo: boolean | null;
};

export type UpstreamAnswer = CityHeader &
  AnswerNotice & {
    puertos: readonly UpstreamPortAnswer[];
    orden: string;
    /** Empty for a city away from the confluence of the Paraná and the Paraguay. */
    puertos_rio_paraguay: readonly UpstreamPortAnswer[];
    nota_rio_paraguay: string | null;
    nota: string;
    fuente: string;
  };

export type DayHeightAnswer = {
  fecha: string;
  altura_m: number;
};

export type HistoryAnswer = CityHeader &
  AnswerNotice & {
    dias: HistoryPeriodDays;
    desde: string;
    hasta: string;
    maximo: DayHeightAnswer | null;
    minimo: DayHeightAnswer | null;
    faltan_dias: boolean;
    lectura_actual: MeasurementAnswer | null;
    fuente: string;
    lecturas: readonly DayHeightAnswer[];
  };

export type ForecastPointAnswer = {
  fecha: string;
  minimo_m: number;
  medio_m: number;
  maximo_m: number;
};

export type ForecastAnswer = CityHeader &
  AnswerNotice & {
    escala: string;
    emitida: string;
    aviso_tendencia_vieja: string | null;
    puntos: readonly ForecastPointAnswer[];
    nota_escala: string | null;
    fuente: string;
    informe: string;
  };

export const UPSTREAM_ORDER_TEXT = "Del puerto más lejano al más cercano a la ciudad.";
export const UPSTREAM_SCALE_NOTE_TEXT =
  "Cada puerto mide con su propia escala: compará la variación, no la altura de un puerto con la de otro. Los niveles de alerta y evacuación son los de la ciudad.";

const MOVEMENT_LABELS: Readonly<Record<UpstreamArrow, string>> = {
  up: UPSTREAM_ARROW_UP_LABEL,
  down: UPSTREAM_ARROW_DOWN_LABEL,
  steady: UPSTREAM_ARROW_STEADY_LABEL,
};

export function answerNotice(city: City): AnswerNotice {
  return {
    aviso: `${UNOFFICIAL_NOTICE_TEXT} ${CITY_OFFICIAL_REFERRAL_TEXT}`,
    pagina: cityCanonicalUrl(city.slug),
  };
}

export type CurrentHeightInput = {
  city: City;
  view: ReadingPageView;
  now: Date;
};

/** Null when the page has no current reading, as with a height remembered from an earlier visit. */
export function currentHeightAnswer(input: CurrentHeightInput): CurrentHeightAnswer | null {
  const { city, view, now } = input;
  const current = currentReadingOf(view);
  if (current.kind !== "reading") {
    return null;
  }
  const measurement = measurementAnswer({ city, current, now });
  return {
    ...cityHeader(city),
    ...measurement,
    variacion_ina: plainText(view.trendLine),
    variacion_prefectura: plainText(view.prefecturaTrendLine),
    aviso_dato_viejo: measurement.dato_viejo ? formatStaleWarning(measurement.fecha) : null,
    ...answerNotice(city),
  };
}

export type UpstreamInput = {
  city: City;
  stations: readonly UpstreamStationView[];
  paraguayStations: readonly UpstreamStationView[];
  gauges: Readonly<Record<string, UpstreamGaugeReading>>;
  now: Date;
};

export function upstreamAnswer(input: UpstreamInput): UpstreamAnswer {
  const portOf = (station: UpstreamStationView) =>
    portAnswer(station, input.gauges[station.slug], input.now);
  return {
    ...cityHeader(input.city),
    puertos: input.stations.map(portOf),
    orden: UPSTREAM_ORDER_TEXT,
    puertos_rio_paraguay: input.paraguayStations.map(portOf),
    nota_rio_paraguay: input.paraguayStations.length === 0 ? null : `${PARAGUAY_GROUP_HINT}.`,
    nota: UPSTREAM_SCALE_NOTE_TEXT,
    fuente: PREFECTURA_SOURCE,
    ...answerNotice(input.city),
  };
}

export type HistoryInput = {
  city: City;
  days: HistoryPeriodDays;
  readings: readonly SeriesReading[];
  current: CurrentReadingState;
  now: Date;
};

export function historyAnswer(input: HistoryInput): HistoryAnswer {
  const { city, days, readings, current, now } = input;
  const merged = mergeCurrentReading(readings, current);
  const series = buildHistorySeries({ readings: merged.readings, now, periodDays: days });
  return {
    ...cityHeader(city),
    dias: days,
    desde: series.domainStart,
    hasta: series.domainEnd,
    maximo: series.extremes === null ? null : dayHeight(series.extremes.maximum),
    minimo: series.extremes === null ? null : dayHeight(series.extremes.minimum),
    faltan_dias: series.hasGap,
    lectura_actual: current.kind === "reading" ? measurementAnswer({ city, current, now }) : null,
    fuente: historySource(historySourceKind(series, merged.prefecturaDate)),
    ...answerNotice(city),
    lecturas: series.points.map(dayHeight),
  };
}

export type ForecastInput = {
  city: City;
  stationName: string;
  issuedDate: string;
  points: readonly ForecastPoint[];
  staleWarning: string | null;
};

export function forecastAnswer(input: ForecastInput): ForecastAnswer {
  return {
    ...cityHeader(input.city),
    escala: input.stationName,
    emitida: input.issuedDate,
    aviso_tendencia_vieja: input.staleWarning,
    puntos: input.points.map(forecastPointAnswer),
    nota_escala: forecastScaleNoteText(input.city),
    fuente: siglaLabel("INA"),
    informe: FORECAST_REPORT_URL,
    ...answerNotice(input.city),
  };
}

function cityHeader(city: City): CityHeader {
  return {
    ciudad: city.name,
    rio: city.river,
    provincia: city.province,
    nivel_alerta_m: city.levels === null ? null : meters(city.levels.alertCm),
    nivel_evacuacion_m: city.levels === null ? null : meters(city.levels.evacuationCm),
  };
}

type MeasurementInput = {
  city: City;
  current: CurrentReading;
  now: Date;
};

function measurementAnswer({ city, current, now }: MeasurementInput): MeasurementAnswer {
  const { source, reading } = current;
  return {
    altura_m: meters(reading.centimeters),
    estado: riverStatus(reading.centimeters, city.levels)?.label ?? null,
    fecha: reading.calendarDate,
    hora_art: clockOf(source, reading),
    fuente: sourceName(source),
    dato_viejo: isStale({ source, reading, now }),
  };
}

/** The INA stamps a reading without an hour at 00:00 ART. For Prefectura, 00:00 is a real hour. */
function clockOf(source: PrimarySource, reading: SeriesReading): string | null {
  const stamp =
    source === "ina" ? clockStampOf(asMorningReading(reading)) : new Date(reading.observedAtUtc);
  return stamp === null ? null : formatArtClock(stamp);
}

function asMorningReading(reading: SeriesReading): MorningReading {
  return {
    height: reading.centimeters,
    calendarDate: reading.calendarDate,
    observedAtUtc: reading.observedAtUtc,
  };
}

function historySource(kind: HistorySourceKind): string {
  const ina = siglaLabel("INA");
  return kind === "ina-and-prefectura" ? `${ina}; última lectura: ${PREFECTURA_SOURCE}` : ina;
}

function sourceName(source: PrimarySource): string {
  switch (source) {
    case "ina":
      return siglaLabel("INA");
    case "prefectura":
      return PREFECTURA_SOURCE;
    default: {
      const exhaustive: never = source;
      return exhaustive;
    }
  }
}

function isStale(input: { source: PrimarySource; reading: SeriesReading; now: Date }): boolean {
  switch (input.source) {
    case "ina":
      return isStaleReading(morningReadingAgeMs(asMorningReading(input.reading), input.now));
    case "prefectura":
      return isPrefecturaStale(new Date(input.reading.observedAtUtc), input.now);
    default: {
      const exhaustive: never = input.source;
      return exhaustive;
    }
  }
}

function portAnswer(
  station: UpstreamStationView,
  gauge: UpstreamGaugeReading | undefined,
  now: Date,
): UpstreamPortAnswer {
  const observedAt = gauge?.observedAt ?? null;
  return {
    puerto: station.name,
    altura_m: gauge?.heightM ?? null,
    movimiento: MOVEMENT_LABELS[station.arrow],
    variacion_m: gauge?.variationM ?? null,
    fecha: observedAt === null ? null : artCalendarDate(observedAt),
    hora_art: observedAt === null ? null : formatArtClock(observedAt),
    dato_viejo: observedAt === null ? null : isPrefecturaStale(observedAt, now),
  };
}

function dayHeight(point: HistoryPoint): DayHeightAnswer {
  return { fecha: point.date, altura_m: meters(point.centimeters) };
}

function forecastPointAnswer(point: ForecastPoint): ForecastPointAnswer {
  return {
    fecha: point.date,
    minimo_m: meters(point.lowerCm),
    medio_m: meters(point.meanCm),
    maximo_m: meters(point.upperCm),
  };
}

function meters(centimeters: number): number {
  return centimeters / CENTIMETERS_PER_METER;
}

function plainText(line: string | null): string | null {
  return line === null ? null : line.replaceAll(NUMBER_UNIT_SEPARATOR, " ");
}
