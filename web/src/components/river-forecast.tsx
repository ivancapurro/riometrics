"use client";

import { type Dispatch, type SetStateAction, useEffect, useState } from "react";

import { browserFetch, defaultNow } from "../lib/browser-defaults";
import {
  FORECAST_ERROR_TEXT,
  FORECAST_EXPIRED_TEXT,
  FORECAST_LOADING_TEXT,
  FORECAST_NOT_PUBLISHED_TEXT,
  FORECAST_REPORT_LINK_TEXT,
  FORECAST_REPORT_URL,
  FORECAST_TITLE,
  RETRY_LABEL,
} from "../lib/constants";
import {
  buildForecastView,
  type ForecastView,
  forecastScaleNoteText,
  forecastScopeText,
  forecastSourceText,
} from "../lib/forecast-view";
import { type ForecastLoadResult, runRiverForecast } from "../lib/load-river-forecast";
import type { City, FetchLike, ForecastRun } from "../lib/types";
import {
  keepReadyOnRefresh,
  type LoadKind,
  startQueuedLoad,
  useRefreshQueue,
} from "./use-auto-refresh";

type ForecastPanel = ForecastLoadResult | { kind: "loading" };
type RunReporter = (run: ForecastRun | null) => void;

const NO_REPORT: RunReporter = () => undefined;

type ForecastBindings = {
  city: City;
  attempt: number;
  loadKind: LoadKind;
  fetch: FetchLike;
  now: () => Date;
  timeoutMs?: number;
  setView: Dispatch<SetStateAction<ForecastPanel>>;
  beginLoad: () => void;
  finishLoad: () => void;
  cancelLoad: () => void;
};

export type RiverForecastProps = {
  city: City;
  fetch?: FetchLike;
  now?: () => Date;
  timeoutMs?: number;
  onRun?: RunReporter;
  refreshTick?: number;
};

export function RiverForecast(props: RiverForecastProps) {
  const fetch = props.fetch ?? browserFetch;
  const now = props.now ?? defaultNow;
  const { view, retry } = useForecastAttempt({
    city: props.city,
    fetch,
    now,
    timeoutMs: props.timeoutMs,
    refreshTick: props.refreshTick,
  });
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
      <ForecastScope city={props.city} />
      <ForecastBody view={view} city={props.city} now={now} onRetry={retry} />
      <ForecastReportLink />
      <ForecastSource city={props.city} />
    </section>
  );
}

function useForecastAttempt(
  bindings: Omit<
    ForecastBindings,
    "attempt" | "loadKind" | "setView" | "beginLoad" | "finishLoad" | "cancelLoad"
  > & { refreshTick?: number },
): {
  view: ForecastPanel;
  retry: () => void;
} {
  const [view, setView] = useState<ForecastPanel>({ kind: "loading" });
  const queue = useRefreshQueue({
    scopeKey: bindings.city.slug,
    refreshTick: bindings.refreshTick,
  });
  useForecastLoad({
    city: bindings.city,
    fetch: bindings.fetch,
    now: bindings.now,
    timeoutMs: bindings.timeoutMs,
    attempt: queue.attempt,
    loadKind: queue.loadKind,
    setView,
    beginLoad: queue.beginLoad,
    finishLoad: queue.finishLoad,
    cancelLoad: queue.cancelLoad,
  });
  return { view, retry: () => startRetry(setView, queue.requestRetry) };
}

function useReportedRun(view: ForecastPanel, report: RunReporter): void {
  useEffect(() => {
    report(view.kind === "ready" ? view.run : null);
  }, [view, report]);
}

function useForecastLoad(bindings: ForecastBindings): void {
  const {
    attempt,
    beginLoad,
    cancelLoad,
    city,
    fetch,
    finishLoad,
    loadKind,
    now,
    timeoutMs,
    setView,
  } = bindings;
  useEffect(() => {
    if (loadKind === "initial") {
      setView({ kind: "loading" });
    }
    return startQueuedLoad({
      attempt,
      queue: { beginLoad, finishLoad, cancelLoad },
      run: (signal) =>
        runRiverForecast({
          city,
          fetch,
          now,
          signal,
          timeoutMs,
          onView: (next) => setView((current) => keepReadyOnRefresh({ current, next, loadKind })),
        }),
    });
  }, [attempt, beginLoad, cancelLoad, city, fetch, finishLoad, loadKind, now, timeoutMs, setView]);
}

function startRetry(
  setView: Dispatch<SetStateAction<ForecastPanel>>,
  requestRetry: () => void,
): void {
  setView({ kind: "loading" });
  requestRetry();
}

function ForecastScope({ city }: { city: City }) {
  const text = forecastScopeText(city);
  if (text === null) {
    return null;
  }
  return (
    <p className="river-forecast-scope" data-testid="forecast-scope">
      {text}
    </p>
  );
}

function ForecastSource({ city }: { city: City }) {
  const text = forecastSourceText(city);
  if (text === null) {
    return null;
  }
  return <p className="river-forecast-source">{text}</p>;
}

type ForecastBodyProps = {
  view: ForecastPanel;
  city: City;
  now: () => Date;
  onRetry: () => void;
};

function ForecastBody(props: ForecastBodyProps) {
  switch (props.view.kind) {
    case "loading":
      return <ForecastLoading />;
    case "unavailable":
      return <ForecastError onRetry={props.onRetry} />;
    case "none":
      return <ForecastNone text={FORECAST_NOT_PUBLISHED_TEXT} />;
    case "ready":
      return (
        <ForecastContent
          view={buildForecastView({ run: props.view.run, now: props.now() })}
          scaleNote={forecastScaleNoteText(props.city)}
        />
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

function ForecastNone({ text }: { text: string }) {
  return (
    <p className="river-forecast-none" data-testid="forecast-none">
      {text}
    </p>
  );
}

function ForecastContent(props: { view: ForecastView; scaleNote: string | null }) {
  const { view } = props;
  if (view.kind === "none") {
    return <ForecastNone text={FORECAST_EXPIRED_TEXT} />;
  }
  return (
    <>
      <p className="river-forecast-emitted" data-testid="forecast-emitted">
        {view.emittedLine}
      </p>
      <ForecastStale text={view.staleWarning} />
      <ForecastPoints lines={view.pointLines} />
      <ForecastScaleNote text={props.scaleNote} />
    </>
  );
}

function ForecastScaleNote({ text }: { text: string | null }) {
  if (text === null) {
    return null;
  }
  return (
    <p className="scale-note" data-testid="forecast-scale-note">
      {text}
    </p>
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
