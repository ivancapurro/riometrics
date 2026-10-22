import assert from "node:assert/strict";
import { test } from "node:test";

import { toUtcIso } from "../src/ingest/utc.ts";

test("toUtcIso converts an offset instant to UTC", () => {
  assert.equal(toUtcIso("2026-10-22T00:00:00-03:00"), "2026-10-22T03:00:00.000Z");
  assert.equal(toUtcIso("2026-10-22T03:00:00.000Z"), "2026-10-22T03:00:00.000Z");
});

test("toUtcIso rejects date-only text and timestamps without a zone", () => {
  assert.equal(toUtcIso("2026-10-22"), null);
  assert.equal(toUtcIso("2026-10-22T03:00:00"), null);
  assert.equal(toUtcIso("not-a-date"), null);
  assert.equal(toUtcIso(""), null);
});
