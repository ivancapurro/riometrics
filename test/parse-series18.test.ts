import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { InaParseError, latestObservation, parseSeries18Observations } from "../src/index.ts";

const FETCHED_AT = new Date("2026-10-22T16:05:00.000Z");
const FIXTURE_URL = new URL(
  "./fixtures/ina-series18-obs-2026-09-15_2026-10-22.json",
  import.meta.url,
);

const fixture: unknown = JSON.parse(readFileSync(fileURLToPath(FIXTURE_URL), "utf8"));

test("parseSeries18Observations maps the recorded Paso de la Patria fixture", () => {
  const parsed = parseSeries18Observations(fixture, FETCHED_AT);

  assert.equal(parsed.points.length, 38);
  assert.deepEqual(parsed.skipped, []);

  const byObservedAt = new Map(
    parsed.points.map((point) => [point.observedAt.toISOString(), point]),
  );
  assert.equal(byObservedAt.get("2026-10-20T03:00:00.000Z")?.levelM, 7.63);
  assert.equal(byObservedAt.get("2026-10-21T03:00:00.000Z")?.levelM, 7.74);
  assert.equal(byObservedAt.get("2026-10-22T03:00:00.000Z")?.levelM, 7.77);

  for (const point of parsed.points) {
    assert.equal(point.source, "INA");
    assert.equal(point.stationId, 18);
    assert.equal(point.fetchedAt.toISOString(), "2026-10-22T16:05:00.000Z");
    assert.notEqual(point.observedAt.toISOString(), point.fetchedAt.toISOString());
  }

  const newest = parsed.points.at(-1);
  assert.equal(newest?.observedAt.toISOString(), "2026-10-22T03:00:00.000Z");
  assert.equal(newest?.levelM, 7.77);
  for (let index = 1; index < parsed.points.length; index += 1) {
    const previous = parsed.points[index - 1];
    const current = parsed.points[index];
    assert.ok(previous);
    assert.ok(current);
    assert.ok(current.observedAt.getTime() >= previous.observedAt.getTime());
  }
});

test("parseSeries18Observations sorts out-of-order points by observedAt", () => {
  const parsed = parseSeries18Observations(
    [
      { timestart: "2026-10-22T03:00:00.000Z", valor: 7.77 },
      { timestart: "2026-10-20T03:00:00.000Z", valor: 7.63 },
      { timestart: "2026-10-21T03:00:00.000Z", valor: 7.74 },
    ],
    FETCHED_AT,
  );

  assert.deepEqual(
    parsed.points.map((point) => point.observedAt.toISOString()),
    ["2026-10-20T03:00:00.000Z", "2026-10-21T03:00:00.000Z", "2026-10-22T03:00:00.000Z"],
  );
  assert.deepEqual(
    parsed.points.map((point) => point.levelM),
    [7.63, 7.74, 7.77],
  );
});

test("parseSeries18Observations returns no points for an empty array", () => {
  const parsed = parseSeries18Observations([], FETCHED_AT);
  assert.deepEqual(parsed, { points: [], skipped: [] });
});

test("parseSeries18Observations skips malformed items and keeps the valid ones", () => {
  const parsed = parseSeries18Observations(
    [
      { timestart: "2026-10-22T03:00:00.000Z", valor: 7.77 },
      { timestart: "2026-10-21T03:00:00.000Z", valor: "7.74" },
      { timestart: "not-a-date", valor: 1 },
      { valor: 1 },
      { timestart: "2026-10-20T03:00:00.000Z" },
      null,
    ],
    FETCHED_AT,
  );

  assert.equal(parsed.points.length, 1);
  assert.equal(parsed.points[0]?.levelM, 7.77);
  assert.equal(parsed.points[0]?.observedAt.toISOString(), "2026-10-22T03:00:00.000Z");
  assert.deepEqual(
    parsed.skipped.map((item) => item.reason),
    ["non-numeric-valor", "bad-timestart", "bad-timestart", "missing-valor", "not-an-object"],
  );
  assert.deepEqual(
    parsed.skipped.map((item) => item.index),
    [1, 2, 3, 4, 5],
  );
});

test("parseSeries18Observations throws when the payload is not an array", () => {
  assert.throws(() => parseSeries18Observations({ valor: 7.77 }, FETCHED_AT), InaParseError);
});

test("latestObservation returns the newest point so the caller can judge a stale range", () => {
  const older = {
    source: "INA" as const,
    stationId: 18 as const,
    levelM: 7.29,
    observedAt: new Date("2026-10-18T03:00:00.000Z"),
    fetchedAt: FETCHED_AT,
  };
  const newer = {
    source: "INA" as const,
    stationId: 18 as const,
    levelM: 7.45,
    observedAt: new Date("2026-10-19T03:00:00.000Z"),
    fetchedAt: FETCHED_AT,
  };

  const latest = latestObservation([newer, older]);
  assert.ok(latest);
  assert.equal(latest.observedAt.toISOString(), "2026-10-19T03:00:00.000Z");
  assert.equal(latest.levelM, 7.45);

  const ageMs = FETCHED_AT.getTime() - latest.observedAt.getTime();
  assert.ok(ageMs > 24 * 60 * 60 * 1000);
});

test("latestObservation returns null when there are no points", () => {
  assert.equal(latestObservation([]), null);
});
