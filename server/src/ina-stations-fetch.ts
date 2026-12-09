import { artCalendarDate } from "./ina/art-time.js";
import { shiftCalendarDate } from "./ina/calendar-date.js";
import { INA_MAX_BYTES, INA_ORIGIN, INA_USER_AGENT } from "./ina/constants.js";
import {
  INA_OBSERVATIONS_PATH,
  INA_STATION_ALLOWLIST,
  INA_STATIONS_OBSERVATIONS_LOOKAHEAD_DAYS,
  INA_STATIONS_OBSERVATIONS_LOOKBACK_DAYS,
  INA_STATIONS_TIMEOUT_MS,
} from "./ina-stations-constants.js";
import { readCappedBody } from "./read-capped-body.js";
import type { FetchLike } from "./types.js";

export type InaFetchDeps = {
  fetch?: FetchLike;
  timeoutMs?: number;
};

export class InaStationsFetchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InaStationsFetchError";
  }
}

const SORTED_SERIES_IDS = INA_STATION_ALLOWLIST.map((station) => station.id)
  .sort((a, b) => a - b)
  .join(",");

export function buildInaObservationsUrl(now: Date): string {
  const today = artCalendarDate(now);
  const timestart = shiftCalendarDate(today, -INA_STATIONS_OBSERVATIONS_LOOKBACK_DAYS);
  const timeend = shiftCalendarDate(today, INA_STATIONS_OBSERVATIONS_LOOKAHEAD_DAYS);
  const params = new URLSearchParams({
    tipo: "puntual",
    series_id: SORTED_SERIES_IDS,
    timestart,
    timeend,
  });
  return `${INA_ORIGIN}${INA_OBSERVATIONS_PATH}?${params.toString().replaceAll("%2C", ",")}`;
}

type TimeoutSignal = {
  signal: AbortSignal;
  isTimedOut: () => boolean;
  cleanup: () => void;
};

function createTimeoutSignal(
  callerSignal: AbortSignal | undefined,
  timeoutMs: number,
): TimeoutSignal {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort(new Error("Timeout"));
  }, timeoutMs);

  const onCallerAbort = () => controller.abort(callerSignal?.reason);

  if (callerSignal?.aborted) {
    clearTimeout(timer);
    controller.abort(callerSignal.reason);
  } else {
    callerSignal?.addEventListener("abort", onCallerAbort, { once: true });
  }

  return {
    signal: controller.signal,
    isTimedOut: () => timedOut,
    cleanup: () => {
      clearTimeout(timer);
      callerSignal?.removeEventListener("abort", onCallerAbort);
    },
  };
}

export async function fetchInaText(
  url: string,
  callerSignal: AbortSignal | undefined,
  deps: InaFetchDeps = {},
): Promise<string> {
  if (!url.startsWith("https://")) {
    throw new InaStationsFetchError(`Upstream URL must use HTTPS: ${url}`);
  }
  const timeoutMs = deps.timeoutMs ?? INA_STATIONS_TIMEOUT_MS;
  const fetchImpl = deps.fetch ?? globalThis.fetch;
  const timeout = createTimeoutSignal(callerSignal, timeoutMs);

  try {
    const response = await fetchImpl(url, {
      method: "GET",
      credentials: "omit",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      headers: {
        accept: "application/json",
        "user-agent": INA_USER_AGENT,
      },
      signal: timeout.signal,
    });
    if (!response.ok) {
      throw new InaStationsFetchError(`INA returned HTTP ${response.status}`);
    }
    return await readCappedBody(response, INA_MAX_BYTES);
  } catch (error) {
    if (timeout.isTimedOut()) {
      throw new InaStationsFetchError(`INA request timed out after ${timeoutMs}ms`);
    }
    throw error;
  } finally {
    timeout.cleanup();
  }
}
