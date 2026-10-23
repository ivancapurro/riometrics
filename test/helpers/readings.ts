import type {
  Clock,
  FetchedReading,
  InaClient,
  IngestPorts,
  PhaseDeadlines,
  ReadingsStore,
} from "../../src/ingest/ports.ts";
import { redactError } from "../../src/ingest/redact.ts";

const OBSERVED_AT = "2026-10-20T03:00:00.000Z";

export function fetchedReading(overrides: Partial<FetchedReading> = {}): FetchedReading {
  return {
    source: "INA",
    seriesId: 18,
    stationId: 18,
    level: "1.50",
    observedAt: OBSERVED_AT,
    raw: '{"series_id":18,"valor":"1.50"}',
    ...overrides,
  };
}

export function openDeadlines(overrides: Partial<PhaseDeadlines> = {}): PhaseDeadlines {
  return {
    fetch: overrides.fetch ?? freshSignal,
    persist: overrides.persist ?? freshSignal,
    record: overrides.record ?? freshSignal,
  };
}

export function ingestPorts(input: {
  ina: InaClient;
  store: ReadingsStore;
  clock: Clock;
  deadlines?: PhaseDeadlines;
  redact?: IngestPorts["redact"];
}): IngestPorts {
  return {
    ina: input.ina,
    store: input.store,
    clock: input.clock,
    deadlines: input.deadlines ?? openDeadlines(),
    redact: input.redact ?? redactError,
  };
}

function freshSignal(): AbortSignal {
  return new AbortController().signal;
}

export function fixedClock(iso: string): Clock {
  const now = new Date(iso);
  return {
    now(): Date {
      return new Date(now.getTime());
    },
  };
}
