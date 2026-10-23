import assert from "node:assert/strict";
import { test } from "node:test";

import { ingestReadings } from "../src/ingest/orchestrate.ts";
import type { InaClient } from "../src/ingest/ports.ts";
import { FakeReadingsStore } from "./helpers/fake-readings-store.ts";
import { fetchedReading, fixedClock, ingestPorts, openDeadlines } from "./helpers/readings.ts";

const NOW = "2026-10-22T18:00:00.000Z";

function client(readings: ReturnType<typeof fetchedReading>[]): InaClient {
  return {
    async fetchReadings(signal: AbortSignal) {
      signal.throwIfAborted();
      return readings;
    },
  };
}

function failingClient(error: Error): InaClient {
  return {
    async fetchReadings(signal: AbortSignal): Promise<never> {
      signal.throwIfAborted();
      throw error;
    },
  };
}

test("inserts a new reading", async () => {
  const store = new FakeReadingsStore();
  const run = await ingestReadings(
    ingestPorts({ ina: client([fetchedReading()]), store, clock: fixedClock(NOW) }),
  );

  assert.equal(run.ok, true);
  assert.equal(run.pointsInserted, 1);
  assert.equal(run.pointsUpdated, 0);
  assert.equal(run.pointsRejected, 0);
  assert.equal(run.error, null);
  assert.equal(store.readings.length, 1);
  assert.equal(store.readings[0]?.level, "1.50");
  assert.equal(store.readings[0]?.fetchedAt, NOW);
  assert.equal(store.runs.length, 1);
});

test("leaves a reading unchanged when the stored level is equal", async () => {
  const store = new FakeReadingsStore();
  store.seed({
    source: "INA",
    stationId: 18,
    observedAt: "2026-10-20T03:00:00.000Z",
    level: "1.50",
    fetchedAt: "2026-10-21T12:00:00.000Z",
  });

  const run = await ingestReadings(
    ingestPorts({
      ina: client([fetchedReading({ level: "1.5" })]),
      store,
      clock: fixedClock(NOW),
    }),
  );

  assert.equal(run.pointsInserted, 0);
  assert.equal(run.pointsUpdated, 0);
  assert.equal(store.readings[0]?.level, "1.50");
  assert.equal(store.readings[0]?.fetchedAt, "2026-10-21T12:00:00.000Z");
});

test("counts an update when the level changes", async () => {
  const store = new FakeReadingsStore();
  store.seed({
    source: "INA",
    stationId: 18,
    observedAt: "2026-10-20T03:00:00.000Z",
    level: "1.50",
    fetchedAt: "2026-10-21T12:00:00.000Z",
  });

  const run = await ingestReadings(
    ingestPorts({
      ina: client([fetchedReading({ level: "2.25" })]),
      store,
      clock: fixedClock(NOW),
    }),
  );

  assert.equal(run.pointsInserted, 0);
  assert.equal(run.pointsUpdated, 1);
  assert.equal(store.readings[0]?.level, "2.25");
  assert.equal(store.readings[0]?.fetchedAt, NOW);
});

test("rejects a reading that is out of range, from a different series, or in the future", async () => {
  const store = new FakeReadingsStore();
  const run = await ingestReadings(
    ingestPorts({
      ina: client([
        fetchedReading({ level: "15.01", raw: "high" }),
        fetchedReading({ seriesId: 19, stationId: 19, raw: "other-series" }),
        fetchedReading({ observedAt: "2026-10-23T00:00:00.000Z", raw: "future" }),
      ]),
      store,
      clock: fixedClock(NOW),
    }),
  );

  assert.equal(run.ok, true);
  assert.equal(run.pointsInserted, 0);
  assert.equal(run.pointsUpdated, 0);
  assert.equal(run.pointsRejected, 3);
  assert.equal(store.readings.length, 0);
  assert.deepEqual(
    store.rejected.map((row) => row.reason),
    ["out-of-range", "wrong-series", "future-date"],
  );
});

test("records the run with a redacted error when INA fails", async () => {
  const password = "pw-ingest-core-should-not-leak";
  const databaseUrl = `postgresql://rio_ingest_gh:${password}@ep-example.neon.tech/riometrics?sslmode=require`;
  const store = new FakeReadingsStore();
  const run = await ingestReadings(
    ingestPorts({
      ina: failingClient(
        new Error(
          `connect ${databaseUrl} password=${password} rio_ingest_gh:${password}@ep-example.neon.tech`,
        ),
      ),
      store,
      clock: fixedClock(NOW),
    }),
  );

  assert.equal(store.persistCalls, 0);
  assert.equal(run.ok, false);
  assert.equal(run.pointsInserted, 0);
  assert.equal(run.pointsUpdated, 0);
  assert.equal(run.pointsRejected, 0);
  assert.equal(store.runs.length, 1);
  const error = run.error ?? "";
  assert.equal(error.includes(password), false);
  assert.equal(error.includes(databaseUrl), false);
  assert.equal(error.includes("password="), false);
  assert.equal(error.includes("postgresql://"), false);
  assert.doesNotMatch(error, /[^\s/:@]+:[^\s/:@]+@/);
});

test("records the run when the readings transaction fails", async () => {
  const password = "pw-ingest-core-should-not-leak";
  const databaseUrl = `postgres://rio_ingest_gh:${password}@ep-example.neon.tech/riometrics`;
  const store = new FakeReadingsStore();
  store.persistError = new Error(`transaction failed ${databaseUrl} password=${password}`);

  const run = await ingestReadings(
    ingestPorts({ ina: client([fetchedReading()]), store, clock: fixedClock(NOW) }),
  );

  assert.equal(store.persistCalls, 1);
  assert.equal(run.ok, false);
  assert.equal(run.pointsInserted, 0);
  const error = run.error ?? "";
  assert.equal(error.includes(password), false);
  assert.equal(error.includes("postgres://"), false);
  assert.equal(error.includes("password="), false);
});

test("records ok false when the fetch signal is already aborted", async () => {
  const store = new FakeReadingsStore();

  const run = await ingestReadings(
    ingestPorts({
      ina: client([]),
      store,
      clock: fixedClock(NOW),
      deadlines: openDeadlines({
        fetch: () => AbortSignal.abort(),
      }),
    }),
  );

  assert.equal(run.ok, false);
  assert.equal(store.persistCalls, 0);
  assert.equal(store.recordCalls, 1);
  assert.equal(store.runs.length, 1);
  assert.equal(store.runs[0]?.ok, false);
});
