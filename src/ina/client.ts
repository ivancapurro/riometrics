import { InaRequestError } from "./errors.ts";
import { parseSeries18Observations } from "./parse-series18.ts";
import type {
  FetchLike,
  InaClientOptions,
  InaDateRange,
  InaSeries18Client,
  Series18ParseResult,
} from "./types.ts";

const SERIES_18_OBSERVATIONS_URL =
  "https://alerta.ina.gob.ar/a5/obs/puntual/series/18/observaciones";
const USER_AGENT = "riometrics (github.com/ivancapurro/riometrics)";
const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_MAX_RETRIES = 2;
const DEFAULT_RETRY_DELAY_MS = 250;
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

type ResolvedClientOptions = {
  fetch: FetchLike;
  now: () => Date;
  timeoutMs: number;
  maxRetries: number;
  retryDelayMs: number;
  userAgent: string;
};

function assertDateOnly(value: string, label: "timestart" | "timeend"): void {
  const match = DATE_ONLY.exec(value);
  const yearText = match?.[1];
  const monthText = match?.[2];
  const dayText = match?.[3];
  if (yearText === undefined || monthText === undefined || dayText === undefined) {
    throw new InaRequestError(`INA ${label} must be YYYY-MM-DD`);
  }
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const utc = new Date(Date.UTC(year, month - 1, day));
  const realCalendarDate =
    utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day;
  if (!realCalendarDate) {
    throw new InaRequestError(`INA ${label} must be a real calendar date`);
  }
}

function series18ObservationsUrl(range: InaDateRange): string {
  assertDateOnly(range.timestart, "timestart");
  assertDateOnly(range.timeend, "timeend");
  if (range.timestart > range.timeend) {
    throw new InaRequestError("INA timestart must be on or before timeend");
  }
  const url = new URL(SERIES_18_OBSERVATIONS_URL);
  url.searchParams.set("timestart", range.timestart);
  url.searchParams.set("timeend", range.timeend);
  return url.toString();
}

function isTransientStatus(status: number): boolean {
  return (
    status === 408 ||
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504
  );
}

function delay(ms: number): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function readExcerpt(response: Response): Promise<string> {
  try {
    const text = await response.text();
    return text.trim().slice(0, 200);
  } catch {
    return "";
  }
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  try {
    return JSON.parse(text) as unknown;
  } catch (cause) {
    throw new InaRequestError("INA response was not valid JSON", {
      status: response.status,
      cause,
    });
  }
}

function resolveOptions(options: InaClientOptions | undefined): ResolvedClientOptions {
  const maxRetries = options?.maxRetries ?? DEFAULT_MAX_RETRIES;
  if (!Number.isInteger(maxRetries) || maxRetries < 0) {
    throw new InaRequestError("INA maxRetries must be a non-negative integer");
  }
  const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new InaRequestError("INA timeoutMs must be a positive number");
  }
  const retryDelayMs = options?.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS;
  if (!Number.isFinite(retryDelayMs) || retryDelayMs < 0) {
    throw new InaRequestError("INA retryDelayMs must be a non-negative number");
  }
  return {
    fetch: options?.fetch ?? ((input, init) => globalThis.fetch(input, init)),
    now: options?.now ?? (() => new Date()),
    timeoutMs,
    maxRetries,
    retryDelayMs,
    userAgent: options?.userAgent ?? USER_AGENT,
  };
}

async function requestJson(url: string, options: ResolvedClientOptions): Promise<unknown> {
  const attempts = options.maxRetries + 1;
  let lastFailure: unknown;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (attempt > 0) {
      await delay(options.retryDelayMs);
    }
    try {
      const response = await options.fetch(url, {
        method: "GET",
        headers: {
          accept: "application/json",
          "user-agent": options.userAgent,
        },
        signal: AbortSignal.timeout(options.timeoutMs),
      });
      if (!response.ok) {
        const excerpt = await readExcerpt(response);
        const error = new InaRequestError(
          excerpt.length > 0
            ? `INA responded with HTTP ${response.status}: ${excerpt}`
            : `INA responded with HTTP ${response.status}`,
          { status: response.status },
        );
        if (!isTransientStatus(response.status)) {
          throw error;
        }
        lastFailure = error;
        continue;
      }
      return await readJson(response);
    } catch (error) {
      if (
        error instanceof InaRequestError &&
        (error.status === undefined || !isTransientStatus(error.status))
      ) {
        throw error;
      }
      lastFailure = error;
    }
  }

  if (lastFailure instanceof InaRequestError) {
    throw lastFailure;
  }
  const attemptsLabel = attempts === 1 ? "1 attempt" : `${attempts} attempts`;
  throw new InaRequestError(`INA request failed after ${attemptsLabel}`, { cause: lastFailure });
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
