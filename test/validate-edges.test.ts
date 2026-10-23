import assert from "node:assert/strict";
import { test } from "node:test";

import { classifyReadings, decideReading } from "../src/ingest/validate.ts";
import {
  DEFAULT_LEVEL,
  EDGE_NOW,
  EDGE_NOW_ISO,
  LEVEL_AT_MAXIMUM,
  LEVEL_AT_MINIMUM,
  LEVEL_OUTSIDE_RIVER_RANGE,
  LEVEL_WITH_TOO_MANY_DIGITS,
  malformedLevelText,
  NEGATIVE_ZERO_LEVEL,
  ONE_MILLISECOND_BEFORE_NOW,
  RAW_CHAR_LIMIT,
  SAME_INSTANT_IN_OFFSET,
  SERIES_18,
  seriesReading,
  whitespaceLevels,
} from "./helpers/edge-fixtures.ts";

test("accepts a level at the inclusive bounds -2 and 15", () => {
  const low = seriesReading({ level: LEVEL_AT_MINIMUM });
  const high = seriesReading({ level: LEVEL_AT_MAXIMUM });

  const lowDecision = decideReading(low, EDGE_NOW);
  const highDecision = decideReading(high, EDGE_NOW);

  assert.deepEqual(lowDecision, {
    kind: "accept",
    level: LEVEL_AT_MINIMUM,
    observedAt: EDGE_NOW_ISO,
  });
  assert.deepEqual(highDecision, {
    kind: "accept",
    level: LEVEL_AT_MAXIMUM,
    observedAt: EDGE_NOW_ISO,
  });
});

test("accepts negative zero as a level inside the range", () => {
  const reading = seriesReading({ level: NEGATIVE_ZERO_LEVEL });

  const decision = decideReading(reading, EDGE_NOW);

  assert.deepEqual(decision, {
    kind: "accept",
    level: NEGATIVE_ZERO_LEVEL,
    observedAt: EDGE_NOW_ISO,
  });
});

test("accepts an offset timestamp that names the same instant as now", () => {
  const reading = seriesReading({ observedAt: SAME_INSTANT_IN_OFFSET });

  const decision = decideReading(reading, EDGE_NOW);

  assert.deepEqual(decision, {
    kind: "accept",
    level: DEFAULT_LEVEL,
    observedAt: EDGE_NOW_ISO,
  });
});

test("accepts an observation one millisecond before now", () => {
  const reading = seriesReading({ observedAt: ONE_MILLISECOND_BEFORE_NOW });

  const decision = decideReading(reading, EDGE_NOW);

  assert.deepEqual(decision, {
    kind: "accept",
    level: DEFAULT_LEVEL,
    observedAt: ONE_MILLISECOND_BEFORE_NOW,
  });
});

test("rejects an empty or whitespace level as bad-level", () => {
  const decisions = whitespaceLevels().map((level) => {
    return decideReading(seriesReading({ level }), EDGE_NOW);
  });

  assert.deepEqual(
    decisions,
    whitespaceLevels().map(() => ({ kind: "reject", reason: "bad-level" })),
  );
});

test("rejects a unicode minus, fullwidth digits, and a comma decimal as bad-level", () => {
  const decisions = malformedLevelText().map((level) => {
    return decideReading(seriesReading({ level }), EDGE_NOW);
  });

  assert.deepEqual(decisions, [
    { kind: "reject", reason: "bad-level" },
    { kind: "reject", reason: "bad-level" },
    { kind: "reject", reason: "bad-level" },
  ]);
});

test("rejects a source that is not exactly INA before it reports a bad level", () => {
  const lowercase = seriesReading({ source: "ina", level: LEVEL_WITH_TOO_MANY_DIGITS });
  const padded = seriesReading({ source: "INA ", level: "" });

  const lowercaseDecision = decideReading(lowercase, EDGE_NOW);
  const paddedDecision = decideReading(padded, EDGE_NOW);

  assert.deepEqual(lowercaseDecision, { kind: "reject", reason: "wrong-series" });
  assert.deepEqual(paddedDecision, { kind: "reject", reason: "wrong-series" });
});

