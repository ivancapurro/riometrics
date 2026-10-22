import { readFileSync } from "node:fs";
import type { NeonQueryFunction } from "@neondatabase/serverless";
import { neon, neonConfig } from "@neondatabase/serverless";

import { IngestError } from "./errors.ts";
import type { IngestRunRecord, PersistBatch, PersistCounts, ReadingsStore } from "./ports.ts";

const UPSERT_SQL = readFileSync(new URL("../db/upsert-readings.sql", import.meta.url), "utf8");

const INSERT_REJECTED_SQL = `
INSERT INTO rejected_readings (source, station_id, raw, reason, fetched_at)
SELECT
  incoming.source,
  incoming.station_id,
  incoming.raw,
  incoming.reason,
  incoming.fetched_at
FROM unnest(
  $1::text[],
  $2::integer[],
  $3::text[],
  $4::text[],
  $5::timestamptz[]
) AS incoming(source, station_id, raw, reason, fetched_at)
`;

const INSERT_RUN_SQL = `
INSERT INTO ingest_runs (
  source,
  started_at,
  finished_at,
  ok,
  points_inserted,
  points_updated,
  points_rejected,
  error
) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
`;

type Sql = NeonQueryFunction<false, false>;

export type NeonStoreOptions = {
  connectionString: string;
  /** Injected HTTP endpoint. Production Neon uses the driver default. */
  fetchEndpoint?: string;
};

export function createNeonReadingsStore(options: NeonStoreOptions): ReadingsStore {
  const sql = neon(options.connectionString);
  return {
    async persist(batch: PersistBatch, signal: AbortSignal): Promise<PersistCounts> {
      return await persistBatch({ sql, endpoint: options.fetchEndpoint, batch, signal });
    },
    async recordRun(run: IngestRunRecord, signal: AbortSignal): Promise<void> {
      await insertRun({ sql, endpoint: options.fetchEndpoint, run, signal });
    },
  };
}

async function persistBatch(input: {
  sql: Sql;
  endpoint: string | undefined;
  batch: PersistBatch;
  signal: AbortSignal;
}): Promise<PersistCounts> {
  const results = await withFetchEndpoint(input.endpoint, async () => {
    return await input.sql.transaction(
      [
        input.sql.query(UPSERT_SQL, acceptedParams(input.batch)),
        input.sql.query(INSERT_REJECTED_SQL, rejectedParams(input.batch)),
      ],
      { fetchOptions: { signal: input.signal } },
    );
  });
  return countsFrom(results);
}

async function insertRun(input: {
  sql: Sql;
  endpoint: string | undefined;
  run: IngestRunRecord;
  signal: AbortSignal;
}): Promise<void> {
  await withFetchEndpoint(input.endpoint, async () => {
    await input.sql.query(INSERT_RUN_SQL, runParams(input.run), {
      fetchOptions: { signal: input.signal },
    });
  });
}

async function withFetchEndpoint<T>(
  endpoint: string | undefined,
  run: () => Promise<T>,
): Promise<T> {
  if (endpoint === undefined) {
    return await run();
  }
  const previous = neonConfig.fetchEndpoint;
  neonConfig.fetchEndpoint = endpoint;
  try {
    return await run();
  } finally {
    neonConfig.fetchEndpoint = previous;
  }
}

function acceptedParams(batch: PersistBatch): unknown[] {
  return [
    batch.accepted.map((row) => row.source),
    batch.accepted.map((row) => row.stationId),
    batch.accepted.map((row) => row.observedAt),
    batch.accepted.map((row) => row.level),
    batch.accepted.map((row) => row.fetchedAt),
  ];
}

function rejectedParams(batch: PersistBatch): unknown[] {
  return [
    batch.rejected.map((row) => row.source),
    batch.rejected.map((row) => row.stationId),
    batch.rejected.map((row) => row.raw),
    batch.rejected.map((row) => row.reason),
    batch.rejected.map((row) => row.fetchedAt),
  ];
}

function runParams(run: IngestRunRecord): unknown[] {
  return [
    run.source,
    run.startedAt,
    run.finishedAt,
    run.ok,
    run.pointsInserted,
    run.pointsUpdated,
    run.pointsRejected,
    run.error,
  ];
}

function countsFrom(results: unknown): PersistCounts {
  if (!Array.isArray(results)) {
    throw new IngestError("readings transaction did not return results");
  }
  const upsertRows = results[0];
  if (!Array.isArray(upsertRows)) {
    throw new IngestError("upsert did not return rows");
  }
  return countFlags(upsertRows);
}

function countFlags(rows: readonly unknown[]): PersistCounts {
  let inserted = 0;
  let updated = 0;
  for (const row of rows) {
    if (readInserted(row)) {
      inserted += 1;
    } else {
      updated += 1;
    }
  }
  return { inserted, updated };
}

function readInserted(row: unknown): boolean {
  if (!isRecord(row)) {
    throw new IngestError("upsert row is not an object");
  }
  const flag = row.inserted;
  if (flag === true || flag === "t" || flag === "true") {
    return true;
  }
  if (flag === false || flag === "f" || flag === "false") {
    return false;
  }
  throw new IngestError("upsert row is missing inserted");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
