import type { FetchLike } from "../ina/types.ts";
import { INGEST_SOURCE } from "./constants.ts";
import type { DateRange } from "./date-range.ts";
import { IngestError } from "./errors.ts";
import type { FetchedReading, InaClient } from "./ports.ts";

const SERIES_18_OBSERVATIONS_URL =
  "https://alerta.ina.gob.ar/a5/obs/puntual/series/18/observaciones";
const USER_AGENT = "riometrics (github.com/ivancapurro/riometrics)";

export function createSeries18Source(options: { range: DateRange; fetch: FetchLike }): InaClient {
  return {
    async fetchReadings(signal: AbortSignal): Promise<readonly FetchedReading[]> {
      return await readSeries18(options.range, options.fetch, signal);
    },
  };
}

export function parseSeries18Body(body: string): readonly FetchedReading[] {
  const payload: unknown = JSON.parse(quoteValorNumbers(body));
  if (!Array.isArray(payload)) {
    throw new IngestError("INA series 18 payload must be an array");
  }
  return payload.map((item, index) => toFetchedReading(item, index));
}

export function quoteValorNumbers(body: string): string {
  const valorNumber = /"valor"\s*:\s*(-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/g;
  return body.replace(valorNumber, (_match, digits: string) => {
    return `"valor":${JSON.stringify(digits)}`;
  });
}

async function readSeries18(
  range: DateRange,
  fetchImpl: FetchLike,
  signal: AbortSignal,
): Promise<readonly FetchedReading[]> {
  const response = await fetchImpl(series18Url(range), {
    method: "GET",
    headers: {
      accept: "application/json",
      "user-agent": USER_AGENT,
    },
    signal,
  });
  if (!response.ok) {
    throw new IngestError(`INA responded with HTTP ${response.status}`);
  }
  return parseSeries18Body(await response.text());
}

function series18Url(range: DateRange): string {
  const url = new URL(SERIES_18_OBSERVATIONS_URL);
  url.searchParams.set("timestart", range.timestart);
  url.searchParams.set("timeend", range.timeend);
  return url.toString();
}

function toFetchedReading(item: unknown, index: number): FetchedReading {
  if (!isRecord(item)) {
    return emptyReading(`index ${index}`);
  }
  return {
    source: INGEST_SOURCE,
    seriesId: integerOrNull(item.series_id),
    stationId: integerOrNull(item.series_id),
    level: typeof item.valor === "string" ? item.valor : "",
    observedAt: typeof item.timestart === "string" ? item.timestart : "",
    raw: rawJson(item),
  };
}

function emptyReading(raw: string): FetchedReading {
  return {
    source: INGEST_SOURCE,
    seriesId: null,
    stationId: null,
    level: "",
    observedAt: "",
    raw,
  };
}

function integerOrNull(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    return null;
  }
  return value;
}

function rawJson(item: Record<string, unknown>): string {
  return JSON.stringify(item);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
