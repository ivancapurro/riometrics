import { INA_MAX_BYTES, INA_NETWORK_RETRIES, INA_TIMEOUT_MS } from "./constants";
import {
  InaBodyTooLargeError,
  InaHttpError,
  InaNetworkError,
  InaPayloadError,
  InaTimeoutError,
} from "./errors";
import { decodeUtf8, readCappedBytes } from "./read-capped-body";
import type { FetchLike } from "./types";

export type InaFetchDeps = {
  fetch: FetchLike;
  now: () => Date;
  signal?: AbortSignal;
  timeoutMs?: number;
  maxBytes?: number;
};

export type InaRequest = InaFetchDeps & {
  url: (now: Date) => string;
};

export async function fetchInaText(request: InaRequest): Promise<string> {
  if (request.signal?.aborted === true) {
    throw signalReason(request.signal);
  }
  const url = request.url(request.now());
  return await attemptWithRetry(url, request, INA_NETWORK_RETRIES);
}

async function attemptWithRetry(
  url: string,
  deps: InaFetchDeps,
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

async function readOnce(url: string, deps: InaFetchDeps): Promise<string> {
  const timeout = startTimeout(deps.timeoutMs ?? INA_TIMEOUT_MS);
  const linked = linkAbortSignals(deps.signal, timeout.signal);
  try {
    return await readResponse(url, deps, linked.signal);
  } catch (error) {
    throw classifyTransport(error, deps.signal, timeout.signal);
  } finally {
    linked.stop();
    timeout.clear();
  }
}

async function readResponse(url: string, deps: InaFetchDeps, signal: AbortSignal): Promise<string> {
  const response = await deps.fetch(url, requestInit(signal));
  if (!response.ok) {
    await discardBody(response);
    throw new InaHttpError(response.status);
  }
  const bytes = await readCappedBytes(response, deps.maxBytes ?? INA_MAX_BYTES);
  return decodeUtf8(bytes);
}

async function discardBody(response: Response): Promise<void> {
  try {
    return await cancelResponseBody(response);
  } catch (error) {
    console.error(error);
  }
}

async function cancelResponseBody(response: Response): Promise<void> {
  const body = response.body;
  if (body === null) {
    return;
  }
  return await body.cancel();
}

function requestInit(signal: AbortSignal): RequestInit {
  return {
    method: "GET",
    credentials: "omit",
    cache: "no-store",
    referrerPolicy: "no-referrer",
    headers: { accept: "application/json" },
    signal,
  };
}

type CancellableTimeout = {
  signal: AbortSignal;
  clear: () => void;
};

type LinkedAbort = {
  signal: AbortSignal;
  stop: () => void;
};

function startTimeout(timeoutMs: number): CancellableTimeout {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(timeoutReason());
  }, timeoutMs);
  return {
    signal: controller.signal,
    clear: () => {
      clearTimeout(timer);
    },
  };
}

function linkAbortSignals(caller: AbortSignal | undefined, timeout: AbortSignal): LinkedAbort {
  if (caller === undefined) {
    return { signal: timeout, stop: () => undefined };
  }
  const linked = new AbortController();
  const stopCaller = followAbort(caller, linked);
  const stopTimeout = followAbort(timeout, linked);
  return {
    signal: linked.signal,
    stop: () => {
      stopCaller();
      stopTimeout();
    },
  };
}

function followAbort(source: AbortSignal, linked: AbortController): () => void {
  if (source.aborted) {
    linked.abort(source.reason);
    return () => undefined;
  }
  const onAbort = () => {
    linked.abort(source.reason);
  };
  source.addEventListener("abort", onAbort);
  return () => {
    source.removeEventListener("abort", onAbort);
  };
}

function timeoutReason(): DOMException {
  return new DOMException("The operation timed out", "TimeoutError");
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
