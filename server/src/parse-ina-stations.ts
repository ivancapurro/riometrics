import { artCalendarDate } from "./ina/art-time.js";
import { CENTIMETERS_PER_METER, LEVEL_MAX_METERS, LEVEL_MIN_METERS } from "./ina/constants.js";
import { toUtcIso } from "./ina/utc-instant.js";
import {
  INA_STATION_ALLOWLIST,
  INA_STATIONS_BBOX,
  INA_STATIONS_SOURCE,
} from "./ina-stations-constants.js";
import type {
  InaStationItem,
  InaStationLatest,
  InaStationLevels,
  InaStationsResponse,
  InaStationTrend,
} from "./ina-stations-types.js";

export type InaStationObservationSummary = {
  latest: InaStationLatest;
  trend: InaStationTrend | null;
};

export type ParsedStationGeo = {
  id: number;
  lon: number;
  lat: number;
  levels: InaStationLevels | null;
};

export class InaPayloadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InaPayloadError";
  }
}

const ALLOWLIST_IDS = new Set(INA_STATION_ALLOWLIST.map((station) => station.id));

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseJsonPayload(text: string, label: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new InaPayloadError(`Invalid ${label} JSON`);
  }
}

function parseCoordinates(geometry: unknown): { lon: number; lat: number } | null {
  if (!isRecord(geometry) || geometry.type !== "Point" || !Array.isArray(geometry.coordinates)) {
    return null;
  }
  const [lon, lat] = geometry.coordinates;
  if (
    typeof lon !== "number" ||
    typeof lat !== "number" ||
    !Number.isFinite(lon) ||
    !Number.isFinite(lat)
  ) {
    return null;
  }
  if (
    lon < INA_STATIONS_BBOX.minLon ||
    lon > INA_STATIONS_BBOX.maxLon ||
    lat < INA_STATIONS_BBOX.minLat ||
    lat > INA_STATIONS_BBOX.maxLat
  ) {
    return null;
  }
  return { lon, lat };
}

function parseLevels(properties: Record<string, unknown>): InaStationLevels | null {
  const alertMeters = properties.nivel_alerta;
  const evacuationMeters = properties.nivel_evacuacion;
  if (
    typeof alertMeters !== "number" ||
    typeof evacuationMeters !== "number" ||
    !Number.isFinite(alertMeters) ||
    !Number.isFinite(evacuationMeters)
  ) {
    return null;
  }
  if (alertMeters <= 0 || evacuationMeters <= 0 || alertMeters >= evacuationMeters) {
    return null;
  }
  return { alertMeters, evacuationMeters };
}

function parseGeoFeature(feature: unknown): ParsedStationGeo | null {
  if (!isRecord(feature) || feature.type !== "Feature" || !isRecord(feature.properties)) {
    return null;
  }
  const id = feature.properties.id;
  if (typeof id !== "number" || !Number.isInteger(id) || !ALLOWLIST_IDS.has(id)) {
    return null;
  }
  const coords = parseCoordinates(feature.geometry);
  if (coords === null) {
    return null;
  }
  return {
    id,
    lon: coords.lon,
    lat: coords.lat,
    levels: parseLevels(feature.properties),
  };
}

export function parseInaStationsGeoJson(text: string): Map<number, ParsedStationGeo> {
  const payload = parseJsonPayload(text, "GeoJSON");
  if (
    !isRecord(payload) ||
    payload.type !== "FeatureCollection" ||
    !Array.isArray(payload.features)
  ) {
    throw new InaPayloadError("GeoJSON payload is not a FeatureCollection");
  }
  const result = new Map<number, ParsedStationGeo>();
  for (const feature of payload.features) {
    const parsed = parseGeoFeature(feature);
    if (parsed !== null) {
      result.set(parsed.id, parsed);
    }
  }
  return result;
}

function parseObservationRow(
  row: unknown,
  nowMs: number,
): { seriesId: number; latest: InaStationLatest } | null {
  if (!isRecord(row)) {
    return null;
  }
  const seriesId = row.series_id;
  const valor = row.valor;
  const timestart = row.timestart;
  if (
    typeof seriesId !== "number" ||
    !Number.isInteger(seriesId) ||
    !ALLOWLIST_IDS.has(seriesId) ||
    typeof valor !== "number" ||
    !Number.isFinite(valor) ||
    valor < LEVEL_MIN_METERS ||
    valor > LEVEL_MAX_METERS ||
    typeof timestart !== "string"
  ) {
    return null;
  }
  const observedAt = toUtcIso(timestart);
  if (observedAt === null || Date.parse(observedAt) > nowMs) {
    return null;
  }
  return { seriesId, latest: { meters: valor, observedAt } };
}

