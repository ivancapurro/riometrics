import { INA_MAX_BYTES, PREFECTURA_TIMEOUT_MS, PREFECTURA_UNAVAILABLE_TEXT } from "./constants";
import { PrefecturaError } from "./errors";
import {
  formatPrefecturaLine,
  isPrefecturaAllowlistedCity,
  type PrefecturaReading,
  parsePrefecturaStationsPayload,
  prefecturaApiUrl,
} from "./prefectura";
import { decodeUtf8, readCappedBytes } from "./read-capped-body";
import type { City, FetchLike } from "./types";
import { parseUpstreamGauges, type UpstreamGaugeReading } from "./upstream-stations";

export type PrefecturaReady = {
  kind: "ready";
  line: string;
  reading: PrefecturaReading;
  gauges?: Readonly<Record<string, UpstreamGaugeReading>>;
};

export type PrefecturaUnavailable = {
  kind: "unavailable";
  line: string;
  gauges?: Readonly<Record<string, UpstreamGaugeReading>>;
};

export type PrefecturaNone = {
  kind: "none";
};

export type PrefecturaLoadResult = PrefecturaReady | PrefecturaUnavailable | PrefecturaNone;

export type PrefecturaLoadDeps = {
  city: City;
  fetch: FetchLike;
  now: () => Date;
  signal?: AbortSignal;
  timeoutMs?: number;
  maxBytes?: number;
};

export type PrefecturaLoadRun = PrefecturaLoadDeps & {
  signal: AbortSignal;
  onView: (view: PrefecturaLoadResult) => void;
};

export async function loadPrefectura(deps: PrefecturaLoadDeps): Promise<PrefecturaLoadResult> {
  if (!isPrefecturaAllowlistedCity(deps.city.slug)) {
    return { kind: "none" };
  }
  if (deps.signal?.aborted === true) {
    throw signalReason(deps.signal);
  }
  try {
    return await fetchPrefectura(deps);
  } catch (error) {
    return failedPrefectura(error, deps.signal);
  }
}

function failedPrefectura(error: unknown, signal?: AbortSignal): PrefecturaUnavailable {
  if (signal?.aborted === true) {
    throw error;
  }
  return { kind: "unavailable", line: PREFECTURA_UNAVAILABLE_TEXT };
}

export async function runPrefecturaLoad(input: PrefecturaLoadRun): Promise<void> {
  try {
    const result = await loadPrefectura(input);
    publishPrefectura(result, input);
  } catch (error) {
    publishPrefecturaFailure(error, input);
  }
}

async function fetchPrefectura(deps: PrefecturaLoadDeps): Promise<PrefecturaLoadResult> {
  const timeout = startTimeout(deps.timeoutMs ?? PREFECTURA_TIMEOUT_MS);
  const linked = linkAbortSignals(deps.signal, timeout.signal);
  try {
    const text = await executeRequest(deps, linked.signal);
    return parsePayload(text, deps.city.slug, deps.now());
  } finally {
    linked.stop();
    timeout.clear();
  }
}

async function executeRequest(deps: PrefecturaLoadDeps, signal: AbortSignal): Promise<string> {
  const response = await deps.fetch(prefecturaApiUrl(), prefecturaRequestInit(signal));
  if (!response.ok) {
    await discardResponseBody(response);
    throw new PrefecturaError(`HTTP ${response.status}`);
  }
  const bytes = await readCappedBytes(response, deps.maxBytes ?? INA_MAX_BYTES);
  return decodeUtf8(bytes);
}

function parsePayload(
  text: string,
  citySlug: string,
  now: Date,
): PrefecturaReady | PrefecturaUnavailable {
  const parsed: unknown = parseJson(text);
  const gauges = parseUpstreamGauges(parsed);
  const reading = parsePrefecturaStationsPayload(parsed, citySlug);
  if (reading === null) {
    return withGauges({ kind: "unavailable", line: PREFECTURA_UNAVAILABLE_TEXT }, gauges);
  }
  return withGauges({ kind: "ready", line: formatPrefecturaLine(reading, now), reading }, gauges);
}

function withGauges<T extends PrefecturaReady | PrefecturaUnavailable>(
  result: T,
  gauges: Readonly<Record<string, UpstreamGaugeReading>>,
): T {
  if (Object.keys(gauges).length === 0) {
    return result;
  }
  return { ...result, gauges };
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new PrefecturaError("Prefectura payload was not valid JSON", error);
  }
}

async function discardResponseBody(response: Response): Promise<void> {
  await response.body?.cancel();
}

export function prefecturaRequestInit(signal: AbortSignal): RequestInit {
  return {
    method: "GET",
    credentials: "omit",
    cache: "no-store",
    referrerPolicy: "no-referrer",
    headers: { accept: "application/json" },
    signal,
  };
}

function publishPrefectura(result: PrefecturaLoadResult, input: PrefecturaLoadRun): void {
  if (input.signal.aborted) {
    return;
  }
  input.onView(result);
}

function publishPrefecturaFailure(_error: unknown, input: PrefecturaLoadRun): void {
  if (input.signal.aborted) {
    return;
  }
  input.onView({ kind: "unavailable", line: PREFECTURA_UNAVAILABLE_TEXT });
}

type CancellableTimeout = {
  signal: AbortSignal;
  clear: () => void;
};

type LinkedAbort = {
  signal: AbortSignal;
  stop: () => void;
};

export function startTimeout(timeoutMs: number): CancellableTimeout {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(new DOMException("The operation timed out", "TimeoutError"));
  }, timeoutMs);
  return {
    signal: controller.signal,
    clear: () => {
      clearTimeout(timer);
    },
  };
}

export function linkAbortSignals(
  caller: AbortSignal | undefined,
  timeout: AbortSignal,
): LinkedAbort {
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

export function signalReason(signal: AbortSignal): Error {
  if (signal.reason instanceof Error) {
    return signal.reason;
  }
  return new DOMException("The operation was aborted", "AbortError");
}