test("rejects a missing series id or station id as wrong-series", () => {
  const missingSeries = seriesReading({ seriesId: null });
  const missingStation = seriesReading({ stationId: null });

  const seriesDecision = decideReading(missingSeries, EDGE_NOW);
  const stationDecision = decideReading(missingStation, EDGE_NOW);

  assert.deepEqual(seriesDecision, { kind: "reject", reason: "wrong-series" });
  assert.deepEqual(stationDecision, { kind: "reject", reason: "wrong-series" });
});

test("keeps a null station id on the rejected row", () => {
  const reading = seriesReading({ seriesId: null, stationId: null, raw: "payload" });

  const batch = classifyReadings({
    readings: [reading],
    now: EDGE_NOW,
    fetchedAt: EDGE_NOW_ISO,
  });

  assert.equal(batch.accepted.length, 0);
  assert.equal(batch.rejected.length, 1);
  assert.equal(batch.rejected[0]?.stationId, null);
  assert.equal(batch.rejected[0]?.reason, "wrong-series");
  assert.equal(batch.rejected[0]?.raw, "payload");
});

test("keeps a raw payload of 4000 characters and drops the one character past the cap", () => {
  const exact = "x".repeat(RAW_CHAR_LIMIT);
  const onePast = `${exact}y`;
  const readings = [
    seriesReading({ level: "bad", raw: exact }),
    seriesReading({ level: "bad", raw: onePast }),
  ];

  const batch = classifyReadings({ readings, now: EDGE_NOW, fetchedAt: EDGE_NOW_ISO });

  assert.equal(batch.rejected[0]?.raw, exact);
  assert.equal(batch.rejected[1]?.raw.length, RAW_CHAR_LIMIT);
  assert.equal(batch.rejected[1]?.raw, exact);
});

test("classifies an empty list as nothing accepted and nothing rejected", () => {
  const batch = classifyReadings({ readings: [], now: EDGE_NOW, fetchedAt: EDGE_NOW_ISO });

  assert.deepEqual(batch, { accepted: [], rejected: [] });
});

test("rejects 999.99 as out-of-range and a four-digit integer as bad-level", () => {
  const wide = seriesReading({ level: LEVEL_OUTSIDE_RIVER_RANGE });
  const tooWide = seriesReading({ level: LEVEL_WITH_TOO_MANY_DIGITS });

  const wideDecision = decideReading(wide, EDGE_NOW);
  const tooWideDecision = decideReading(tooWide, EDGE_NOW);

  assert.deepEqual(wideDecision, { kind: "reject", reason: "out-of-range" });
  assert.deepEqual(tooWideDecision, { kind: "reject", reason: "bad-level" });
});

test("rejects a blank observed time as bad-time", () => {
  const reading = seriesReading({ observedAt: "" });

  const decision = decideReading(reading, EDGE_NOW);

  assert.deepEqual(decision, { kind: "reject", reason: "bad-time" });
});

test("rejects a lowercase z and a lowercase t as bad-time", () => {
  const lowercaseZone = seriesReading({ observedAt: "2026-10-22T18:00:00.000z" });
  const lowercaseSeparator = seriesReading({ observedAt: "2026-10-22t18:00:00.000Z" });

  const zoneDecision = decideReading(lowercaseZone, EDGE_NOW);
  const separatorDecision = decideReading(lowercaseSeparator, EDGE_NOW);

  assert.deepEqual(zoneDecision, { kind: "reject", reason: "bad-time" });
  assert.deepEqual(separatorDecision, { kind: "reject", reason: "bad-time" });
});

test("copies the fetched time onto an accepted series 18 row and keeps station 18", () => {
  const reading = seriesReading({ stationId: SERIES_18, seriesId: SERIES_18 });

  const batch = classifyReadings({
    readings: [reading],
    now: EDGE_NOW,
    fetchedAt: EDGE_NOW_ISO,
  });

  assert.equal(batch.accepted.length, 1);
  assert.equal(batch.rejected.length, 0);
  assert.equal(batch.accepted[0]?.stationId, SERIES_18);
  assert.equal(batch.accepted[0]?.fetchedAt, EDGE_NOW_ISO);
  assert.equal(batch.accepted[0]?.level, DEFAULT_LEVEL);
});
