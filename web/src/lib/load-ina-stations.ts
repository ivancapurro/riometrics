import { INA_MAX_BYTES, INA_STATIONS_TIMEOUT_MS, STATIONS_MAP_UNAVAILABLE_TEXT } from "./constants";
import { type InaStationRecord, inaStationsApiUrl, parseInaStationsPayload } from "./ina-stations";
import { decodeUtf8, readCappedBytes } from "./read-capped-body";
import type { FetchLike } from "./types";

export type InaStationsLoadResult =
  | { kind: "ready"; stations: InaStationRecord[] }
  | { kind: "unavailable"; message: string };

export type InaStationsLoadDeps = {
  fetch: FetchLike;
  signal?: AbortSignal;
  timeoutMs?: number;
  maxBytes?: number;
};

export type InaStationsLoadRun = InaStationsLoadDeps & {
  signal: AbortSignal;
  onView: (view: InaStationsLoadResult) => void;
};

class InaStationsLoadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InaStationsLoadError";
  }
}

function startTimeout(timeoutMs: number): { signal: AbortSignal; clear: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(new DOMException("The operation timed out", "TimeoutError"));
  }, timeoutMs);
  return {
    signal: controller.signal,
    clear: () => clearTimeout(timer),
  };
}

function linkAbortSignals(
  caller: AbortSignal | undefined,
  timeout: AbortSignal,
): { signal: AbortSignal; stop: () => void } {
  if (caller === undefined) {
    return { signal: timeout, stop: () => undefined };
  }
  const linked = new AbortController();
  const onCallerAbort = () => linked.abort(caller.reason);
  const onTimeoutAbort = () => linked.abort(timeout.reason);
  if (caller.aborted) {
    linked.abort(caller.reason);
  } else {
    caller.addEventListener("abort", onCallerAbort, { once: true });
  }
  timeout.addEventListener("abort", onTimeoutAbort, { once: true });
  return {
    signal: linked.signal,
    stop: () => {
      caller.removeEventListener("abort", onCallerAbort);
      timeout.removeEventListener("abort", onTimeoutAbort);
    },
  };
}

async function fetchStationsText(deps: InaStationsLoadDeps): Promise<string> {
  const timeout = startTimeout(deps.timeoutMs ?? INA_STATIONS_TIMEOUT_MS);
  const linked = linkAbortSignals(deps.signal, timeout.signal);
  try {
    const response = await deps.fetch(inaStationsApiUrl(), {
      method: "GET",
      credentials: "omit",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      headers: { accept: "application/json" },
      signal: linked.signal,
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new InaStationsLoadError(`HTTP ${response.status}`);
    }
    const bytes = await readCappedBytes(response, deps.maxBytes ?? INA_MAX_BYTES);
    return decodeUtf8(bytes);
  } finally {
    linked.stop();
    timeout.clear();
  }
}

export async function loadInaStations(deps: InaStationsLoadDeps): Promise<InaStationsLoadResult> {
  if (deps.signal?.aborted) {
    throw deps.signal.reason instanceof Error
      ? deps.signal.reason
      : new DOMException("The operation was aborted", "AbortError");
  }
  try {
    const text = await fetchStationsText(deps);
    const parsed: unknown = JSON.parse(text);
    const stations = parseInaStationsPayload(parsed);
    if (stations === null) {
      return { kind: "unavailable", message: STATIONS_MAP_UNAVAILABLE_TEXT };
    }
    return { kind: "ready", stations };
  } catch (error) {
    if (deps.signal?.aborted) {
      throw error;
    }
    return { kind: "unavailable", message: STATIONS_MAP_UNAVAILABLE_TEXT };
  }
}

export async function runInaStationsLoad(input: InaStationsLoadRun): Promise<void> {
  try {
    const result = await loadInaStations(input);
    if (!input.signal.aborted) {
      input.onView(result);
    }
  } catch {
    if (!input.signal.aborted) {
      input.onView({ kind: "unavailable", message: STATIONS_MAP_UNAVAILABLE_TEXT });
    }
  }
}
