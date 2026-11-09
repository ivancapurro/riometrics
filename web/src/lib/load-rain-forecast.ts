import { RainForecastError } from "./errors";
import {
  formatRainConsultedLine,
  formatRainDayLine,
  parseRainForecast,
  type RainDay,
  type RainForecast,
  rainForecastUrl,
} from "./rain-forecast";
import type { FetchLike } from "./types";

export type RainDayView = {
  date: string;
  line: string;
};

export type RainReady = {
  kind: "ready";
  days: readonly RainDayView[];
  consultedLine: string;
};

export type RainUnavailable = {
  kind: "unavailable";
};

export type RainLoadResult = RainReady | RainUnavailable;

export type RainLoadDeps = {
  fetch: FetchLike;
  now: () => Date;
  signal: AbortSignal;
};

export type RainLoadRun = RainLoadDeps & {
  onView: (result: RainLoadResult) => void;
};

export async function loadRainForecast(deps: RainLoadDeps): Promise<RainLoadResult> {
  try {
    const forecast = await readForecast(deps);
    return presentForecast(forecast.days, deps.now());
  } catch (error) {
    return failedForecast(error, deps.signal);
  }
}

export async function runRainForecast(input: RainLoadRun): Promise<void> {
  try {
    const result = await loadRainForecast(input);
    publishForecast(result, input);
  } catch (error) {
    publishForecastFailure(error, input);
  }
}

async function readForecast(deps: RainLoadDeps): Promise<RainForecast> {
  const response = await deps.fetch(rainForecastUrl(), requestInit(deps.signal));
  if (!response.ok) {
    throw new RainForecastError(`Open-Meteo responded with HTTP ${response.status}`);
  }
  return parseRainForecast(await readJson(response));
}

async function readJson(response: Response): Promise<unknown> {
  const payload: unknown = await response.json();
  return payload;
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

function presentForecast(days: readonly RainDay[], consultedAt: Date): RainReady {
  return {
    kind: "ready",
    days: days.map(dayView),
    consultedLine: formatRainConsultedLine(consultedAt),
  };
}

function dayView(day: RainDay): RainDayView {
  return { date: day.date, line: formatRainDayLine(day) };
}

function failedForecast(error: unknown, signal: AbortSignal): RainUnavailable {
  if (signal.aborted || !isRainReadFailure(error)) {
    throw error;
  }
  return { kind: "unavailable" };
}

function isRainReadFailure(error: unknown): boolean {
  return (
    error instanceof RainForecastError || error instanceof TypeError || error instanceof SyntaxError
  );
}

function publishForecast(result: RainLoadResult, input: RainLoadRun): void {
  if (input.signal.aborted) {
    return;
  }
  input.onView(result);
}

function publishForecastFailure(error: unknown, input: RainLoadRun): void {
  if (input.signal.aborted) {
    return;
  }
  input.onView({ kind: "unavailable" });
  if (!isRainReadFailure(error)) {
    console.error(error);
  }
}
