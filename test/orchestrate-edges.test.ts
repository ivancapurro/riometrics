import assert from "node:assert/strict";
import { test } from "node:test";

import { ingestReadings } from "../src/ingest/orchestrate.ts";
import {
  EDGE_NOW_ISO,
  HOUR_BEFORE_EDGE_NOW,
  readingsClient,
  sequenceClock,
  throwingClient,
} from "./helpers/edge-fixtures.ts";
import { FakeReadingsStore } from "./helpers/fake-readings-store.ts";
import { fixedClock, ingestPorts, openDeadlines } from "./helpers/readings.ts";

const BLANK_THROWN_VALUE = " \n\t";

test("stores ingest failed when the thrown value is blank", async () => {
  const store = new FakeReadingsStore();

  const run = await ingestReadings(
    ingestPorts({
      ina: throwingClient(BLANK_THROWN_VALUE),
      store,
      clock: fixedClock(EDGE_NOW_ISO),
    }),
  );

  assert.equal(run.ok, false);
  assert.equal(run.error, "ingest failed");
  assert.equal(run.pointsInserted, 0);
  assert.equal(run.pointsUpdated, 0);
  assert.equal(run.pointsRejected, 0);
  assert.equal(store.runs.length, 1);
});

test("keeps finishedAt at the start when the clock moves backward", async () => {
  const store = new FakeReadingsStore();

  const run = await ingestReadings(
    ingestPorts({
      ina: readingsClient([]),
      store,
      clock: sequenceClock([EDGE_NOW_ISO, HOUR_BEFORE_EDGE_NOW]),
    }),
  );

  assert.equal(run.ok, true);
  assert.equal(run.startedAt, EDGE_NOW_ISO);
  assert.equal(run.finishedAt, EDGE_NOW_ISO);
  assert.equal(run.pointsInserted, 0);
  assert.equal(run.pointsRejected, 0);
  assert.equal(run.error, null);
});

test("records ok false when fetch is already aborted", async () => {
  const store = new FakeReadingsStore();

  const run = await ingestReadings(
    ingestPorts({
      ina: readingsClient([]),
      store,
      clock: fixedClock(EDGE_NOW_ISO),
      deadlines: openDeadlines({ fetch: () => AbortSignal.abort() }),
    }),
  );

  assert.equal(run.ok, false);
  assert.equal(store.persistCalls, 0);
  assert.equal(store.runs.length, 1);
});
