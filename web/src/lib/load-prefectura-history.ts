import { INA_MAX_BYTES, PREFECTURA_TIMEOUT_MS, type PrefecturaHistoryDays } from "./constants";
import { PrefecturaError } from "./errors";
import {
  linkAbortSignals,
  prefecturaRequestInit,
  signalReason,
  startTimeout,
} from "./load-prefectura";
import { isPrefecturaAllowlistedCity } from "./prefectura";
import {
  type PrefecturaHistorySeries,
  parsePrefecturaHistoryPayload,
  prefecturaHistoryApiUrl,
} from "./prefectura-history";
import { decodeUtf8, readCappedBytes } from "./read-capped-body";
import type { City, FetchLike } from "./types";

export type PrefecturaHistoryLoadResult =
  | { kind: "none" }
  | { kind: "ready"; series: PrefecturaHistorySeries }
  | { kind: "unavailable" };

export type LoadPrefecturaHistoryInput = {
  city: City;
  days: PrefecturaHistoryDays;
  fetch?: FetchLike;
  timeoutMs?: number;
  signal?: AbortSignal;
};

export type RunPrefecturaHistoryLoadInput = LoadPrefecturaHistoryInput & {
  onResult: (result: PrefecturaHistoryLoadResult) => void;
};

async function fetchHistoryText(input: LoadPrefecturaHistoryInput): Promise<string> {
  const timeout = startTimeout(input.timeoutMs ?? PREFECTURA_TIMEOUT_MS);
  const linked = linkAbortSignals(input.signal, timeout.signal);
  const fetchFn = input.fetch ?? fetch;
  try {
    const url = prefecturaHistoryApiUrl({ station: input.city.slug, days: input.days });
    const response = await fetchFn(url, prefecturaRequestInit(linked.signal));
    if (!response.ok) {
      await response.body?.cancel();
      throw new PrefecturaError(`HTTP ${response.status}`);
    }
    const bytes = await readCappedBytes(response, INA_MAX_BYTES);
    return decodeUtf8(bytes);
  } finally {
    linked.stop();
    timeout.clear();
  }
}

export async function loadPrefecturaHistory(
  input: LoadPrefecturaHistoryInput,
): Promise<PrefecturaHistoryLoadResult> {
  if (!isPrefecturaAllowlistedCity(input.city.slug)) {
    return { kind: "none" };
  }
  if (input.signal?.aborted) {
    throw signalReason(input.signal);
  }
  try {
    const text = await fetchHistoryText(input);
    const payload: unknown = JSON.parse(text);
    const series = parsePrefecturaHistoryPayload({
      payload,
      citySlug: input.city.slug,
      days: input.days,
    });
    return { kind: "ready", series };
  } catch (error) {
    if (input.signal?.aborted) {
      throw error;
    }
    return { kind: "unavailable" };
  }
}

export async function runPrefecturaHistoryLoad(
  input: RunPrefecturaHistoryLoadInput,
): Promise<void> {
  try {
    const result = await loadPrefecturaHistory(input);
    if (!input.signal?.aborted) {
      input.onResult(result);
    }
  } catch {
    if (!input.signal?.aborted) {
      input.onResult({ kind: "unavailable" });
    }
  }
}
