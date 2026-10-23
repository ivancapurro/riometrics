import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { FetchLike } from "../src/ina/types.ts";
import {
  allFetchedRowsRejected,
  allRejectedMessage,
  type FetchOutcome,
} from "../src/ingest/all-rows-rejected.ts";
import { FETCH_PHASE_MS, PERSIST_PHASE_MS, RECORD_PHASE_MS } from "../src/ingest/constants.ts";
import { databaseSecrets, readTlsDatabaseUrl } from "../src/ingest/database-url.ts";
import { rangeFromEnv } from "../src/ingest/date-range.ts";
import { IngestError } from "../src/ingest/errors.ts";
import { createSeries18Source } from "../src/ingest/ina-source.ts";
import { createNeonReadingsStore } from "../src/ingest/neon-store.ts";
import { type IngestOutcome, ingestReadings } from "../src/ingest/orchestrate.ts";
import type {
  Clock,
  InaClient,
  IngestPorts,
  IngestRunRecord,
  PhaseDeadlines,
  ReadingsStore,
  Redactor,
} from "../src/ingest/ports.ts";
import { createRedactor, redactError } from "../src/ingest/redact.ts";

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
  const database = readTlsDatabaseUrl(requiredDatabaseUrl(input.env.DATABASE_URL));
  const redact = createRedactor({ knownSecrets: databaseSecrets(database) });
  try {
    return await reportRun(input, database.href, redact);
  } catch (error) {
    input.stderr(redact(error));
    return 1;
  }
}

async function reportRun(
  input: CliInput,
  databaseUrl: string,
  redact: ReturnType<typeof createRedactor>,
): Promise<number> {
  const run = await ingestReadings(portsFor(input, databaseUrl, redact));
  input.stdout(formatRun(run));
  return exitCode(run, redact, input.stderr);
}

function exitCode(run: IngestOutcome, redact: Redactor, stderr: (line: string) => void): number {
  if (!run.ok) {
    stderr(run.error ?? "ingest failed");
    return 1;
  }
  return rejectedExit(run, redact, stderr);
}

function rejectedExit(
  run: IngestOutcome,
  redact: Redactor,
  stderr: (line: string) => void,
): number {
  const outcome = fetchOutcome(run);
  if (!allFetchedRowsRejected(outcome)) {
    return 0;
  }
  stderr(redact(allRejectedMessage(outcome.fetched)));
  return 1;
}

function fetchOutcome(run: IngestOutcome): FetchOutcome {
  return { fetched: run.fetched, accepted: run.accepted };
}

function requiredDatabaseUrl(value: string | undefined): string {
  const trimmed = value?.trim() ?? "";
  if (trimmed === "") {
    throw new IngestError("DATABASE_URL is required");
  }
  return trimmed;
}

function portsFor(
  input: CliInput,
  databaseUrl: string,
  redact: IngestPorts["redact"],
): IngestPorts {
  const clock = input.clock ?? systemClock;
  return {
    ina:
      input.ina ??
      createSeries18Source({
        range: rangeFromEnv(input.env, clock.now()),
        fetch: input.fetch ?? globalFetch,
      }),
    store: input.store ?? createNeonReadingsStore({ connectionString: databaseUrl }),
    clock,
    deadlines: phaseDeadlines(),
    redact,
  };
}

function phaseDeadlines(): PhaseDeadlines {
  return {
    fetch: () => AbortSignal.timeout(FETCH_PHASE_MS),
    persist: () => AbortSignal.timeout(PERSIST_PHASE_MS),
    record: () => AbortSignal.timeout(RECORD_PHASE_MS),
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
  process.exitCode = await runCli({
    env: process.env,
    stdout: (line) => {
      console.log(line);
    },
    stderr: (line) => {
      console.error(line);
    },
  });
}
