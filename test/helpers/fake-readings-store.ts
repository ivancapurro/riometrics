import { levelHundredths } from "../../src/ingest/decimal.ts";
import type {
  AcceptedReading,
  IngestRunRecord,
  PersistBatch,
  PersistCounts,
  ReadingsStore,
  RejectedReading,
} from "../../src/ingest/ports.ts";

type StoredReading = {
  source: string;
  stationId: number;
  observedAt: string;
  level: string;
  fetchedAt: string;
};

export class FakeReadingsStore implements ReadingsStore {
  readonly readings: StoredReading[] = [];
  readonly rejected: RejectedReading[] = [];
  readonly runs: IngestRunRecord[] = [];
  persistCalls = 0;
  recordCalls = 0;
  persistError: unknown = null;
  recordError: unknown = null;

  seed(reading: StoredReading): void {
    this.readings.push(reading);
  }

  async persist(batch: PersistBatch, signal: AbortSignal): Promise<PersistCounts> {
    signal.throwIfAborted();
    this.persistCalls += 1;
    if (this.persistError !== null) {
      throw this.persistError;
    }
    this.rejected.push(...batch.rejected);
    return applyAccepted(this.readings, batch.accepted);
  }

  async recordRun(run: IngestRunRecord, signal: AbortSignal): Promise<void> {
    signal.throwIfAborted();
    this.recordCalls += 1;
    if (this.recordError !== null) {
      throw this.recordError;
    }
    this.runs.push(run);
  }
}

function applyAccepted(
  stored: StoredReading[],
  incoming: readonly AcceptedReading[],
): PersistCounts {
  let inserted = 0;
  let updated = 0;
  for (const reading of incoming) {
    const outcome = applyOne(stored, reading);
    if (outcome === "inserted") {
      inserted += 1;
    }
    if (outcome === "updated") {
      updated += 1;
    }
  }
  return { inserted, updated };
}

function applyOne(
  stored: StoredReading[],
  reading: AcceptedReading,
): "inserted" | "updated" | "unchanged" {
  const index = stored.findIndex((row) => sameKey(row, reading));
  const existing = index === -1 ? undefined : stored[index];
  if (existing === undefined) {
    stored.push({ ...reading });
    return "inserted";
  }
  if (sameLevel(existing.level, reading.level)) {
    return "unchanged";
  }
  stored[index] = { ...reading };
  return "updated";
}

function sameKey(row: StoredReading, reading: AcceptedReading): boolean {
  return (
    row.source === reading.source &&
    row.stationId === reading.stationId &&
    row.observedAt === reading.observedAt
  );
}

function sameLevel(stored: string, incoming: string): boolean {
  return levelHundredths(stored) === levelHundredths(incoming);
}
