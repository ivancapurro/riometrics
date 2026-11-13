import { PrefecturaBodyTooLargeError } from "../errors.js";
import { readCappedBody } from "../read-capped-body.js";
import type { FetchLike } from "../types.js";
import { INA_MAX_BYTES, INA_TIMEOUT_MS, INA_USER_AGENT, PASO_SERIES_ID } from "./constants.js";
import { dailyFromSeries } from "./daily-from-series.js";
import {
  InaBodyTooLargeError,
  InaHttpError,
  InaNetworkError,
  InaPayloadError,
  InaTimeoutError,
} from "./errors.js";
import { parseSeriesText } from "./parse-series.js";
import { pasoObservationsUrl } from "./paso-url.js";
import type { DailyReading } from "./types.js";

export type FetchPasoDeps = {
  fetch?: FetchLike;
  now?: () => Date;
  timeoutMs?: number;
};

type TimedFetch = {
  url: string;
  fetch: FetchLike;
  caller: AbortSignal;
  timeoutMs: number;
};

export async function fetchPasoReadings(
  signal: AbortSignal,
  deps: FetchPasoDeps = {},
): Promise<readonly DailyReading[]> {
  const now = deps.now ?? defaultNow;
  const body = await fetchObservations({
    url: pasoObservationsUrl(now()),
    fetch: deps.fetch ?? globalThis.fetch,
    caller: signal,
    timeoutMs: deps.timeoutMs ?? INA_TIMEOUT_MS,
  });
  return dailyFromSeries(parseSeriesText(body, PASO_SERIES_ID, now()));
}

function defaultNow(): Date {
  return new Date();
}

async function fetchObservations(request: TimedFetch): Promise<string> {
  const timeout = linkTimeout(request.caller, request.timeoutMs);
  try {
    return await readOkBody(request.url, request.fetch, timeout.signal);
  } catch (error) {
    throw classifyTransport(error, timeout, request.caller);
  } finally {
    timeout.clear();
  }
}

async function readOkBody(url: string, fetchImpl: FetchLike, signal: AbortSignal): Promise<string> {
  const response = await fetchImpl(url, {
    method: "GET",
    credentials: "omit",
    cache: "no-store",
    referrerPolicy: "no-referrer",
    headers: { accept: "application/json", "user-agent": INA_USER_AGENT },
    signal,
  });
  if (!response.ok) {
    await discardBody(response);
    throw new InaHttpError(response.status);
  }
  return await readWithinCap(response);
}

async function readWithinCap(response: Response): Promise<string> {
  try {
    return await readCappedBody(response, INA_MAX_BYTES);
  } catch (error) {
    if (error instanceof PrefecturaBodyTooLargeError) {
      throw new InaBodyTooLargeError();
    }
    throw error;
  }
}

async function discardBody(response: Response): Promise<void> {
  const body = response.body;
  if (body === null) {
    return;
  }
  try {
    await body.cancel();
  } catch (error) {
    throw new InaNetworkError(error);
  }
}

type TimeoutLink = {
  signal: AbortSignal;
  timedOut: () => boolean;
  clear: () => void;
};

function linkTimeout(caller: AbortSignal, timeoutMs: number): TimeoutLink {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const stopCaller = followCaller(caller, controller);
  return {
    signal: controller.signal,
    timedOut: () => timedOut,
    clear: () => {
      clearTimeout(timer);
      stopCaller();
    },
  };
}

function followCaller(caller: AbortSignal, controller: AbortController): () => void {
  if (caller.aborted) {
    controller.abort(caller.reason);
    return () => undefined;
  }
  const onAbort = () => {
    controller.abort(caller.reason);
  };
  caller.addEventListener("abort", onAbort, { once: true });
  return () => {
    caller.removeEventListener("abort", onAbort);
  };
}

function classifyTransport(error: unknown, timeout: TimeoutLink, caller: AbortSignal): unknown {
  if (isPassthrough(error) || caller.aborted) {
    return error;
  }
  if (timeout.timedOut()) {
    return new InaTimeoutError(error);
  }
  return new InaNetworkError(error);
}

function isPassthrough(error: unknown): boolean {
  return (
    error instanceof InaHttpError ||
    error instanceof InaBodyTooLargeError ||
    error instanceof InaPayloadError ||
    error instanceof InaTimeoutError ||
    error instanceof InaNetworkError
  );
}
