import assert from "node:assert/strict";
import { test } from "node:test";

import { lookbackRange } from "../src/ingest/date-range.ts";

test("lookback ends on the ART date just before UTC midnight rolls the calendar", () => {
  const beforeArtMidnight = new Date("2026-10-23T02:30:00.000Z");

  assert.deepEqual(lookbackRange(beforeArtMidnight), {
    timestart: "2026-10-15",
    timeend: "2026-10-22",
  });
});

test("lookback ends on the ART date just after ART midnight", () => {
  const afterArtMidnight = new Date("2026-10-23T03:30:00.000Z");

  assert.deepEqual(lookbackRange(afterArtMidnight), {
    timestart: "2026-10-16",
    timeend: "2026-10-23",
  });
});
