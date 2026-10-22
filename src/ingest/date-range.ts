import { IngestError } from "./errors.ts";

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export type DateRange = {
  timestart: string;
  timeend: string;
};

export function readDateRange(env: Record<string, string | undefined>): DateRange {
  const timestart = requiredDate(env.INGEST_TIMESTART, "INGEST_TIMESTART");
  const timeend = requiredDate(env.INGEST_TIMEEND, "INGEST_TIMEEND");
  if (timestart > timeend) {
    throw new IngestError("INGEST_TIMESTART must be on or before INGEST_TIMEEND");
  }
  return { timestart, timeend };
}

function requiredDate(value: string | undefined, name: string): string {
  if (value === undefined || !isRealDate(value)) {
    throw new IngestError(`${name} must be a real YYYY-MM-DD date`);
  }
  return value;
}

function isRealDate(value: string): boolean {
  if (!DATE_ONLY.test(value)) {
    return false;
  }
  const utc = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(utc.getTime()) && utc.toISOString().startsWith(`${value}T`);
}
