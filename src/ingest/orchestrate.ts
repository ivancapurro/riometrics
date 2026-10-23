import type { FetchOutcome } from "./all-rows-rejected.ts";
import { INGEST_SOURCE } from "./constants.ts";
import { IngestError } from "./errors.ts";
import type { Clock, IngestPorts, IngestRunRecord, PersistCounts } from "./ports.ts";
import { toUtcIso } from "./utc.ts";
import { classifyReadings } from "./validate.ts";

export type IngestOutcome = IngestRunRecord & FetchOutcome;

export async function ingestReadings(ports: IngestPorts): Promise<IngestOutcome> {
  const startedAt = requireUtc(ports.clock.now());
  const run = await outcome(ports, startedAt);
  await ports.store.recordRun(run, ports.deadlines.record());
  return run;
}

async function outcome(ports: IngestPorts, startedAt: string): Promise<IngestOutcome> {
  try {
    return await successfulRun(ports, startedAt);
  } catch (error) {
    return failedRun(startedAt, finishTime(ports.clock, startedAt), failureText(ports, error));
  }
}

async function successfulRun(ports: IngestPorts, startedAt: string): Promise<IngestOutcome> {
  const readings = await ports.ina.fetchReadings(ports.deadlines.fetch());
  const batch = classifyReadings({ readings, now: new Date(startedAt), fetchedAt: startedAt });
  const counts = await ports.store.persist(batch, ports.deadlines.persist());
  return successRun({
    startedAt,
    finishedAt: finishTime(ports.clock, startedAt),
    counts,
    rejected: batch.rejected.length,
    fetched: readings.length,
    accepted: batch.accepted.length,
  });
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
  fetched: number;
  accepted: number;
}): IngestOutcome {
  return {
    source: INGEST_SOURCE,
    startedAt: input.startedAt,
    finishedAt: input.finishedAt,
    ok: true,
    pointsInserted: input.counts.inserted,
    pointsUpdated: input.counts.updated,
    pointsRejected: input.rejected,
    error: null,
    fetched: input.fetched,
    accepted: input.accepted,
  };
}

function failedRun(startedAt: string, finishedAt: string, error: string): IngestOutcome {
  return {
    source: INGEST_SOURCE,
    startedAt,
    finishedAt,
    ok: false,
    pointsInserted: 0,
    pointsUpdated: 0,
    pointsRejected: 0,
    error,
    fetched: 0,
    accepted: 0,
  };
}

function failureText(ports: IngestPorts, error: unknown): string {
  const redacted = ports.redact(error);
  if (redacted.trim() === "") {
    return "ingest failed";
  }
  return redacted;
}
