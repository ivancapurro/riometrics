import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { NeonQueryFunction } from "@neondatabase/serverless";
import { neon, neonConfig } from "@neondatabase/serverless";

import { createNeonReadingsStore } from "../src/ingest/neon-store.ts";
import type { PersistBatch } from "../src/ingest/ports.ts";
import { redactError } from "../src/ingest/redact.ts";

const fetchEndpoint = process.env.NEON_FETCH_ENDPOINT;
const ingestDatabaseUrl = process.env.INGEST_DATABASE_URL;
const adminDatabaseUrl = process.env.INGEST_ADMIN_DATABASE_URL;
const ready =
  fetchEndpoint !== undefined && ingestDatabaseUrl !== undefined && adminDatabaseUrl !== undefined;

const OBSERVED_AT = "2024-03-01T03:00:00.000Z";
const FETCHED_AT = "2024-03-02T12:00:00.000Z";
const LATER_FETCHED_AT = "2024-03-03T12:00:00.000Z";
const SIGNAL = AbortSignal.timeout(20_000);

describe("neon http adapter", { skip: ready ? false : "NEON_FETCH_ENDPOINT is not set" }, () => {
  test("writes upsert and rejected rows in one transaction and records the run separately", async () => {
    const endpoint = required("NEON_FETCH_ENDPOINT");
    const databaseUrl = required("INGEST_DATABASE_URL");
    const adminUrl = required("INGEST_ADMIN_DATABASE_URL");
    const previous = neonConfig.fetchEndpoint;
    neonConfig.fetchEndpoint = endpoint;
    try {
      await runAdapterCase(databaseUrl, adminUrl, endpoint);
    } catch (error) {
      throw new Error(redactError(error));
    } finally {
      neonConfig.fetchEndpoint = previous;
    }
  });
});

async function runAdapterCase(
  databaseUrl: string,
  adminUrl: string,
  endpoint: string,
): Promise<void> {
  const store = createNeonReadingsStore({ connectionString: databaseUrl, fetchEndpoint: endpoint });
  const admin = neon(adminUrl);
  await clearCase(admin);
  await assertInsertUpdateNoop(store, admin);
  await assertRejectedOnly(store, admin);
  await assertTransactionRollsBack(store, admin);
  await clearCase(admin);
}

async function assertInsertUpdateNoop(
  store: ReturnType<typeof createNeonReadingsStore>,
  admin: NeonQueryFunction<false, false>,
): Promise<void> {
  await assertInserted(store, admin);
  await assertUnchanged(store, admin);
  await assertUpdated(store, admin);
  await assertSuccessRun(store, admin);
}

async function assertInserted(
  store: ReturnType<typeof createNeonReadingsStore>,
  admin: NeonQueryFunction<false, false>,
): Promise<void> {
  const inserted = await store.persist(batch([accepted("1.50", FETCHED_AT)], []), SIGNAL);
  assert.deepEqual(inserted, { inserted: 1, updated: 0 });
  assert.equal(await levelIs(admin, "1.50"), true);
  assert.equal(await fetchedAtIs(admin, FETCHED_AT), true);
}

async function assertUnchanged(
  store: ReturnType<typeof createNeonReadingsStore>,
  admin: NeonQueryFunction<false, false>,
): Promise<void> {
  const unchanged = await store.persist(batch([accepted("1.5", LATER_FETCHED_AT)], []), SIGNAL);
  assert.deepEqual(unchanged, { inserted: 0, updated: 0 });
  assert.equal(await levelIs(admin, "1.50"), true);
  assert.equal(await fetchedAtIs(admin, FETCHED_AT), true);
}

async function assertUpdated(
  store: ReturnType<typeof createNeonReadingsStore>,
  admin: NeonQueryFunction<false, false>,
): Promise<void> {
  const updated = await store.persist(batch([accepted("2.25", LATER_FETCHED_AT)], []), SIGNAL);
  assert.deepEqual(updated, { inserted: 0, updated: 1 });
  assert.equal(await levelIs(admin, "2.25"), true);
  assert.equal(await fetchedAtIs(admin, LATER_FETCHED_AT), true);
}

async function assertSuccessRun(
  store: ReturnType<typeof createNeonReadingsStore>,
  admin: NeonQueryFunction<false, false>,
): Promise<void> {
  await store.recordRun(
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
    SIGNAL,
  );
  assert.equal(await runExists(admin, FETCHED_AT), true);
}

async function assertRejectedOnly(
  store: ReturnType<typeof createNeonReadingsStore>,
  admin: NeonQueryFunction<false, false>,
): Promise<void> {
  const counts = await store.persist(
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
    SIGNAL,
  );
  assert.deepEqual(counts, { inserted: 0, updated: 0 });
  assert.equal(await rejectedExists(admin), true);
}

async function assertTransactionRollsBack(
  store: ReturnType<typeof createNeonReadingsStore>,
  admin: NeonQueryFunction<false, false>,
): Promise<void> {
  const before = await levelIs(admin, "2.25");
  await assert.rejects(() => store.persist(overlongBatch(), SIGNAL));
  assert.equal(await levelIs(admin, "2.25"), before);
  await store.recordRun(
    {
      source: "INA",
      startedAt: "2024-03-04T12:00:00.000Z",
      finishedAt: "2024-03-04T12:00:01.000Z",
      ok: false,
      pointsInserted: 0,
      pointsUpdated: 0,
      pointsRejected: 0,
      error: "rolled back",
    },
    SIGNAL,
  );
  assert.equal(await runExists(admin, "2024-03-04T12:00:00.000Z"), true);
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

async function clearCase(admin: NeonQueryFunction<false, false>): Promise<void> {
  await admin.query(
    "DELETE FROM readings WHERE source = $1 AND station_id = $2 AND observed_at = $3",
    ["INA", 18, OBSERVED_AT],
  );
  await admin.query("DELETE FROM rejected_readings WHERE fetched_at = $1 AND reason = $2", [
    FETCHED_AT,
    "wrong-series",
  ]);
  await admin.query("DELETE FROM ingest_runs WHERE started_at = $1 OR started_at = $2", [
    FETCHED_AT,
    "2024-03-04T12:00:00.000Z",
  ]);
}

function overlongBatch(): PersistBatch {
  return batch(
    [accepted("3.00", "2024-03-04T12:00:00.000Z")],
    [
      {
        source: "INA",
        stationId: 18,
        raw: "too-long",
        reason: "x".repeat(501),
        fetchedAt: "2024-03-04T12:00:00.000Z",
      },
    ],
  );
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
