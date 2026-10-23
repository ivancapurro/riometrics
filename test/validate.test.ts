import assert from "node:assert/strict";
import { test } from "node:test";

import { decideReading } from "../src/ingest/validate.ts";
import { fetchedReading } from "./helpers/readings.ts";

const NOW = new Date("2026-10-22T18:00:00.000Z");

test("accepts a series 18 level inside the range at the current instant", () => {
  const decision = decideReading(
    fetchedReading({ observedAt: "2026-10-22T18:00:00.000Z", level: "1.50" }),
    NOW,
  );
  assert.deepEqual(decision, {
    kind: "accept",
    level: "1.50",
    observedAt: "2026-10-22T18:00:00.000Z",
  });
});

test("rejects a level outside -2 through 15", () => {
  const high = decideReading(fetchedReading({ level: "15.01" }), NOW);
  const low = decideReading(fetchedReading({ level: "-2.01" }), NOW);
  assert.deepEqual(high, { kind: "reject", reason: "out-of-range" });
  assert.deepEqual(low, { kind: "reject", reason: "out-of-range" });
});

test("rejects a different series", () => {
  const decision = decideReading(fetchedReading({ seriesId: 19, stationId: 19 }), NOW);
  assert.deepEqual(decision, { kind: "reject", reason: "wrong-series" });
});

test("rejects a future observation", () => {
  const decision = decideReading(fetchedReading({ observedAt: "2026-10-22T18:00:00.001Z" }), NOW);
  assert.deepEqual(decision, { kind: "reject", reason: "future-date" });
});

test("rejects a level that is not strict decimal text", () => {
  const decision = decideReading(fetchedReading({ level: "1e2" }), NOW);
  assert.deepEqual(decision, { kind: "reject", reason: "bad-level" });
});

test("rejects an observed time without a zone", () => {
  const decision = decideReading(fetchedReading({ observedAt: "2026-10-22" }), NOW);
  assert.deepEqual(decision, { kind: "reject", reason: "bad-time" });
});
