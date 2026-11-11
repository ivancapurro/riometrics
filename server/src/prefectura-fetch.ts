import { PREFECTURA_TIMEOUT_MS, PREFECTURA_URL, PREFECTURA_USER_AGENT } from "./constants.js";
import {
  PrefecturaBodyTooLargeError,
  PrefecturaHttpError,
  PrefecturaNetworkError,
  PrefecturaTimeoutError,
} from "./errors.js";
import { readCappedBody } from "./read-capped-body.js";
import type { FetchLike } from "./types.js";

export type FetchPrefecturaOptions = {
  fetch?: FetchLike;
  url?: string;
  timeoutMs?: number;
};

type TimeoutState = {
  isTimedOut: boolean;
};

function setupTimeoutSignal(
  callerSignal: AbortSignal | undefined,
  timeoutMs: number,
  state: TimeoutState,
): { signal: AbortSignal; cleanup: () => void } {
  const controller = new AbortController();

  const timer = setTimeout(() => {
    state.isTimedOut = true;
    controller.abort(new Error("Timeout"));
  }, timeoutMs);

  const onCallerAbort = () => {
    controller.abort(callerSignal?.reason);
  };

  if (callerSignal) {
    if (callerSignal.aborted) {
      clearTimeout(timer);
      controller.abort(callerSignal.reason);
    } else {
      callerSignal.addEventListener("abort", onCallerAbort, { once: true });
    }
  }

  const cleanup = () => {
    clearTimeout(timer);
    if (callerSignal) {
      callerSignal.removeEventListener("abort", onCallerAbort);
    }
  };

  return { signal: controller.signal, cleanup };
}

export async function fetchPrefecturaHtml(
  callerSignal?: AbortSignal,
  options: FetchPrefecturaOptions = {},
): Promise<string> {
  const timeoutMs = options.timeoutMs ?? PREFECTURA_TIMEOUT_MS;
  const fetchImpl = options.fetch ?? globalThis.fetch;
  const timeoutState: TimeoutState = { isTimedOut: false };
  const { signal, cleanup } = setupTimeoutSignal(callerSignal, timeoutMs, timeoutState);

  try {
    const response = await fetchImpl(options.url ?? PREFECTURA_URL, {
      method: "GET",
      credentials: "omit",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      headers: {
        accept: "text/html",
        "user-agent": PREFECTURA_USER_AGENT,
      },
      signal,
    });

    if (!response.ok) {
      throw new PrefecturaHttpError(`Prefectura returned HTTP ${response.status}`, response.status);
    }

    return await readCappedBody(response);
  } catch (error) {
    if (timeoutState.isTimedOut) {
      throw new PrefecturaTimeoutError(`Prefectura request timed out after ${timeoutMs}ms`);
    }
    if (error instanceof PrefecturaHttpError || error instanceof PrefecturaBodyTooLargeError) {
      throw error;
    }
    throw new PrefecturaNetworkError(
      error instanceof Error ? error.message : "Network error contacting Prefectura",
    );
  } finally {
    cleanup();
  }
}
