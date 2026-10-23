import assert from "node:assert/strict";
import { test } from "node:test";
import { runCli } from "../scripts/ingest.ts";
import { assertTlsDatabaseUrl } from "../src/ingest/database-url.ts";
import { readDateRange } from "../src/ingest/date-range.ts";
import { IngestError } from "../src/ingest/errors.ts";
import type { InaClient } from "../src/ingest/ports.ts";
import { FakeReadingsStore } from "./helpers/fake-readings-store.ts";
import { fetchedReading, fixedClock } from "./helpers/readings.ts";

const PASSWORD = "pw-cli-should-not-leak";
const VALID_URL = `postgresql://rio_ingest_gh:${PASSWORD}@ep-example.neon.tech/riometrics?sslmode=require`;

const STRONG_URLS = [
  { name: "require", url: VALID_URL },
  {
    name: "verify-ca",
    url: "postgresql://user:secret@db.example/riometrics?sslmode=verify-ca",
  },
  {
    name: "verify-full",
    url: "postgresql://user:secret@db.example/riometrics?sslmode=verify-full",
  },
] as const;

for (const { name, url } of STRONG_URLS) {
  test(`assertTlsDatabaseUrl accepts sslmode ${name}`, () => {
    assert.equal(assertTlsDatabaseUrl(url), url);
  });
}

const WEAK_MODES = [
  { name: "disable", mode: "disable" },
  { name: "allow", mode: "allow" },
  { name: "prefer", mode: "prefer" },
  { name: "missing", mode: "" },
] as const;

for (const { name, mode } of WEAK_MODES) {
  test(`assertTlsDatabaseUrl rejects sslmode ${name} without echoing the url`, () => {
    const url =
      mode === ""
        ? `postgresql://user:${PASSWORD}@db.example/riometrics`
        : `postgresql://user:${PASSWORD}@db.example/riometrics?sslmode=${mode}`;
    assert.throws(
      () => assertTlsDatabaseUrl(url),
      (error: unknown) => {
        assert.ok(error instanceof IngestError);
        assert.equal(error.message.includes(PASSWORD), false);
        assert.equal(error.message.includes(url), false);
        return true;
      },
    );
  });
}

test("assertTlsDatabaseUrl rejects a url when any sslmode is weaker than require", () => {
  const url = `postgresql://user:${PASSWORD}@db.example/riometrics?sslmode=require&sslmode=disable`;
  assert.throws(() => assertTlsDatabaseUrl(url), /require, verify-ca, or verify-full/);
});

test("readDateRange requires two real dates in order", () => {
  assert.deepEqual(
    readDateRange({ INGEST_TIMESTART: "2026-10-01", INGEST_TIMEEND: "2026-10-22" }),
    { timestart: "2026-10-01", timeend: "2026-10-22" },
  );
  assert.throws(
    () => readDateRange({ INGEST_TIMESTART: "2026-02-31", INGEST_TIMEEND: "2026-10-22" }),
    IngestError,
  );
  assert.throws(
    () => readDateRange({ INGEST_TIMESTART: "2026-10-22", INGEST_TIMEEND: "2026-10-01" }),
    IngestError,
  );
});

test("cli rejects a database url without require-or-stronger tls and does not print it", async () => {
  const lines: string[] = [];
  const url = `postgresql://rio_ingest_gh:${PASSWORD}@ep-example.neon.tech/riometrics?sslmode=prefer`;
  const code = await runCli({
    env: {
      DATABASE_URL: url,
      INGEST_TIMESTART: "2026-10-01",
      INGEST_TIMEEND: "2026-10-22",
    },
    stdout: (line) => {
      lines.push(line);
    },
    stderr: (line) => {
      lines.push(line);
    },
  });

  const output = lines.join("\n");
  assert.equal(code, 1);
  assert.match(output, /sslmode/);
  assert.equal(output.includes(PASSWORD), false);
  assert.equal(output.includes(url), false);
  assert.equal(output.includes("postgresql://"), false);
});

test("cli prints counts for an injected run and does not print the database url", async () => {
  const lines: string[] = [];
  const store = new FakeReadingsStore();
  const ina: InaClient = {
    async fetchReadings(signal: AbortSignal) {
      signal.throwIfAborted();
      return [fetchedReading()];
    },
  };
  const code = await runCli({
    env: { DATABASE_URL: VALID_URL },
    stdout: (line) => {
      lines.push(`out:${line}`);
    },
    stderr: (line) => {
      lines.push(`err:${line}`);
    },
    ina,
    store,
    clock: fixedClock("2026-10-22T18:00:00.000Z"),
  });

  const output = lines.join("\n");
  assert.equal(code, 0);
  assert.match(output, /ok inserted=1 updated=0 rejected=0/);
  assert.equal(output.includes(PASSWORD), false);
  assert.equal(output.includes(VALID_URL), false);
  assert.equal(store.runs[0]?.ok, true);
});

test("returns 1 when recording the run fails and does not record a second run", async () => {
  const lines: string[] = [];
  const store = new FakeReadingsStore();
  store.recordError = new Error(`record failed ${VALID_URL} ${PASSWORD}`);
  const ina: InaClient = {
    async fetchReadings(signal: AbortSignal) {
      signal.throwIfAborted();
      return [fetchedReading()];
    },
  };

  const code = await runCli({
    env: { DATABASE_URL: VALID_URL },
    stdout: (line) => {
      lines.push(line);
    },
    stderr: (line) => {
      lines.push(line);
    },
    ina,
    store,
    clock: fixedClock("2026-10-22T18:00:00.000Z"),
  });

  const output = lines.join("\n");
  assert.equal(code, 1);
  assert.equal(store.persistCalls, 1);
  assert.equal(store.recordCalls, 1);
  assert.equal(store.runs.length, 0);
  assert.equal(output.includes(PASSWORD), false);
  assert.equal(output.includes(VALID_URL), false);
});
