import assert from "node:assert/strict";
import { test } from "node:test";

import { runCli } from "../scripts/ingest.ts";
import { assertTlsDatabaseUrl } from "../src/ingest/database-url.ts";
import { readDateRange } from "../src/ingest/date-range.ts";
import { IngestError } from "../src/ingest/errors.ts";
import {
  DAY_32,
  databaseUrl,
  dateEnv,
  LEAP_DAY,
  LONG_PASSWORD,
  MONTH_ZERO,
  NON_LEAP_FEB_29,
  NOT_A_DATE,
  NOVEMBER_FIRST,
  OCTOBER_LAST_DAY,
  RANGE_DAY,
} from "./helpers/edge-fixtures.ts";

test("accepts require and verify-full when the parameter case differs", () => {
  const requireUrl = databaseUrl({ extraQuery: "SSLMODE=REQUIRE" });
  const verifyUrl = databaseUrl({ extraQuery: "sslmode=Verify-Full" });

  assert.doesNotThrow(() => assertTlsDatabaseUrl(requireUrl));
  assert.doesNotThrow(() => assertTlsDatabaseUrl(verifyUrl));
});

test("accepts a url when every sslmode value is strong", () => {
  const url = databaseUrl({ extraQuery: "sslmode=require&sslmode=verify-full" });

  assert.doesNotThrow(() => assertTlsDatabaseUrl(url));
});

test("rejects a weak sslmode regardless of letter case and does not echo the password", () => {
  const url = databaseUrl({ extraQuery: "sslmode=DISABLE" });

  const message = ingestMessage(() => assertTlsDatabaseUrl(url));

  assert.match(message, /require, verify-ca, or verify-full/);
  assert.equal(message.includes(LONG_PASSWORD), false);
  assert.equal(message.includes(url), false);
});

test("rejects a non-postgres scheme, a missing user, a missing database, and a non-url", () => {
  const urls = [
    databaseUrl({ scheme: "http", sslmode: "require" }),
    databaseUrl({ user: "", sslmode: "require" }),
    databaseUrl({ database: "", sslmode: "require" }),
    "not a url",
  ];

  const messages = urls.map((url) => ingestMessage(() => assertTlsDatabaseUrl(url)));

  for (const message of messages) {
    assert.equal(message.includes(LONG_PASSWORD), false);
    assert.equal(message.includes("postgresql://"), false);
    assert.equal(message.includes("http://"), false);
  }
  assert.match(messages[0] ?? "", /postgres or postgresql scheme/);
  assert.match(messages[1] ?? "", /user, host, and database name/);
  assert.match(messages[2] ?? "", /user, host, and database name/);
  assert.match(messages[3] ?? "", /not a valid URL/);
});

test("accepts a strong url surrounded by whitespace", () => {
  const url = ` ${databaseUrl({ sslmode: "require" })}\n`;

  assert.doesNotThrow(() => assertTlsDatabaseUrl(url));
});

test("accepts a range that starts and ends on the same real date", () => {
  const env = dateEnv(RANGE_DAY, RANGE_DAY);

  const range = readDateRange(env);

  assert.deepEqual(range, { timestart: RANGE_DAY, timeend: RANGE_DAY });
});

test("accepts a leap day and the last day of October", () => {
  const leap = readDateRange(dateEnv(LEAP_DAY, LEAP_DAY));
  const monthEnd = readDateRange(dateEnv(OCTOBER_LAST_DAY, NOVEMBER_FIRST));

  assert.deepEqual(leap, { timestart: LEAP_DAY, timeend: LEAP_DAY });
  assert.deepEqual(monthEnd, { timestart: OCTOBER_LAST_DAY, timeend: NOVEMBER_FIRST });
});

test("rejects a non-leap February 29, a day 32, and a month 0", () => {
  const messages = [
    ingestMessage(() => readDateRange(dateEnv(NON_LEAP_FEB_29, NOVEMBER_FIRST))),
    ingestMessage(() => readDateRange(dateEnv(DAY_32, NOVEMBER_FIRST))),
    ingestMessage(() => readDateRange(dateEnv(MONTH_ZERO, NOVEMBER_FIRST))),
  ];

  for (const message of messages) {
    assert.match(message, /INGEST_TIMESTART must be a real YYYY-MM-DD date/);
  }
});

test("rejects a blank, whitespace, missing, or timestamp date", () => {
  const messages = [
    ingestMessage(() => readDateRange(dateEnv("", RANGE_DAY))),
    ingestMessage(() => readDateRange(dateEnv(" 2026-10-22", RANGE_DAY))),
    ingestMessage(() => readDateRange(dateEnv(RANGE_DAY, "2026-10-22 "))),
    ingestMessage(() => readDateRange({})),
    ingestMessage(() => readDateRange(dateEnv(NOT_A_DATE, RANGE_DAY))),
  ];

  assert.match(messages[0] ?? "", /INGEST_TIMESTART must be a real YYYY-MM-DD date/);
  assert.match(messages[1] ?? "", /INGEST_TIMESTART must be a real YYYY-MM-DD date/);
  assert.match(messages[2] ?? "", /INGEST_TIMEEND must be a real YYYY-MM-DD date/);
  assert.match(messages[3] ?? "", /INGEST_TIMESTART must be a real YYYY-MM-DD date/);
  assert.match(messages[4] ?? "", /INGEST_TIMESTART must be a real YYYY-MM-DD date/);
});

test("cli returns 1 for a blank database url and does not print a password", async () => {
  const lines: string[] = [];

  const code = await runCli({
    env: { DATABASE_URL: " \n\t", OTHER_SECRET: LONG_PASSWORD },
    stdout: (line) => {
      lines.push(line);
    },
    stderr: (line) => {
      lines.push(line);
    },
  });

  const output = lines.join("\n");
  assert.equal(code, 1);
  assert.match(output, /DATABASE_URL is required/);
  assert.equal(output.includes(LONG_PASSWORD), false);
});

test("cli returns 1 when a date is missing and does not print the database url", async () => {
  const url = databaseUrl({ sslmode: "require" });
  const lines: string[] = [];

  const code = await runCli({
    env: { DATABASE_URL: url, INGEST_TIMEEND: RANGE_DAY },
    stdout: (line) => {
      lines.push(line);
    },
    stderr: (line) => {
      lines.push(line);
    },
  });

  const output = lines.join("\n");
  assert.equal(code, 1);
  assert.match(output, /INGEST_TIMESTART must be a real YYYY-MM-DD date/);
  assert.equal(output.includes(LONG_PASSWORD), false);
  assert.equal(output.includes(url), false);
  assert.equal(output.includes("postgresql://"), false);
});

function ingestMessage(run: () => void): string {
  try {
    run();
  } catch (error) {
    assert.ok(error instanceof IngestError);
    return error.message;
  }
  assert.fail("expected IngestError");
}
