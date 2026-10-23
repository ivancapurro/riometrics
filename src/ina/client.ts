import { INA_MAX_BYTES, INA_MAX_RETRIES, INA_RETRY_DELAY_MS, INA_TIMEOUT_MS } from "./constants.ts";
import { InaRequestError } from "./errors.ts";
import { parseSeries18Observations } from "./parse-series18.ts";
import { requestText, responseExcerpt } from "./request-text.ts";
import { INA_USER_AGENT, series18ObservationsUrl } from "./series18-url.ts";
import type {
  FetchLike,
  InaClientOptions,
  InaDateRange,
  InaSeries18Client,
  Series18ParseResult,
} from "./types.ts";

type ResolvedClientOptions = {
  fetch: FetchLike;
  now: () => Date;
  timeoutMs: number;
  maxRetries: number;
  retryDelayMs: number;
  userAgent: string;
};

function resolveOptions(options: InaClientOptions | undefined): ResolvedClientOptions {
  const maxRetries = options?.maxRetries ?? INA_MAX_RETRIES;
  if (!Number.isInteger(maxRetries) || maxRetries < 0) {
    throw new InaRequestError("INA maxRetries must be a non-negative integer");
  }
  const timeoutMs = options?.timeoutMs ?? INA_TIMEOUT_MS;
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new InaRequestError("INA timeoutMs must be a positive number");
  }
  const retryDelayMs = options?.retryDelayMs ?? INA_RETRY_DELAY_MS;
  if (!Number.isFinite(retryDelayMs) || retryDelayMs < 0) {
    throw new InaRequestError("INA retryDelayMs must be a non-negative number");
  }
  return {
    fetch:
      options?.fetch ??
      (async (input, init) => {
        return await globalThis.fetch(input, init);
      }),
    now: options?.now ?? (() => new Date()),
    timeoutMs,
    maxRetries,
    retryDelayMs,
    userAgent: options?.userAgent ?? INA_USER_AGENT,
  };
}

async function requestJson(url: string, options: ResolvedClientOptions): Promise<unknown> {
  const result = await requestText(url, {
    fetch: options.fetch,
    userAgent: options.userAgent,
    timeoutMs: options.timeoutMs,
    maxRetries: options.maxRetries,
    retryDelayMs: options.retryDelayMs,
    maxBytes: INA_MAX_BYTES,
  });
  if (result.status < 200 || result.status >= 300) {
    throw httpError(result.status, result.text);
  }
  return parseJson(result.text, result.status);
}

function httpError(status: number, text: string): InaRequestError {
  const excerpt = responseExcerpt(text);
  const message =
    excerpt.length > 0
      ? `INA responded with HTTP ${status}: ${excerpt}`
      : `INA responded with HTTP ${status}`;
  return new InaRequestError(message, { status });
}

function parseJson(text: string, status: number): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch (cause) {
    throw new InaRequestError("INA response was not valid JSON", { status, cause });
  }
}

export function createInaClient(options?: InaClientOptions): InaSeries18Client {
  const resolved = resolveOptions(options);
  return {
    async fetchObservations(range: InaDateRange): Promise<Series18ParseResult> {
      const payload = await requestJson(series18ObservationsUrl(range), resolved);
      return parseSeries18Observations(payload, resolved.now());
    },
  };
}
