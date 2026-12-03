import { LEVEL_MAX_METERS, LEVEL_MIN_METERS } from "./ina/constants.js";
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
} from "./ina-stations-types.js";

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

export function parseInaObservations(text: string, now: Date): Map<number, InaStationLatest> {
  const payload = parseJsonPayload(text, "observations");
  if (!Array.isArray(payload)) {
    throw new InaPayloadError("Observations payload is not an array");
  }
  const nowMs = now.getTime();
  const latestById = new Map<number, InaStationLatest>();
  for (const row of payload) {
    const parsed = parseObservationRow(row, nowMs);
    if (parsed === null) {
      continue;
    }
    const existing = latestById.get(parsed.seriesId);
    if (
      existing === undefined ||
      Date.parse(parsed.latest.observedAt) > Date.parse(existing.observedAt)
    ) {
      latestById.set(parsed.seriesId, parsed.latest);
    }
  }
  return latestById;
}

export function assembleInaStationsResponse(
  geoById: ReadonlyMap<number, ParsedStationGeo>,
  latestById: ReadonlyMap<number, InaStationLatest> | null,
): InaStationsResponse {
  const stations: InaStationItem[] = [];
  for (const spec of INA_STATION_ALLOWLIST) {
    const geo = geoById.get(spec.id);
    if (geo === undefined) {
      continue;
    }
    stations.push({
      slug: spec.slug,
      name: spec.name,
      river: spec.river,
      lon: geo.lon,
      lat: geo.lat,
      levels: geo.levels,
      latest: latestById?.get(spec.id) ?? null,
    });
  }
  return { source: INA_STATIONS_SOURCE, stations };
}
