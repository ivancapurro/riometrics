import assert from "node:assert/strict";
import { test } from "node:test";

import { redactError } from "../src/ingest/redact.ts";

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

test("redacts a secret that sits past the stored error cap", () => {
  const message = `${"x".repeat(2500)} postgres://user:${PASSWORD}@db.example/riometrics`;
  const redacted = redactError(new Error(message));

  assert.equal(redacted.includes(PASSWORD), false);
  assert.equal(redacted.includes("postgres://"), false);
  assert.equal(redacted.length <= 2000, true);
});
