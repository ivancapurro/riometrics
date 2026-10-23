import assert from "node:assert/strict";
import { test } from "node:test";

import { ERROR_MAX_CHARS } from "../src/ingest/constants.ts";
import { databaseSecrets, readTlsDatabaseUrl } from "../src/ingest/database-url.ts";
import { createRedactor, redactError } from "../src/ingest/redact.ts";

const PASSWORD = "pw-ingest-core-should-not-leak";
const DATABASE_URL = `postgresql://rio_ingest_gh:${PASSWORD}@ep-example.neon.tech/riometrics?sslmode=require`;

function assertSecretFree(text: string): void {
  assert.equal(text.includes(PASSWORD), false);
  assert.equal(text.includes(DATABASE_URL), false);
  assert.equal(text.includes("postgresql://"), false);
  assert.equal(text.includes("postgres://"), false);
  assert.equal(text.includes("password="), false);
  assert.doesNotMatch(text, /[^\s/:@]+:[^\s/:@]+@/);
}

test("redacts a postgres connection string, a password, and a password= or userinfo segment", () => {
  const message = [
    `connect failed: ${DATABASE_URL}`,
    `password=${PASSWORD}`,
    `userinfo rio_ingest_gh:${PASSWORD}@ep-example.neon.tech`,
    `bare ${PASSWORD}`,
  ].join(" ");
  const cause = new Error(`nested password=${PASSWORD} ${DATABASE_URL}`);
  const error = new Error(message, { cause });

  assertSecretFree(redactError(error));
});

const CHARACTERS_PAST_THE_CAP = 500;

test("redacts a secret that sits past the stored error cap", () => {
  const message = `${"x".repeat(ERROR_MAX_CHARS + CHARACTERS_PAST_THE_CAP)} postgres://user:${PASSWORD}@db.example/riometrics`;
  const redacted = redactError(new Error(message));

  assert.equal(redacted.includes(PASSWORD), false);
  assert.equal(redacted.includes("postgres://"), false);
  assert.equal(redacted.length <= ERROR_MAX_CHARS, true);
});

test("redacts a bare 64 hex password supplied as a known secret", () => {
  const password = "ab".repeat(32);
  const redactor = createRedactor({ knownSecrets: [password] });

  const text = redactor(new Error(`token ${password} station=18`));

  assert.equal(text.includes(password), false);
  assert.equal(text.includes("station=18"), true);
});

test("redacts a percent-encoded database password from its decoded form", () => {
  const encoded = "pw%40edge%2Fsecret";
  const decoded = "pw@edge/secret";
  const href = `postgresql://rio:${encoded}@db.example/riometrics?sslmode=require`;
  const database = readTlsDatabaseUrl(href);
  const redactor = createRedactor({ knownSecrets: databaseSecrets(database) });

  const text = redactor(new Error(decoded));

  assert.equal(database.decodedPassword, decoded);
  assert.equal(text.includes(decoded), false);
  assert.equal(text.includes(encoded), false);
  assert.equal(text.includes("password="), false);
  assert.doesNotMatch(text, /[^\s/:@]+:[^\s/:@]+@/);
  assert.match(text, /\[redacted\]/);
});

test("redacts a json password that contains an escaped quote", () => {
  const secret = String.raw`pw\"edge-should-not-leak`;
  const message = `{"password":"${secret}"} station=18`;

  const text = redactError(new Error(message));

  assert.equal(text.includes("edge-should-not-leak"), false);
  assert.equal(text.includes("station=18"), true);
});
