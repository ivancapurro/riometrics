import assert from "node:assert/strict";
import { test } from "node:test";

import { redactError } from "../src/ingest/redact.ts";
import {
  databaseUrl,
  ERROR_CHAR_LIMIT,
  LEVEL_NOTE,
  LONG_PASSWORD,
  PASSWORD_AT_MIN_LENGTH,
  PASSWORD_BELOW_MIN_LENGTH,
  REDACTION_MARKER,
  STATION_NOTE,
  UNICODE_PASSWORD,
} from "./helpers/edge-fixtures.ts";

const ERROR_PREFIX = "Error: ";
const NEIGHBOR_USER = "user=alice";

test("redacts a password query parameter and leaves the neighboring parameters", () => {
  const message = `https://example.com/a?${NEIGHBOR_USER}&PASSWORD=${LONG_PASSWORD}&${LEVEL_NOTE}`;

  const text = redactError(new Error(message));

  assert.equal(text.includes(LONG_PASSWORD), false);
  assert.equal(text.includes(NEIGHBOR_USER), true);
  assert.equal(text.includes(LEVEL_NOTE), true);
  assert.equal(text.includes("PASSWORD="), false);
});

test("redacts a postgres url inside an array and leaves the other entry", () => {
  const url = databaseUrl({ sslmode: "require" });

  const text = redactError([STATION_NOTE, url]);

  assert.equal(text.includes(LONG_PASSWORD), false);
  assert.equal(text.includes("postgresql://"), false);
  assert.equal(text.includes(STATION_NOTE), true);
});

test("redacts a string cause and leaves the outer station note", () => {
  const error = new Error(`outer ${STATION_NOTE}`, { cause: `password=${LONG_PASSWORD}` });

  const text = redactError(error);

  assert.equal(text.includes(LONG_PASSWORD), false);
  assert.equal(text.includes(STATION_NOTE), true);
  assert.equal(text.includes("outer"), true);
});

test("keeps an existing redaction marker and removes a different password", () => {
  const message = `${REDACTION_MARKER} password=${LONG_PASSWORD} ${STATION_NOTE}`;

  const text = redactError(new Error(message));

  assert.equal(text.includes(LONG_PASSWORD), false);
  assert.equal(text.includes(REDACTION_MARKER), true);
  assert.equal(text.includes(STATION_NOTE), true);
});

test("renders null and undefined as those words", () => {
  const fromNull = redactError(null);
  const fromUndefined = redactError(undefined);

  assert.equal(fromNull, "null");
  assert.equal(fromUndefined, "undefined");
});

test("keeps an error of exactly 2000 characters and cuts the next character", () => {
  const body = "m".repeat(ERROR_CHAR_LIMIT - ERROR_PREFIX.length);
  const exactError = new Error(body);
  const longerError = new Error(`${body}z`);

  const exact = redactError(exactError);
  const longer = redactError(longerError);

  assert.equal(exact, `${ERROR_PREFIX}${body}`);
  assert.equal(exact.length, ERROR_CHAR_LIMIT);
  assert.equal(longer.length, ERROR_CHAR_LIMIT);
  assert.equal(longer.endsWith("z"), false);
});

test("removes an 8 character password from the parameter and from bare text", () => {
  const message = `password=${PASSWORD_AT_MIN_LENGTH} bare ${PASSWORD_AT_MIN_LENGTH} ${STATION_NOTE}`;

  const text = redactError(new Error(message));

  assert.equal(text.includes(PASSWORD_AT_MIN_LENGTH), false);
  assert.equal(text.includes(STATION_NOTE), true);
});

test("removes a 7 character password only from the parameter and leaves the bare word", () => {
  const message = `password=${PASSWORD_BELOW_MIN_LENGTH} bare ${PASSWORD_BELOW_MIN_LENGTH} ${STATION_NOTE}`;

  const text = redactError(new Error(message));

  assert.equal(text.includes(`password=${PASSWORD_BELOW_MIN_LENGTH}`), false);
  assert.equal(text.includes(`bare ${PASSWORD_BELOW_MIN_LENGTH}`), true);
  assert.equal(text.includes(STATION_NOTE), true);
});

test("redacts a unicode password in a postgres url and leaves the station note", () => {
  const message = `${databaseUrl({ password: UNICODE_PASSWORD, sslmode: "require" })} ${STATION_NOTE}`;

  const text = redactError(new Error(message));

  assert.equal(text.includes(UNICODE_PASSWORD), false);
  assert.equal(text.includes("postgresql://"), false);
  assert.equal(text.includes(STATION_NOTE), true);
});

test("does not print a password that sits on a non-Error cause object", () => {
  const error = new Error(`outer ${STATION_NOTE}`, {
    cause: { password: LONG_PASSWORD, station: 18 },
  });

  const text = redactError(error);

  assert.equal(text.includes(LONG_PASSWORD), false);
  assert.equal(text.includes(STATION_NOTE), true);
});
