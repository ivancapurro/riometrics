"use client";

import { useEffect, useState } from "react";

import { browserFetch, defaultNow } from "../lib/browser-defaults";
import {
  FORECAST_ERROR_TEXT,
  FORECAST_LOADING_TEXT,
  FORECAST_NONE_TEXT,
  FORECAST_REPORT_LINK_TEXT,
  FORECAST_REPORT_URL,
  FORECAST_SCOPE_TEXT,
  FORECAST_SOURCE_TEXT,
  FORECAST_TITLE,
  RETRY_LABEL,
} from "../lib/constants";
import { buildForecastView, type ForecastView } from "../lib/forecast-view";
import type { ForecastRun } from "../lib/forecast19";
import { type ForecastLoadResult, runRiverForecast } from "../lib/load-river-forecast";
import type { FetchLike } from "../lib/types";

type ForecastPanel = ForecastLoadResult | { kind: "loading" };
type RunReporter = (run: ForecastRun | null) => void;

const NO_REPORT: RunReporter = () => undefined;

type ForecastBindings = {
  attempt: number;
  fetch: FetchLike;
  now: () => Date;
  timeoutMs?: number;
  setView: (view: ForecastPanel) => void;
};

export type RiverForecastProps = {
  fetch?: FetchLike;
  now?: () => Date;
  timeoutMs?: number;
  onRun?: RunReporter;
};

export function RiverForecast(props: RiverForecastProps) {
  const fetch = props.fetch ?? browserFetch;
  const now = props.now ?? defaultNow;
  const { view, retry } = useForecastAttempt({ fetch, now, timeoutMs: props.timeoutMs });
  useReportedRun(view, props.onRun ?? NO_REPORT);
  return (
    <section
      className="river-forecast"
      aria-labelledby="river-forecast-title"
      data-testid="river-forecast"
    >
      <h2 id="river-forecast-title" className="river-forecast-title">
        {FORECAST_TITLE}
      </h2>
      <p className="river-forecast-scope" data-testid="forecast-scope">
        {FORECAST_SCOPE_TEXT}
      </p>
      <ForecastBody view={view} now={now} onRetry={retry} />
      <ForecastReportLink />
      <p className="river-forecast-source">{FORECAST_SOURCE_TEXT}</p>
    </section>
  );
}

function useForecastAttempt(bindings: Omit<ForecastBindings, "attempt" | "setView">): {
  view: ForecastPanel;
  retry: () => void;
} {
  const [attempt, setAttempt] = useState(0);
  const [view, setView] = useState<ForecastPanel>({ kind: "loading" });
  useForecastLoad({ ...bindings, attempt, setView });
  return { view, retry: () => startRetry(setView, setAttempt) };
}

function useReportedRun(view: ForecastPanel, report: RunReporter): void {
  useEffect(() => {
    report(view.kind === "ready" ? view.run : null);
  }, [view, report]);
}

function useForecastLoad(bindings: ForecastBindings): void {
  const { attempt, fetch, now, timeoutMs, setView } = bindings;
  useEffect(() => {
    const controller = new AbortController();
    // React effects cannot be async. runRiverForecast settles every rejection itself.
    void runRiverForecast({
      fetch,
      now,
      signal: controller.signal,
      timeoutMs,
      onView: setView,
    });
    return () => {
      controller.abort(attempt);
    };
  }, [attempt, fetch, now, timeoutMs, setView]);
}

function startRetry(
  setView: (view: ForecastPanel) => void,
  setAttempt: (update: (current: number) => number) => void,
): void {
  setView({ kind: "loading" });
  setAttempt((current) => current + 1);
}

type ForecastBodyProps = {
  view: ForecastPanel;
  now: () => Date;
  onRetry: () => void;
};

function ForecastBody(props: ForecastBodyProps) {
  switch (props.view.kind) {
    case "loading":
      return <ForecastLoading />;
    case "unavailable":
      return <ForecastError onRetry={props.onRetry} />;
    case "ready":
      return (
        <ForecastContent view={buildForecastView({ run: props.view.run, now: props.now() })} />
      );
    default: {
      const exhaustive: never = props.view;
      return exhaustive;
    }
  }
}

function ForecastLoading() {
  return (
    <p className="river-forecast-loading" role="status" data-testid="forecast-loading">
      {FORECAST_LOADING_TEXT}
    </p>
  );
}

function ForecastError({ onRetry }: { onRetry: () => void }) {
  return (
    <>
      <p
        id="forecast-error"
        className="river-forecast-error"
        role="alert"
        data-testid="forecast-error"
      >
        {FORECAST_ERROR_TEXT}
      </p>
      <button
        type="button"
        className="retry-button"
        onClick={onRetry}
        data-testid="retry-forecast"
        aria-describedby="forecast-error"
      >
        {RETRY_LABEL}
      </button>
    </>
  );
}

function ForecastContent({ view }: { view: ForecastView }) {
  if (view.kind === "none") {
    return (
      <p className="river-forecast-none" data-testid="forecast-none">
        {FORECAST_NONE_TEXT}
      </p>
    );
  }
  return (
    <>
      <p className="river-forecast-emitted" data-testid="forecast-emitted">
        {view.emittedLine}
      </p>
      <ForecastStale text={view.staleWarning} />
      <ForecastPoints lines={view.pointLines} />
    </>
  );
}

function ForecastStale({ text }: { text: string | null }) {
  if (text === null) {
    return null;
  }
  return (
    <p className="river-stale" data-testid="forecast-stale">
      {text}
    </p>
  );
}

function ForecastPoints({ lines }: { lines: readonly string[] }) {
  return (
    <ul className="river-forecast-points" data-testid="forecast-points">
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

function ForecastReportLink() {
  return (
    <p className="river-forecast-link">
      <a
        href={FORECAST_REPORT_URL}
        target="_blank"
        rel="noopener noreferrer"
        data-testid="forecast-report-link"
      >
        {FORECAST_REPORT_LINK_TEXT}
      </a>
    </p>
  );
}
