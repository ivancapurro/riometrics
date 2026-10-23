import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { NeonQueryFunction } from "@neondatabase/serverless";
import { neon, neonConfig } from "@neondatabase/serverless";

import { createNeonReadingsStore } from "../src/ingest/neon-store.ts";
import type { IngestRunRecord, PersistBatch, ReadingsStore } from "../src/ingest/ports.ts";
import { redactError } from "../src/ingest/redact.ts";

const fetchEndpoint = process.env.NEON_FETCH_ENDPOINT;
const ingestDatabaseUrl = process.env.INGEST_DATABASE_URL;
const adminDatabaseUrl = process.env.INGEST_ADMIN_DATABASE_URL;
const ready =
  fetchEndpoint !== undefined && ingestDatabaseUrl !== undefined && adminDatabaseUrl !== undefined;

const OBSERVED_AT = "2024-03-01T03:00:00.000Z";
const FETCHED_AT = "2024-03-02T12:00:00.000Z";
const LATER_FETCHED_AT = "2024-03-03T12:00:00.000Z";
const RUN_STARTED_AT = "2024-03-04T12:00:00.000Z";
const TOO_EARLY_FETCHED_AT = "2024-01-01T00:00:00.000Z";
const CLI_OBSERVED_AT = "2024-03-06T03:00:00.000Z";
const CLI_FETCHED_AT = "2024-03-06T12:00:00.000Z";
const CLI_RUN_STARTED_AT = "2024-03-06T12:00:01.000Z";
const CLI_RUN_FINISHED_AT = "2024-03-06T12:00:02.000Z";
const CLI_LEVEL = "4.25";

