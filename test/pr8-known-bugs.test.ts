/**
 * These tests state behavior the ingest should have. They fail on the current
 * production code, so each one is marked todo and stays out of the passing set.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

import { parseSeries18Body } from "../src/ingest/ina-source.ts";
import { redactError } from "../src/ingest/redact.ts";
import { classifyReadings, decideReading } from "../src/ingest/validate.ts";
import {
  DATABASE_HOST,
  DEFAULT_LEVEL,
  EDGE_NOW,
  EDGE_NOW_ISO,
  ERROR_CHAR_LIMIT,
  LONG_PASSWORD,
  RAW_CHAR_LIMIT,
  REDACTION_MARKER,
  SERIES_18,
  STATION_NOTE,
  seriesReading,
} from "./helpers/edge-fixtures.ts";

const KNOWN_BUG = "fails on current production behavior";
const ERROR_PREFIX = "Error: ";
const EMOJI = "😀";
const MALFORMED_LEVEL = "not-a-level";
const MALFORMED_TIME = "not-a-time";
const HIGH_SURROGATE_START = 0xd800;
const HIGH_SURROGATE_END = 0xdbff;
const IMPOSSIBLE_FEBRUARY = "2026-02-31T00:00:00.000Z";
const IMPOSSIBLE_APRIL = "2026-04-31T00:00:00.000Z";
const HOUR_24 = "2026-10-22T24:00:00.000Z";
const AFTER_HOUR_24 = "2026-10-23T12:00:00.000Z";
const MARKER_WORD = "redacted";
const JSON_SNIPPET_SECRET = "edge-secret";
const EMPTY_SOURCE = "";
const REJECTED_RAW = "payload";

test("rejects February 31 instead of storing a later day", { todo: KNOWN_BUG }, () => {
  const reading = seriesReading({ observedAt: IMPOSSIBLE_FEBRUARY });

  const decision = decideReading(reading, EDGE_NOW);

  assert.deepEqual(decision, { kind: "reject", reason: "bad-time" });
});

test("rejects April 31 instead of storing a later day", { todo: KNOWN_BUG }, () => {
  const reading = seriesReading({ observedAt: IMPOSSIBLE_APRIL });

  const decision = decideReading(reading, EDGE_NOW);

  assert.deepEqual(decision, { kind: "reject", reason: "bad-time" });
});

test("rejects hour 24 instead of storing the next day", { todo: KNOWN_BUG }, () => {
  const reading = seriesReading({ observedAt: HOUR_24, level: DEFAULT_LEVEL });

  const decision = decideReading(reading, new Date(AFTER_HOUR_24));

  assert.deepEqual(decision, { kind: "reject", reason: "bad-time" });
});

test("keeps an empty source on the rejected row", { todo: KNOWN_BUG }, () => {
  const reading = seriesReading({
    source: EMPTY_SOURCE,
    level: MALFORMED_LEVEL,
    observedAt: MALFORMED_TIME,
    raw: REJECTED_RAW,
  });

  const batch = classifyReadings({
    readings: [reading],
    now: EDGE_NOW,
    fetchedAt: EDGE_NOW_ISO,
  });

  assert.equal(batch.rejected.length, 1);
  assert.equal(batch.rejected[0]?.source, EMPTY_SOURCE);
  assert.equal(batch.rejected[0]?.reason, "wrong-series");
  assert.equal(batch.rejected[0]?.raw, REJECTED_RAW);
});

test("redacts a password nested in JSON and leaves the station id", { todo: KNOWN_BUG }, () => {
  const payload = JSON.stringify({
    station: SERIES_18,
    connection: { password: LONG_PASSWORD, host: DATABASE_HOST },
    note: DEFAULT_LEVEL,
  });

  const text = redactError(new Error(payload));

  assert.equal(text.includes(LONG_PASSWORD), false);
  assert.equal(text.includes(`"station":${SERIES_18}`), true);
  assert.equal(text.includes(DATABASE_HOST), true);
  assert.equal(text.includes(DEFAULT_LEVEL), true);
});

test("redacts a bearer token and leaves the station note", { todo: KNOWN_BUG }, () => {
  const message = `Authorization: Bearer ${LONG_PASSWORD}\n${STATION_NOTE}`;

  const text = redactError(new Error(message));

  assert.equal(text.includes(LONG_PASSWORD), false);
  assert.equal(text.includes(STATION_NOTE), true);
});

test("does not nest the marker when the password is the word redacted", { todo: KNOWN_BUG }, () => {
  const message = `password=${MARKER_WORD} ${STATION_NOTE}`;

  const text = redactError(new Error(message));

  assert.equal(text, `${ERROR_PREFIX}${REDACTION_MARKER} ${STATION_NOTE}`);
});

test("drops a secret quoted in a malformed JSON error", { todo: KNOWN_BUG }, () => {
  const text = redactError(thrownBy(() => parseSeries18Body(JSON_SNIPPET_SECRET)));

  assert.equal(text.includes(JSON_SNIPPET_SECRET), false);
});

test("does not end a capped error on a split emoji", { todo: KNOWN_BUG }, () => {
  const room = ERROR_CHAR_LIMIT - ERROR_PREFIX.length;
  const message = `${"a".repeat(room - 1)}${EMOJI}`;

  const text = redactError(new Error(message));

  assert.equal(text.length <= ERROR_CHAR_LIMIT, true);
  assert.equal(endsOnHighSurrogate(text), false);
});

test("does not end a capped raw payload on a split emoji", { todo: KNOWN_BUG }, () => {
  const raw = `${"a".repeat(RAW_CHAR_LIMIT - 1)}${EMOJI}`;
  const reading = seriesReading({ level: MALFORMED_LEVEL, raw });

  const batch = classifyReadings({
    readings: [reading],
    now: EDGE_NOW,
    fetchedAt: EDGE_NOW_ISO,
  });
  const stored = batch.rejected[0]?.raw ?? "";

  assert.equal(stored.length <= RAW_CHAR_LIMIT, true);
  assert.equal(endsOnHighSurrogate(stored), false);
});

function thrownBy(run: () => void): unknown {
  try {
    run();
  } catch (error) {
    return error;
  }
  assert.fail("expected a throw");
}

function endsOnHighSurrogate(text: string): boolean {
  const last = text.charCodeAt(text.length - 1);
  return last >= HIGH_SURROGATE_START && last <= HIGH_SURROGATE_END;
}