function pickLatestObservation(
  current: InaStationLatest | undefined,
  candidate: InaStationLatest,
): InaStationLatest {
  if (current === undefined || Date.parse(candidate.observedAt) > Date.parse(current.observedAt)) {
    return candidate;
  }
  return current;
}

function collectLatestByDay(
  payload: readonly unknown[],
  nowMs: number,
): Map<number, Map<string, InaStationLatest>> {
  const bySeries = new Map<number, Map<string, InaStationLatest>>();
  for (const row of payload) {
    const parsed = parseObservationRow(row, nowMs);
    if (parsed === null) {
      continue;
    }
    const day = artCalendarDate(new Date(parsed.latest.observedAt));
    let byDay = bySeries.get(parsed.seriesId);
    if (byDay === undefined) {
      byDay = new Map<string, InaStationLatest>();
      bySeries.set(parsed.seriesId, byDay);
    }
    byDay.set(day, pickLatestObservation(byDay.get(day), parsed.latest));
  }
  return bySeries;
}

function newestDay(days: Iterable<string>, beforeDay?: string): string | null {
  let newest: string | null = null;
  for (const day of days) {
    if (beforeDay !== undefined && day >= beforeDay) {
      continue;
    }
    if (newest === null || day > newest) {
      newest = day;
    }
  }
  return newest;
}

function trendFromDeltaCm(deltaCm: number): InaStationTrend {
  if (deltaCm > 0) {
    return "up";
  }
  if (deltaCm < 0) {
    return "down";
  }
  return "steady";
}

function summarizeDailyObservations(
  byDay: ReadonlyMap<string, InaStationLatest>,
): InaStationObservationSummary | null {
  const latestDay = newestDay(byDay.keys());
  if (latestDay === null) {
    return null;
  }
  const latest = byDay.get(latestDay);
  if (latest === undefined) {
    return null;
  }
  const previousDay = newestDay(byDay.keys(), latestDay);
  const previous = previousDay === null ? undefined : byDay.get(previousDay);
  if (previous === undefined) {
    return { latest, trend: null };
  }
  const latestCm = Math.round(latest.meters * CENTIMETERS_PER_METER);
  const previousCm = Math.round(previous.meters * CENTIMETERS_PER_METER);
  return { latest, trend: trendFromDeltaCm(latestCm - previousCm) };
}

export function parseInaObservationsWithTrend(
  text: string,
  now: Date,
): Map<number, InaStationObservationSummary> {
  const payload = parseJsonPayload(text, "observations");
  if (!Array.isArray(payload)) {
    throw new InaPayloadError("Observations payload is not an array");
  }
  const bySeries = collectLatestByDay(payload, now.getTime());
  const summaries = new Map<number, InaStationObservationSummary>();
  for (const [seriesId, byDay] of bySeries) {
    const summary = summarizeDailyObservations(byDay);
    if (summary !== null) {
      summaries.set(seriesId, summary);
    }
  }
  return summaries;
}

export function parseInaObservations(text: string, now: Date): Map<number, InaStationLatest> {
  const summaries = parseInaObservationsWithTrend(text, now);
  const latestById = new Map<number, InaStationLatest>();
  for (const [seriesId, summary] of summaries) {
    latestById.set(seriesId, summary.latest);
  }
  return latestById;
}

function resolveStationObservation(
  entry: InaStationObservationSummary | InaStationLatest | undefined,
): { latest: InaStationLatest | null; trend: InaStationTrend | null } {
  if (entry === undefined) {
    return { latest: null, trend: null };
  }
  if ("latest" in entry) {
    return entry;
  }
  return { latest: entry, trend: null };
}

export function assembleInaStationsResponse(
  geoById: ReadonlyMap<number, ParsedStationGeo>,
  observationsById: ReadonlyMap<number, InaStationObservationSummary | InaStationLatest> | null,
): InaStationsResponse {
  const stations: InaStationItem[] = [];
  for (const spec of INA_STATION_ALLOWLIST) {
    const geo = geoById.get(spec.id);
    if (geo === undefined) {
      continue;
    }
    const { latest, trend } = resolveStationObservation(observationsById?.get(spec.id));
    stations.push({
      slug: spec.slug,
      name: spec.name,
      river: spec.river,
      lon: geo.lon,
      lat: geo.lat,
      levels: geo.levels,
      latest,
      trend,
    });
  }
  return { source: INA_STATIONS_SOURCE, stations };
}
