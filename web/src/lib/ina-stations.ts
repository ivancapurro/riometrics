import {
  CENTIMETERS_PER_METER,
  INA_SOURCE_LABEL,
  INA_STATIONS_API_PATH,
  PREFECTURA_API_ORIGIN,
  PREFECTURA_PRIMARY_SOURCE_LABEL,
  PREFECTURA_SOURCE,
  STATIONS_MAP_FOOTER_TEXT,
  STATIONS_MAP_NO_DATA_TEXT,
  STATIONS_MAP_STALE_TEXT,
  UPSTREAM_NO_LEVELS_TEXT,
} from "./constants";
import type { CurrentReadingState } from "./current-reading";
import { formatHeightMeters } from "./height-centimeters";
import { isStaleReading } from "./reading-age";
import { formatInaTimestamp } from "./river-page-view";
import { riverStatus } from "./river-status";
import type { City, PrimarySource } from "./types";

export type InaStationLevels = {
  alertMeters: number;
  evacuationMeters: number;
};

export type InaStationTrend = "up" | "down" | "steady";

export type InaStationLatest = {
  meters: number;
  observedAt: string;
  /** Only the page's own city can carry another source; the endpoint serves INA readings. */
  source?: PrimarySource;
};

export type InaStationRecord = {
  slug: string;
  name: string;
  river: string;
  lon: number;
  lat: number;
  levels: InaStationLevels | null;
  latest: InaStationLatest | null;
  trend?: InaStationTrend | null;
};

const SOURCE_LABELS: Record<PrimarySource, string> = {
  ina: INA_SOURCE_LABEL,
  prefectura: PREFECTURA_PRIMARY_SOURCE_LABEL,
};

export type StationTone = "below" | "alert" | "evacuation" | "stale" | "nodata" | "nolevels";

export type StationMapItem = {
  slug: string;
  name: string;
  river: string;
  lon: number;
  lat: number;
  tone: StationTone;
  heightText: string;
  timeText: string | null;
  sourceLabel: string;
  statusLabel: string;
  highlighted: boolean;
  trend: InaStationTrend | null | undefined;
};

export function inaStationsApiUrl(origin: string = PREFECTURA_API_ORIGIN): string {
  return `${origin}${INA_STATIONS_API_PATH}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isValidLevels(value: unknown): value is InaStationLevels | null {
  if (value === null) {
    return true;
  }
  return (
    isRecord(value) && isFiniteNumber(value.alertMeters) && isFiniteNumber(value.evacuationMeters)
  );
}

function isValidLatest(value: unknown): value is InaStationLatest | null {
  if (value === null) {
    return true;
  }
  return (
    isRecord(value) &&
    isFiniteNumber(value.meters) &&
    typeof value.observedAt === "string" &&
    !Number.isNaN(Date.parse(value.observedAt))
  );
}

function normalizeTrend(value: unknown): InaStationTrend | null | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (value === "up" || value === "down" || value === "steady") {
    return value;
  }
  return null;
}

function isValidStationRecord(value: unknown): value is InaStationRecord {
  if (!isRecord(value)) {
    return false;
  }
  return (
    typeof value.slug === "string" &&
    typeof value.name === "string" &&
    typeof value.river === "string" &&
    isFiniteNumber(value.lon) &&
    isFiniteNumber(value.lat) &&
    isValidLevels(value.levels) &&
    isValidLatest(value.latest)
  );
}

function sanitizeStationTrend(station: InaStationRecord): InaStationRecord {
  if (!("trend" in station) || station.trend === undefined || station.trend === null) {
    return station;
  }
  const normalized = normalizeTrend(station.trend);
  return normalized === station.trend ? station : { ...station, trend: normalized };
}

export function parseInaStationsPayload(payload: unknown): InaStationRecord[] | null {
  if (!isRecord(payload) || payload.source !== "INA" || !Array.isArray(payload.stations)) {
    return null;
  }
  if (!payload.stations.every(isValidStationRecord)) {
    return null;
  }
  return payload.stations.map(sanitizeStationTrend);
}

function resolveStationTone(
  centimeters: number,
  observedAt: Date,
  levels: InaStationLevels | null,
  now: Date,
): { tone: StationTone; statusLabel: string } {
  if (isStaleReading(now.getTime() - observedAt.getTime())) {
    return { tone: "stale", statusLabel: STATIONS_MAP_STALE_TEXT };
  }
  const status = riverStatus(
    centimeters,
    levels === null
      ? null
      : {
          alertCm: Math.round(levels.alertMeters * CENTIMETERS_PER_METER),
          evacuationCm: Math.round(levels.evacuationMeters * CENTIMETERS_PER_METER),
        },
  );
  if (status === null) {
    return { tone: "nolevels", statusLabel: UPSTREAM_NO_LEVELS_TEXT };
  }
  return { tone: status.level, statusLabel: status.label };
}

function toStationMapItem(
  station: InaStationRecord,
  currentCitySlug: string,
  now: Date,
): StationMapItem {
  const highlighted = station.slug === currentCitySlug;
  const trend = normalizeTrend(station.trend);
  if (station.latest === null) {
    return {
      slug: station.slug,
      name: station.name,
      river: station.river,
      lon: station.lon,
      lat: station.lat,
      tone: "nodata",
      heightText: STATIONS_MAP_NO_DATA_TEXT,
      timeText: null,
      sourceLabel: INA_SOURCE_LABEL,
      statusLabel: STATIONS_MAP_NO_DATA_TEXT,
      highlighted,
      trend,
    };
  }
  const observedAt = new Date(station.latest.observedAt);
  const centimeters = Math.round(station.latest.meters * CENTIMETERS_PER_METER);
  const { tone, statusLabel } = resolveStationTone(centimeters, observedAt, station.levels, now);
  return {
    slug: station.slug,
    name: station.name,
    river: station.river,
    lon: station.lon,
    lat: station.lat,
    tone,
    heightText: formatHeightMeters(centimeters),
    timeText: formatInaTimestamp(observedAt),
    sourceLabel: SOURCE_LABELS[station.latest.source ?? "ina"],
    statusLabel,
    highlighted,
    trend,
  };
}

export function buildStationMapItems(input: {
  stations: readonly InaStationRecord[];
  currentCitySlug: string;
  now: Date;
}): StationMapItem[] {
  return input.stations.map((station) =>
    toStationMapItem(station, input.currentCitySlug, input.now),
  );
}

/** The city of the page shows the page's current reading; the other stations keep their INA one. */
export function withCityReading(input: {
  stations: readonly InaStationRecord[];
  citySlug: string;
  current: CurrentReadingState;
}): readonly InaStationRecord[] {
  const { stations, citySlug, current } = input;
  if (current.kind !== "reading") {
    return stations;
  }
  const latest = {
    meters: current.reading.centimeters / CENTIMETERS_PER_METER,
    observedAt: current.reading.observedAtUtc,
    source: current.source,
  };
  return stations.map((station) => (station.slug === citySlug ? { ...station, latest } : station));
}

export function stationsMapFooterText(input: {
  stations: readonly InaStationRecord[];
  city: City;
  current: CurrentReadingState;
}): string {
  const { stations, city, current } = input;
  const showsPrefectura =
    current.kind === "reading" &&
    current.source === "prefectura" &&
    stations.some((station) => station.slug === city.slug);
  return showsPrefectura
    ? `${STATIONS_MAP_FOOTER_TEXT} ${city.name}: ${PREFECTURA_SOURCE}.`
    : STATIONS_MAP_FOOTER_TEXT;
}
