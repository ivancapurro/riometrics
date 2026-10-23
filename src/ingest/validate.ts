import { capCodePoints } from "./cap.ts";
import { INGEST_SOURCE, RAW_MAX_CHARS, SERIES_18_ID } from "./constants.ts";
import { isLevelInRange, isLevelText } from "./decimal.ts";
import { IngestError } from "./errors.ts";
import type {
  AcceptedReading,
  FetchedReading,
  PersistBatch,
  RejectedReading,
  RejectReason,
} from "./ports.ts";
import { toUtcIso } from "./utc.ts";

export type ReadingDecision =
  | { kind: "accept"; level: string; observedAt: string }
  | { kind: "reject"; reason: RejectReason };

export function decideReading(reading: FetchedReading, now: Date): ReadingDecision {
  const series = seriesDecision(reading);
  if (series !== null) {
    return series;
  }
  const observedAt = toUtcIso(reading.observedAt);
  if (observedAt === null) {
    return { kind: "reject", reason: "bad-time" };
  }
  if (new Date(observedAt).getTime() > now.getTime()) {
    return { kind: "reject", reason: "future-date" };
  }
  return decideLevel(reading.level, observedAt);
}

export function classifyReadings(input: {
  readings: readonly FetchedReading[];
  now: Date;
  fetchedAt: string;
}): PersistBatch {
  const accepted: AcceptedReading[] = [];
  const rejected: RejectedReading[] = [];
  for (const reading of input.readings) {
    pushDecision({ accepted, rejected, reading, now: input.now, fetchedAt: input.fetchedAt });
  }
  return { accepted, rejected };
}

function seriesDecision(reading: FetchedReading): ReadingDecision | null {
  if (reading.source === "") {
    return { kind: "reject", reason: "bad-source" };
  }
  if (!isSeries18(reading)) {
    return { kind: "reject", reason: "wrong-series" };
  }
  return null;
}

function decideLevel(level: string, observedAt: string): ReadingDecision {
  if (!isLevelText(level)) {
    return { kind: "reject", reason: "bad-level" };
  }
  if (!isLevelInRange(level)) {
    return { kind: "reject", reason: "out-of-range" };
  }
  return { kind: "accept", level, observedAt };
}

function isSeries18(reading: FetchedReading): boolean {
  return (
    reading.source === INGEST_SOURCE &&
    reading.seriesId === SERIES_18_ID &&
    reading.stationId === SERIES_18_ID
  );
}

function pushDecision(input: {
  accepted: AcceptedReading[];
  rejected: RejectedReading[];
  reading: FetchedReading;
  now: Date;
  fetchedAt: string;
}): void {
  const decision = decideReading(input.reading, input.now);
  switch (decision.kind) {
    case "accept":
      input.accepted.push(
        acceptedReading({
          reading: input.reading,
          level: decision.level,
          observedAt: decision.observedAt,
          fetchedAt: input.fetchedAt,
        }),
      );
      return;
    case "reject":
      input.rejected.push(rejectedReading(input.reading, decision.reason, input.fetchedAt));
      return;
    default: {
      const unreachable: never = decision;
      throw new IngestError(`unhandled reading decision ${String(unreachable)}`);
    }
  }
}

function acceptedReading(input: {
  reading: FetchedReading;
  level: string;
  observedAt: string;
  fetchedAt: string;
}): AcceptedReading {
  return {
    source: input.reading.source,
    stationId: SERIES_18_ID,
    level: input.level,
    observedAt: input.observedAt,
    fetchedAt: input.fetchedAt,
  };
}

function rejectedReading(
  reading: FetchedReading,
  reason: RejectReason,
  fetchedAt: string,
): RejectedReading {
  return {
    source: reading.source,
    stationId: reading.stationId,
    raw: capRaw(reading.raw),
    reason,
    fetchedAt,
  };
}

function capRaw(raw: string): string {
  return capCodePoints(raw, RAW_MAX_CHARS);
}
