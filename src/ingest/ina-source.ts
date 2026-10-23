import {
  INA_MAX_BYTES,
  INA_MAX_RETRIES,
  INA_RETRY_DELAY_MS,
  INA_TIMEOUT_MS,
} from "../ina/constants.ts";
import { InaRequestError } from "../ina/errors.ts";
import { requestText } from "../ina/request-text.ts";
import { INA_USER_AGENT, series18Url } from "../ina/series18-url.ts";
import type { FetchLike } from "../ina/types.ts";
import { INGEST_SOURCE, SERIES_18_ID } from "./constants.ts";
import type { DateRange } from "./date-range.ts";
import { IngestError } from "./errors.ts";
import type { FetchedReading, InaClient } from "./ports.ts";

export function createSeries18Source(options: { range: DateRange; fetch: FetchLike }): InaClient {
  return {
    async fetchReadings(signal: AbortSignal): Promise<readonly FetchedReading[]> {
      try {
        return await readSeries18(options.range, options.fetch, signal);
      } catch (error) {
        throw asIngestError(error);
      }
    },
  };
}

export function parseSeries18Body(body: string): readonly FetchedReading[] {
  const payload = parsePayload(body);
  if (!Array.isArray(payload)) {
    throw new IngestError("INA series 18 payload must be an array");
  }
  return payload.map((item) => toFetchedReading(item));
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
  const response = await requestText(series18Url(range), {
    fetch: fetchImpl,
    userAgent: INA_USER_AGENT,
    timeoutMs: INA_TIMEOUT_MS,
    maxRetries: INA_MAX_RETRIES,
    retryDelayMs: INA_RETRY_DELAY_MS,
    maxBytes: INA_MAX_BYTES,
    signal,
  });
  if (response.status < 200 || response.status >= 300) {
    throw new IngestError(`INA responded with HTTP ${response.status}`);
  }
  return parseSeries18Body(response.text);
}

function parsePayload(body: string): unknown {
  try {
    return JSON.parse(quoteValorNumbers(body));
  } catch (error) {
    const kind = error instanceof Error ? error.name : "Error";
    throw new IngestError(`INA payload is malformed JSON (${kind}, ${body.length} bytes)`);
  }
}

function toFetchedReading(item: unknown): FetchedReading {
  if (!isRecord(item)) {
    return emptyReading(JSON.stringify(item) ?? "null");
  }
  const seriesId = integerOrNull(item.series_id);
  return {
    source: INGEST_SOURCE,
    seriesId,
    stationId: seriesId === SERIES_18_ID ? SERIES_18_ID : null,
    level: typeof item.valor === "string" ? item.valor : "",
    observedAt: typeof item.timestart === "string" ? item.timestart : "",
    raw: JSON.stringify(item),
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

function asIngestError(error: unknown): IngestError {
  if (error instanceof IngestError) {
    return error;
  }
  if (error instanceof InaRequestError) {
    return new IngestError(error.message);
  }
  return new IngestError("INA request failed");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