describe("neon http adapter", {
  skip: ready ? false : "NEON_FETCH_ENDPOINT is not set",
  concurrency: false,
}, () => {
  test("connects as rio_ingest_gh", async () => {
    await withProxy(async (databaseUrl) => {
      const ingest = neon(databaseUrl);
      const rows = await ingest.query("SELECT (current_user = $1) AS same", ["rio_ingest_gh"]);
      assert.equal(flagIsTrue(rows), true);
    });
  });

  test("inserts a new reading", async () => {
    await withProxy(async (databaseUrl, adminUrl) => {
      const admin = neon(adminUrl);
      await clearCase(admin);
      const counts = await storeFor(databaseUrl).persist(
        batch([accepted("1.50", FETCHED_AT)], []),
        signal(),
      );
      assert.deepEqual(counts, { inserted: 1, updated: 0 });
      assert.equal(await levelIs(admin, "1.50"), true);
      assert.equal(await fetchedAtIs(admin, FETCHED_AT), true);
      await clearCase(admin);
    });
  });

  test("leaves a reading unchanged when the stored level is equal", async () => {
    await withProxy(async (databaseUrl, adminUrl) => {
      const admin = neon(adminUrl);
      const store = storeFor(databaseUrl);
      await clearCase(admin);
      await store.persist(batch([accepted("1.50", FETCHED_AT)], []), signal());
      const unchanged = await store.persist(
        batch([accepted("1.5", LATER_FETCHED_AT)], []),
        signal(),
      );
      assert.deepEqual(unchanged, { inserted: 0, updated: 0 });
      assert.equal(await levelIs(admin, "1.50"), true);
      assert.equal(await fetchedAtIs(admin, FETCHED_AT), true);
      await clearCase(admin);
    });
  });

  test("counts an update when the level changes", async () => {
    await withProxy(async (databaseUrl, adminUrl) => {
      const admin = neon(adminUrl);
      const store = storeFor(databaseUrl);
      await clearCase(admin);
      await store.persist(batch([accepted("1.50", FETCHED_AT)], []), signal());
      const updated = await store.persist(
        batch([accepted("2.25", LATER_FETCHED_AT)], []),
        signal(),
      );
      assert.deepEqual(updated, { inserted: 0, updated: 1 });
      assert.equal(await levelIs(admin, "2.25"), true);
      assert.equal(await fetchedAtIs(admin, LATER_FETCHED_AT), true);
      await clearCase(admin);
    });
  });

  test("records the run outside the readings transaction", async () => {
    await withProxy(async (databaseUrl, adminUrl) => {
      const admin = neon(adminUrl);
      await clearCase(admin);
      await storeFor(databaseUrl).recordRun(
        {
          source: "INA",
          startedAt: FETCHED_AT,
          finishedAt: LATER_FETCHED_AT,
          ok: true,
          pointsInserted: 1,
          pointsUpdated: 1,
          pointsRejected: 0,
          error: null,
        },
        signal(),
      );
      assert.equal(await runExists(admin, FETCHED_AT), true);
      await clearCase(admin);
    });
  });

  test("inserts a rejected row without an accepted reading", async () => {
    await withProxy(async (databaseUrl, adminUrl) => {
      const admin = neon(adminUrl);
      await clearCase(admin);
      const counts = await storeFor(databaseUrl).persist(
        batch(
          [],
          [
            {
              source: "INA",
              stationId: null,
              raw: '{"series_id":19}',
              reason: "wrong-series",
              fetchedAt: FETCHED_AT,
            },
          ],
        ),
        signal(),
      );
      assert.deepEqual(counts, { inserted: 0, updated: 0 });
      assert.equal(await rejectedExists(admin), true);
      await clearCase(admin);
    });
  });

  test("rolls back the readings write when the batch violates a check", async () => {
    await withProxy(async (databaseUrl, adminUrl) => {
      const admin = neon(adminUrl);
      const store = storeFor(databaseUrl);
      await clearCase(admin);
      await store.persist(batch([accepted("2.25", LATER_FETCHED_AT)], []), signal());
      await assert.rejects(() => store.persist(impossibleBatch(), signal()));
      assert.equal(await levelIs(admin, "2.25"), true);
      await clearCase(admin);
    });
  });

  test("records the run after the readings transaction fails", async () => {
    await withProxy(async (databaseUrl, adminUrl) => {
      const admin = neon(adminUrl);
      const store = storeFor(databaseUrl);
      await clearCase(admin);
      await assert.rejects(() => store.persist(impossibleBatch(), signal()));
      await store.recordRun(
        {
          source: "INA",
          startedAt: RUN_STARTED_AT,
          finishedAt: "2024-03-04T12:00:01.000Z",
          ok: false,
          pointsInserted: 0,
          pointsUpdated: 0,
          pointsRejected: 0,
          error: "rolled back",
        },
        signal(),
      );
      assert.equal(await runExists(admin, RUN_STARTED_AT), true);
      await clearCase(admin);
    });
  });

  test("persists and records a run the way the CLI does after earlier sessions", async () => {
    await withProxy(async (databaseUrl, adminUrl) => {
      const admin = neon(adminUrl);
      const store = storeFor(databaseUrl);
      await clearCliRun(admin);
      const counts = await store.persist(cliBatch(), signal());
      await store.recordRun(cliRun(), signal());
      assert.deepEqual(counts, { inserted: 1, updated: 0 });
      assert.equal(await runExists(admin, CLI_RUN_STARTED_AT), true);
      await clearCliRun(admin);
    });
  });
});

function signal(): AbortSignal {
  return AbortSignal.timeout(20_000);
}

function storeFor(databaseUrl: string): ReadingsStore {
  return createNeonReadingsStore({ connectionString: databaseUrl });
}

async function withProxy(
  run: (databaseUrl: string, adminUrl: string) => Promise<void>,
): Promise<void> {
  const endpoint = required("NEON_FETCH_ENDPOINT");
  const databaseUrl = required("INGEST_DATABASE_URL");
  const adminUrl = required("INGEST_ADMIN_DATABASE_URL");
  const previous = neonConfig.fetchEndpoint;
  neonConfig.fetchEndpoint = endpoint;
  try {
    await run(databaseUrl, adminUrl);
  } catch (error) {
    throw new Error(redactError(error));
  } finally {
    neonConfig.fetchEndpoint = previous;
  }
}

function batch(
  acceptedRows: PersistBatch["accepted"],
  rejectedRows: PersistBatch["rejected"],
): PersistBatch {
  return { accepted: acceptedRows, rejected: rejectedRows };
}

