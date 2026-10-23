import { INA_MAX_BYTES, INA_NETWORK_RETRIES, INA_TIMEOUT_MS } from "./constants";
import {
  InaBodyTooLargeError,
  InaHttpError,
  InaNetworkError,
  InaPayloadError,
  InaTimeoutError,
} from "./errors";
import { decodeUtf8, readCappedBytes } from "./read-capped-body";
import { series18ObservationsUrl } from "./series18-url";
import type { FetchLike } from "./types";

export type Series18FetchDeps = {
  fetch: FetchLike;
  now: () => Date;
  signal?: AbortSignal;
  timeoutMs?: number;
  maxBytes?: number;
};

export async function fetchSeries18Text(deps: Series18FetchDeps): Promise<string> {
  if (deps.signal?.aborted === true) {
    throw signalReason(deps.signal);
  }
  const url = series18ObservationsUrl(deps.now());
  return await attemptWithRetry(url, deps, INA_NETWORK_RETRIES);
}

async function attemptWithRetry(
  url: string,
  deps: Series18FetchDeps,
  retriesLeft: number,
): Promise<string> {
  try {
    return await readOnce(url, deps);
  } catch (error) {
    if (retriesLeft <= 0 || !canRetry(error, deps.signal)) {
      throw error;
    }
    return await attemptWithRetry(url, deps, retriesLeft - 1);
  }
}

async function readOnce(url: string, deps: Series18FetchDeps): Promise<string> {
  const timeout = AbortSignal.timeout(deps.timeoutMs ?? INA_TIMEOUT_MS);
  try {
    return await readResponse(url, deps, combinedSignal(deps.signal, timeout));
  } catch (error) {
    throw classifyTransport(error, deps.signal, timeout);
  }
}

async function readResponse(
  url: string,
  deps: Series18FetchDeps,
  signal: AbortSignal,
): Promise<string> {
  const response = await deps.fetch(url, requestInit(signal));
  if (!response.ok) {
    await response.body?.cancel();
    throw new InaHttpError(response.status);
  }
  const bytes = await readCappedBytes(response, deps.maxBytes ?? INA_MAX_BYTES);
  return decodeUtf8(bytes);
}

function requestInit(signal: AbortSignal): RequestInit {
  return {
    method: "GET",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    headers: { accept: "application/json" },
    signal,
  };
}

function combinedSignal(caller: AbortSignal | undefined, timeout: AbortSignal): AbortSignal {
  if (caller === undefined) {
    return timeout;
  }
  return AbortSignal.any([caller, timeout]);
}

function canRetry(error: unknown, signal: AbortSignal | undefined): boolean {
  if (signal?.aborted === true) {
    return false;
  }
  return error instanceof InaNetworkError || error instanceof InaTimeoutError;
}

function classifyTransport(
  error: unknown,
  caller: AbortSignal | undefined,
  timeout: AbortSignal,
): unknown {
  if (isPassthrough(error) || caller?.aborted === true) {
    return error;
  }
  if (timeout.aborted) {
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

function signalReason(signal: AbortSignal): Error {
  if (signal.reason instanceof Error) {
    return signal.reason;
  }
  return new DOMException("The operation was aborted", "AbortError");
}
