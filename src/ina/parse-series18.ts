import { InaParseError } from "./errors.ts";
import type { InaSeries18Point, Series18ParseResult, Series18SkipReason } from "./types.ts";

/**
 * Paso de la Patria daily levels from INA a5 series 18.
 * observedAt is INA's day stamp (00:00 ART); value = that day's morning reading.
 * fetchedAt is the clock the caller supplies for this read.
 * Points are sorted by observedAt. A stale newest point is still returned;
 * latestObservation lets the caller compare it with their own clock.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readPoint(
  item: unknown,
  fetchedAt: Date,
): { ok: true; point: InaSeries18Point } | { ok: false; reason: Series18SkipReason } {
  if (!isRecord(item)) {
    return { ok: false, reason: "not-an-object" };
  }
  if (item.valor === null || item.valor === undefined) {
    return { ok: false, reason: "missing-valor" };
  }
  if (typeof item.valor !== "number" || !Number.isFinite(item.valor)) {
    return { ok: false, reason: "non-numeric-valor" };
  }
  if (typeof item.timestart !== "string") {
    return { ok: false, reason: "bad-timestart" };
  }
  const observedAt = new Date(item.timestart);
  if (Number.isNaN(observedAt.getTime())) {
    return { ok: false, reason: "bad-timestart" };
  }
  return {
    ok: true,
    point: {
      source: "INA",
      stationId: 18,
      levelM: item.valor,
      observedAt,
      fetchedAt: new Date(fetchedAt.getTime()),
    },
  };
}

export function parseSeries18Observations(payload: unknown, fetchedAt: Date): Series18ParseResult {
  if (!Array.isArray(payload)) {
    throw new InaParseError("INA series 18 payload must be an array");
  }

  const points: InaSeries18Point[] = [];
  const skipped: Series18ParseResult["skipped"] = [];

  for (let index = 0; index < payload.length; index += 1) {
    const read = readPoint(payload[index], fetchedAt);
    if (read.ok) {
      points.push(read.point);
      continue;
    }
    skipped.push({ index, reason: read.reason });
  }

  points.sort((left, right) => left.observedAt.getTime() - right.observedAt.getTime());
  return { points, skipped };
}

export function latestObservation(points: readonly InaSeries18Point[]): InaSeries18Point | null {
  let latest: InaSeries18Point | null = null;
  for (const point of points) {
    if (latest === null || point.observedAt.getTime() > latest.observedAt.getTime()) {
      latest = point;
    }
  }
  return latest;
}
