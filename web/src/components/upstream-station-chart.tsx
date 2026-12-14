"use client";

import { type ReactElement, useEffect, useState } from "react";
import { artCalendarDate } from "../lib/art-time";
import { browserFetch, defaultNow } from "../lib/browser-defaults";
import { formatDayMonth } from "../lib/calendar-date";
import {
  PREFECTURA_HISTORY_DAYS,
  PREFECTURA_HISTORY_DEFAULT_DAYS,
  PREFECTURA_HISTORY_MIN_POINTS,
  PREFECTURA_STALE_LEAD,
  type PrefecturaHistoryDays,
  UPSTREAM_CHART_EMPTY_TEXT,
  UPSTREAM_CHART_LOADING_TEXT,
  UPSTREAM_CHART_TITLE,
} from "../lib/constants";
import {
  type PrefecturaHistoryLoadResult,
  runPrefecturaHistoryLoad,
} from "../lib/load-prefectura-history";
import { isPrefecturaAllowlistedCity, isPrefecturaStale } from "../lib/prefectura";
import type { City, FetchLike } from "../lib/types";
import { PrefecturaHistoryChart } from "./prefectura-history-chart";

type HistoryView = PrefecturaHistoryLoadResult | { kind: "loading" };

type HistoryBindings = {
  station: City | null;
  days: PrefecturaHistoryDays;
  fetch: FetchLike;
  timeoutMs?: number;
};

export type UpstreamStationChartProps = {
  station: City | null;
  fetch?: FetchLike;
  now?: () => Date;
  timeoutMs?: number;
};

export function UpstreamStationChart(props: UpstreamStationChartProps): ReactElement {
  const station = listedStation(props.station);
  const fetchFn = props.fetch ?? browserFetch;
  const nowFn = props.now ?? defaultNow;
  const [days, setDays] = useState<PrefecturaHistoryDays>(PREFECTURA_HISTORY_DEFAULT_DAYS);
  const view = useStationHistory({
    station,
    days,
    fetch: fetchFn,
    timeoutMs: props.timeoutMs,
  });

  return (
    <fieldset className="upstream-chart">
      <legend className="upstream-chart-title">{UPSTREAM_CHART_TITLE}</legend>
      <DayButtons station={station} days={days} onSelectDays={setDays} />
      {station === null ? (
        <UpstreamChartEmpty />
      ) : (
        <UpstreamChartBody view={view} days={days} now={nowFn} stationName={station.name} />
      )}
    </fieldset>
  );
}

function listedStation(station: City | null): City | null {
  if (station === null || !isPrefecturaAllowlistedCity(station.slug)) {
    return null;
  }
  return station;
}

function useStationHistory(bindings: HistoryBindings): HistoryView {
  const { station, days, fetch, timeoutMs } = bindings;
  const [view, setView] = useState<HistoryView>({ kind: "loading" });
  useEffect(() => {
    if (station === null) {
      return undefined;
    }
    const controller = new AbortController();
    setView({ kind: "loading" });
    // React effects cannot be async. runPrefecturaHistoryLoad settles every rejection itself.
    void runPrefecturaHistoryLoad({
      city: station,
      days,
      fetch,
      timeoutMs,
      signal: controller.signal,
      onResult: setView,
    });
    return () => {
      controller.abort();
    };
  }, [station, days, fetch, timeoutMs]);
  return view;
}

function DayButtons(props: {
  station: City | null;
  days: PrefecturaHistoryDays;
  onSelectDays: (days: PrefecturaHistoryDays) => void;
}): ReactElement | null {
  if (props.station === null) {
    return null;
  }
  return (
    <div className="history-periods">
      {PREFECTURA_HISTORY_DAYS.map((option) => (
        <button
          key={option}
          type="button"
          className="history-period-button"
          aria-pressed={props.days === option}
          onClick={() => props.onSelectDays(option)}
        >
          {option} días
        </button>
      ))}
    </div>
  );
}

function UpstreamChartBody(props: {
  view: HistoryView;
  days: PrefecturaHistoryDays;
  now: () => Date;
  stationName: string;
}): ReactElement {
  switch (props.view.kind) {
    case "loading":
      return (
        <p className="upstream-chart-status" role="status">
          {UPSTREAM_CHART_LOADING_TEXT}
        </p>
      );
    case "none":
    case "unavailable":
      return <UpstreamChartEmpty />;
    case "ready":
      return <ReadyOrEmpty {...props} view={props.view} />;
    default: {
      const exhaustive: never = props.view;
      return exhaustive;
    }
  }
}

function ReadyOrEmpty(props: {
  view: Extract<HistoryView, { kind: "ready" }>;
  days: PrefecturaHistoryDays;
  now: () => Date;
  stationName: string;
}): ReactElement {
  if (props.view.series.points.length < PREFECTURA_HISTORY_MIN_POINTS) {
    return <UpstreamChartEmpty />;
  }
  return (
    <UpstreamChartReady
      series={props.view.series}
      days={props.days}
      now={props.now}
      stationName={props.stationName}
    />
  );
}

function UpstreamChartReady(props: {
  series: Extract<HistoryView, { kind: "ready" }>["series"];
  days: PrefecturaHistoryDays;
  now: () => Date;
  stationName: string;
}): ReactElement {
  const latest = props.series.points[props.series.points.length - 1];
  const stale = latest !== undefined && isPrefecturaStale(latest.observedAt, props.now());
  return (
    <>
      {stale && latest !== undefined ? (
        <p className="prefectura-history-stale">
          {`${PREFECTURA_STALE_LEAD} (${formatDayMonth(artCalendarDate(latest.observedAt))})`}
        </p>
      ) : null}
      <div className="upstream-chart-plot">
        <PrefecturaHistoryChart
          series={props.series}
          days={props.days}
          now={props.now}
          ariaLabel={chartAriaLabel(props.stationName, props.days)}
          testId="upstream-station-chart"
        />
      </div>
    </>
  );
}

function UpstreamChartEmpty(): ReactElement {
  return (
    <p className="upstream-chart-empty" data-testid="upstream-chart-empty">
      {UPSTREAM_CHART_EMPTY_TEXT}
    </p>
  );
}

function chartAriaLabel(stationName: string, days: PrefecturaHistoryDays): string {
  return `${UPSTREAM_CHART_TITLE} en ${stationName} (${days} días)`;
}
