import { INGEST_SOURCE } from "./constants.ts";
import { IngestError } from "./errors.ts";
import type { Clock, IngestPorts, IngestRunRecord, PersistCounts } from "./ports.ts";
import { redactError } from "./redact.ts";
import { toUtcIso } from "./utc.ts";
import { classifyReadings } from "./validate.ts";

export async function ingestReadings(
  ports: IngestPorts,
  signal: AbortSignal,
): Promise<IngestRunRecord> {
  const startedAt = requireUtc(ports.clock.now());
  try {
    return await completeRun(ports, signal, startedAt);
  } catch (error) {
    return await recordFailure({ ports, signal, startedAt, error });
  }
}

async function completeRun(
  ports: IngestPorts,
  signal: AbortSignal,
  startedAt: string,
): Promise<IngestRunRecord> {
  const readings = await ports.ina.fetchReadings(signal);
  const batch = classifyReadings({ readings, now: new Date(startedAt), fetchedAt: startedAt });
  const counts = await ports.store.persist(batch, signal);
  const run = successRun({
    startedAt,
    finishedAt: finishTime(ports.clock, startedAt),
    counts,
    rejected: batch.rejected.length,
  });
  await ports.store.recordRun(run, signal);
  return run;
}

async function recordFailure(input: {
  ports: IngestPorts;
  signal: AbortSignal;
  startedAt: string;
  error: unknown;
}): Promise<IngestRunRecord> {
  const finishedAt = finishTime(input.ports.clock, input.startedAt);
  const run = failedRun(input.startedAt, finishedAt, failureText(input.error));
  await input.ports.store.recordRun(run, input.signal);
  return run;
}

function requireUtc(now: Date): string {
  const iso = toUtcIso(now.toISOString());
  if (iso === null) {
    throw new IngestError("clock returned a time that is not valid UTC");
  }
  return iso;
}

function finishTime(clock: Clock, startedAt: string): string {
  const finished = requireUtc(clock.now());
  return finished < startedAt ? startedAt : finished;
}

function successRun(input: {
  startedAt: string;
  finishedAt: string;
  counts: PersistCounts;
  rejected: number;
}): IngestRunRecord {
  return {
    source: INGEST_SOURCE,
    startedAt: input.startedAt,
    finishedAt: input.finishedAt,
    ok: true,
    pointsInserted: input.counts.inserted,
    pointsUpdated: input.counts.updated,
    pointsRejected: input.rejected,
    error: null,
  };
}

function failedRun(startedAt: string, finishedAt: string, error: string): IngestRunRecord {
  return {
    source: INGEST_SOURCE,
    startedAt,
    finishedAt,
    ok: false,
    pointsInserted: 0,
    pointsUpdated: 0,
    pointsRejected: 0,
    error,
  };
}

function failureText(error: unknown): string {
  const redacted = redactError(error);
  if (redacted.trim() === "") {
    return "ingest failed";
  }
  return redacted;
}
