import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { FetchLike } from "../src/ina/types.ts";
import { INGEST_TIMEOUT_MS } from "../src/ingest/constants.ts";
import { assertTlsDatabaseUrl } from "../src/ingest/database-url.ts";
import { readDateRange } from "../src/ingest/date-range.ts";
import { IngestError } from "../src/ingest/errors.ts";
import { createSeries18Source } from "../src/ingest/ina-source.ts";
import { createNeonReadingsStore } from "../src/ingest/neon-store.ts";
import { ingestReadings } from "../src/ingest/orchestrate.ts";
import type { Clock, InaClient, IngestRunRecord, ReadingsStore } from "../src/ingest/ports.ts";
import { redactError } from "../src/ingest/redact.ts";

export type CliInput = {
  env: Record<string, string | undefined>;
  stdout: (line: string) => void;
  stderr: (line: string) => void;
  ina?: InaClient;
  store?: ReadingsStore;
  clock?: Clock;
  fetch?: FetchLike;
};

const systemClock: Clock = {
  now(): Date {
    return new Date();
  },
};

export async function runCli(input: CliInput): Promise<number> {
  try {
    return await executeCli(input);
  } catch (error) {
    input.stderr(redactError(error));
    return 1;
  }
}

async function executeCli(input: CliInput): Promise<number> {
  const databaseUrl = requiredDatabaseUrl(input.env.DATABASE_URL);
  assertTlsDatabaseUrl(databaseUrl);
  const run = await ingestReadings(
    portsFor(input, databaseUrl),
    AbortSignal.timeout(INGEST_TIMEOUT_MS),
  );
  input.stdout(formatRun(run));
  if (!run.ok) {
    input.stderr(run.error ?? "ingest failed");
    return 1;
  }
  return 0;
}

function requiredDatabaseUrl(value: string | undefined): string {
  if (value === undefined || value.trim() === "") {
    throw new IngestError("DATABASE_URL is required");
  }
  return value;
}

function portsFor(input: CliInput, databaseUrl: string) {
  return {
    ina:
      input.ina ??
      createSeries18Source({ range: readDateRange(input.env), fetch: input.fetch ?? globalFetch }),
    store: input.store ?? createNeonReadingsStore({ connectionString: databaseUrl }),
    clock: input.clock ?? systemClock,
  };
}

async function globalFetch(input: string, init: RequestInit): Promise<Response> {
  return await globalThis.fetch(input, init);
}

function formatRun(run: IngestRunRecord): string {
  const status = run.ok ? "ok" : "failed";
  const inserted = `inserted=${run.pointsInserted}`;
  const updated = `updated=${run.pointsUpdated}`;
  const rejected = `rejected=${run.pointsRejected}`;
  return `${status} ${inserted} ${updated} ${rejected}`;
}

function isDirectRun(): boolean {
  const entry = process.argv[1];
  if (entry === undefined) {
    return false;
  }
  return realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url));
}

if (isDirectRun()) {
  try {
    process.exitCode = await runCli({
      env: process.env,
      stdout: (line) => {
        console.log(line);
      },
      stderr: (line) => {
        console.error(line);
      },
    });
  } catch (error) {
    console.error(redactError(error));
    process.exitCode = 1;
  }
}
