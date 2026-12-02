import {
  PREFECTURA_API_ORIGIN,
  PREFECTURA_HISTORY_API_PATH,
  PREFECTURA_STATION_IDS,
  type PrefecturaHistoryDays,
} from "./constants";
import { PrefecturaError } from "./errors";
import { isRecord, parseHeightMeters, parseObservedAtArt, parseSource } from "./prefectura";

export type PrefecturaHistoryPoint = {
  observedAt: Date;
  centimeters: number;
  alertCm: number | null;
  evacuationCm: number | null;
};

export type PrefecturaHistoryLevels = {
  alertCm: number | null;
  evacuationCm: number | null;
};

export type PrefecturaHistorySeries = {
  station: string;
  days: PrefecturaHistoryDays;
  points: readonly PrefecturaHistoryPoint[];
  levels: PrefecturaHistoryLevels;
};

export function prefecturaHistoryApiUrl(input: {
  station: string;
  days: PrefecturaHistoryDays;
  origin?: string;
}): string {
  const origin = input.origin ?? PREFECTURA_API_ORIGIN;
  const station = encodeURIComponent(input.station);
  return `${origin}${PREFECTURA_HISTORY_API_PATH}?station=${station}&days=${input.days}`;
}

function parseOptionalHeightMeters(value: unknown): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  return parseHeightMeters(value);
}

function parseReading(raw: unknown): PrefecturaHistoryPoint {
  if (!isRecord(raw)) {
    throw new PrefecturaError("Prefectura history reading must be an object");
  }
  return {
    observedAt: parseObservedAtArt(raw.observed_at_art),
    centimeters: parseHeightMeters(raw.height_m),
    alertCm: parseOptionalHeightMeters(raw.alert_level_m),
    evacuationCm: parseOptionalHeightMeters(raw.evacuation_level_m),
  };
}

function extractLatestLevels(points: readonly PrefecturaHistoryPoint[]): PrefecturaHistoryLevels {
  let alertCm: number | null = null;
  let evacuationCm: number | null = null;
  for (const point of points) {
    if (point.alertCm !== null) {
      alertCm = point.alertCm;
    }
    if (point.evacuationCm !== null) {
      evacuationCm = point.evacuationCm;
    }
  }
  return { alertCm, evacuationCm };
}

export function parsePrefecturaHistoryPayload(input: {
  payload: unknown;
  citySlug: string;
  days: PrefecturaHistoryDays;
}): PrefecturaHistorySeries {
  const { payload, citySlug, days } = input;
  if (!isRecord(payload)) {
    throw new PrefecturaError("Prefectura history payload must be an object");
  }
  parseSource(payload.source);
  if (payload.station !== citySlug) {
    throw new PrefecturaError("Prefectura history station mismatch");
  }
  const expectedId = PREFECTURA_STATION_IDS[citySlug];
  if (!expectedId || payload.prefectura_id !== expectedId) {
    throw new PrefecturaError("Prefectura history prefectura_id mismatch");
  }
  if (payload.days !== days) {
    throw new PrefecturaError("Prefectura history days mismatch");
  }
  if (!Array.isArray(payload.readings)) {
    throw new PrefecturaError("Prefectura history readings must be an array");
  }

  const points = payload.readings
    .map(parseReading)
    .sort((a, b) => a.observedAt.getTime() - b.observedAt.getTime());

  return {
    station: citySlug,
    days,
    points,
    levels: extractLatestLevels(points),
  };
}