function accepted(level: string, fetchedAt: string): PersistBatch["accepted"][number] {
  return {
    source: "INA",
    stationId: 18,
    level,
    observedAt: OBSERVED_AT,
    fetchedAt,
  };
}

function cliBatch(): PersistBatch {
  return batch(
    [
      {
        source: "INA",
        stationId: 18,
        level: CLI_LEVEL,
        observedAt: CLI_OBSERVED_AT,
        fetchedAt: CLI_FETCHED_AT,
      },
    ],
    [],
  );
}

function cliRun(): IngestRunRecord {
  return {
    source: "INA",
    startedAt: CLI_RUN_STARTED_AT,
    finishedAt: CLI_RUN_FINISHED_AT,
    ok: true,
    pointsInserted: 1,
    pointsUpdated: 0,
    pointsRejected: 0,
    error: null,
  };
}

async function clearCliRun(admin: NeonQueryFunction<false, false>): Promise<void> {
  await admin.query(
    "DELETE FROM readings WHERE source = $1 AND station_id = $2 AND observed_at = $3",
    ["INA", 18, CLI_OBSERVED_AT],
  );
  await admin.query("DELETE FROM ingest_runs WHERE started_at = $1", [CLI_RUN_STARTED_AT]);
}

function impossibleBatch(): PersistBatch {
  return batch(
    [accepted("3.00", TOO_EARLY_FETCHED_AT)],
    [
      {
        source: "INA",
        stationId: 18,
        raw: "too-early",
        reason: "bad-time",
        fetchedAt: TOO_EARLY_FETCHED_AT,
      },
    ],
  );
}

async function clearCase(admin: NeonQueryFunction<false, false>): Promise<void> {
  await admin.query(
    "DELETE FROM readings WHERE source = $1 AND station_id = $2 AND observed_at = $3",
    ["INA", 18, OBSERVED_AT],
  );
  await admin.query("DELETE FROM rejected_readings WHERE fetched_at = $1 OR fetched_at = $2", [
    FETCHED_AT,
    TOO_EARLY_FETCHED_AT,
  ]);
  await admin.query("DELETE FROM ingest_runs WHERE started_at = $1 OR started_at = $2", [
    FETCHED_AT,
    RUN_STARTED_AT,
  ]);
}

async function levelIs(admin: NeonQueryFunction<false, false>, expected: string): Promise<boolean> {
  const rows = await admin.query(
    "SELECT (level_m = $4::numeric) AS same FROM readings WHERE source = $1 AND station_id = $2 AND observed_at = $3",
    ["INA", 18, OBSERVED_AT, expected],
  );
  return flagIsTrue(rows);
}

async function fetchedAtIs(
  admin: NeonQueryFunction<false, false>,
  expected: string,
): Promise<boolean> {
  const rows = await admin.query(
    "SELECT (fetched_at = $4::timestamptz) AS same FROM readings WHERE source = $1 AND station_id = $2 AND observed_at = $3",
    ["INA", 18, OBSERVED_AT, expected],
  );
  return flagIsTrue(rows);
}

async function rejectedExists(admin: NeonQueryFunction<false, false>): Promise<boolean> {
  const rows = await admin.query(
    "SELECT (count(*) = 1) AS same FROM rejected_readings WHERE fetched_at = $1 AND reason = $2",
    [FETCHED_AT, "wrong-series"],
  );
  return flagIsTrue(rows);
}

async function runExists(
  admin: NeonQueryFunction<false, false>,
  startedAt: string,
): Promise<boolean> {
  const rows = await admin.query(
    "SELECT (count(*) = 1) AS same FROM ingest_runs WHERE started_at = $1",
    [startedAt],
  );
  return flagIsTrue(rows);
}

function flagIsTrue(rows: unknown): boolean {
  const row = firstRow(rows);
  return row?.same === true;
}

function firstRow(rows: unknown): Record<string, unknown> | undefined {
  if (!Array.isArray(rows) || !isRecord(rows[0])) {
    return undefined;
  }
  return rows[0];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function required(name: string): string {
  const value = process.env[name];
  if (value === undefined || value.trim() === "") {
    throw new Error(`missing ${name}`);
  }
  return value;
}
