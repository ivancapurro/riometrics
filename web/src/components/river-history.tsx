"use client";

import { type Dispatch, type SetStateAction, useEffect, useState } from "react";

import { artCalendarDate } from "../lib/art-time";
import { browserFetch, defaultNow } from "../lib/browser-defaults";
import {
  HISTORY_DEFAULT_PERIOD_DAYS,
  HISTORY_EMPTY_PERIOD_TEXT,
  HISTORY_ERROR_TEXT,
  HISTORY_GAP_TEXT,
  HISTORY_LOADING_TEXT,
  HISTORY_PERIOD_DAYS,
  HISTORY_TITLE,
  type HistoryPeriodDays,
  RETRY_LABEL,
} from "../lib/constants";
import { buildChartTrend, trendDomainEnd } from "../lib/forecast-band";
import {
  formatHistoryPeriodLabel,
  formatHistoryPoint,
  formatHistorySource,
  formatHistorySummary,
  historyLevelMarks,
} from "../lib/history-copy";
import { buildHistorySeries, type HistoryPoint, type HistorySeries } from "../lib/history-series";
import { type HistoryLoadResult, runRiverHistory } from "../lib/load-river-history";
import { chartFloorCm } from "../lib/reference-levels";
import type { ChartDatum, ChartTrend } from "../lib/series-chart-geometry";
import {
  DEFAULT_TREND_VISIBILITY,
  nextTrendVisibility,
  type TrendVisibility,
  trendToggleLabel,
} from "../lib/trend-visibility";
import type { City, CityLevels, FetchLike, ForecastRun, SeriesReading } from "../lib/types";
import { SeriesChart } from "./series-chart";
import {
  keepReadyOnRefresh,
  type LoadKind,
  startQueuedLoad,
  useRefreshQueue,
} from "./use-auto-refresh";

type HistoryView = HistoryLoadResult | { kind: "loading" };

type HistoryBindings = {
  city: City;
  attempt: number;
  loadKind: LoadKind;
  fetch: FetchLike;
  now: () => Date;
  timeoutMs?: number;
  setView: Dispatch<SetStateAction<HistoryView>>;
  beginLoad: () => void;
  finishLoad: () => void;
  cancelLoad: () => void;
};

export type RiverHistoryProps = {
  city: City;
  day?: string | null;
  fetch?: FetchLike;
  now?: () => Date;
  timeoutMs?: number;
  forecast?: ForecastRun | null;
  refreshTick?: number;
};

export function RiverHistory(props: RiverHistoryProps) {
  const fetch = props.fetch ?? browserFetch;
  const now = props.now ?? defaultNow;
  const { view, retry } = useHistoryAttempt({
    city: props.city,
    fetch,
    now,
    timeoutMs: props.timeoutMs,
    refreshTick: props.refreshTick,
  });
  const [periodDays, setPeriodDays] = useState<HistoryPeriodDays>(HISTORY_DEFAULT_PERIOD_DAYS);
  const trendControl = useTrendControl();
  return (
    <section
      className="river-history"
      aria-labelledby="river-history-title"
      data-testid="river-history"
    >
      <h2 id="river-history-title" className="river-history-title">
        {HISTORY_TITLE}
      </h2>
      <HistoryBody
        city={props.city}
        day={props.day ?? null}
        view={view}
        periodDays={periodDays}
        onPeriod={setPeriodDays}
        onRetry={retry}
        now={now}
        forecast={props.forecast ?? null}
        trendControl={trendControl}
      />
    </section>
  );
}

type TrendControl = {
  visibility: TrendVisibility;
  onToggle: () => void;
};

function useTrendControl(): TrendControl {
  const [visibility, setVisibility] = useState<TrendVisibility>(DEFAULT_TREND_VISIBILITY);
  return {
    visibility,
    onToggle: () => setVisibility((current) => nextTrendVisibility(current)),
  };
}

function useHistoryAttempt(
  bindings: Omit<
    HistoryBindings,
    "attempt" | "loadKind" | "setView" | "beginLoad" | "finishLoad" | "cancelLoad"
  > & { refreshTick?: number },
): {
  view: HistoryView;
  retry: () => void;
} {
  const [view, setView] = useState<HistoryView>({ kind: "loading" });
  const queue = useRefreshQueue({
    scopeKey: bindings.city.slug,
    refreshTick: bindings.refreshTick,
  });
  useHistoryLoad({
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

function useHistoryLoad(bindings: HistoryBindings): void {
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
        runRiverHistory({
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
  setView: Dispatch<SetStateAction<HistoryView>>,
  requestRetry: () => void,
): void {
  setView({ kind: "loading" });
  requestRetry();
}

type HistoryBodyProps = {
  city: City;
  day: string | null;
  view: HistoryView;
  periodDays: HistoryPeriodDays;
  onPeriod: (days: HistoryPeriodDays) => void;
  onRetry: () => void;
  now: () => Date;
  forecast: ForecastRun | null;
  trendControl: TrendControl;
};

function HistoryBody(props: HistoryBodyProps) {
  switch (props.view.kind) {
    case "loading":
      return <HistoryLoading />;
    case "unavailable":
      return <HistoryUnavailable onRetry={props.onRetry} />;
    case "ready":
      return <HistoryReady {...props} readings={props.view.readings} />;
    default: {
      const exhaustive: never = props.view;
      return exhaustive;
    }
  }
}

function HistoryLoading() {
  return (
    <p className="river-history-loading" role="status" data-testid="history-loading">
      {HISTORY_LOADING_TEXT}
    </p>
  );
}

function HistoryUnavailable({ onRetry }: { onRetry: () => void }) {
  return (
    <>
      <p
        id="history-error"
        className="river-history-error"
        role="alert"
        data-testid="history-error"
      >
        {HISTORY_ERROR_TEXT}
      </p>
      <button
        type="button"
        className="retry-button"
        onClick={onRetry}
        data-testid="retry-history"
        aria-describedby="history-error"
      >
        {RETRY_LABEL}
      </button>
    </>
  );
}

function HistoryReady(props: {
  city: City;
  day: string | null;
  readings: readonly SeriesReading[];
  periodDays: HistoryPeriodDays;
  onPeriod: (days: HistoryPeriodDays) => void;
  now: () => Date;
  forecast: ForecastRun | null;
  trendControl: TrendControl;
}) {
  const now = props.now();
  const series = buildHistorySeries({
    readings: props.readings,
    now,
    periodDays: props.periodDays,
  });
  if (series.extremes === null) {
    return (
      <HistoryEmpty city={props.city} periodDays={props.periodDays} onPeriod={props.onPeriod} />
    );
  }
  return (
    <HistoryPlot
      city={props.city}
      day={props.day}
      series={series}
      periodDays={props.periodDays}
      onPeriod={props.onPeriod}
      trend={trendFor(props.forecast, now, props.city)}
      trendControl={props.trendControl}
    />
  );
}

function trendFor(forecast: ForecastRun | null, now: Date, city: City): ChartTrend | null {
  if (forecast === null || city.forecast === null) {
    return null;
  }
  return buildChartTrend({
    run: forecast,
    today: artCalendarDate(now),
    stationName: city.forecast.stationName,
  });
}

function HistoryEmpty(props: {
  city: City;
  periodDays: HistoryPeriodDays;
  onPeriod: (days: HistoryPeriodDays) => void;
}) {
  return (
    <>
      <PeriodSelector days={props.periodDays} onPeriod={props.onPeriod} />
      <p className="river-history-empty" data-testid="history-empty">
        {HISTORY_EMPTY_PERIOD_TEXT}
      </p>
      <SourceLine city={props.city} />
    </>
  );
}

function HistoryPlot(props: {
  city: City;
  day: string | null;
  series: HistorySeries;
  periodDays: HistoryPeriodDays;
  onPeriod: (days: HistoryPeriodDays) => void;
  trend: ChartTrend | null;
  trendControl: TrendControl;
}) {
  const selection = usePointSelection(props.series.points);
  if (props.series.extremes === null) {
    return null;
  }
  const activeTrend = shownTrend(props.trend, props.trendControl);
  return (
    <>
      <PeriodSelector days={props.periodDays} onPeriod={props.onPeriod} />
      {props.trend === null ? null : <TrendToggle control={props.trendControl} />}
      <HistoryChart
        city={props.city}
        day={props.day}
        series={props.series}
        selection={selection}
        trend={activeTrend}
      />
      <HistoryCaption city={props.city} series={props.series} selection={selection} />
    </>
  );
}

function shownTrend(trend: ChartTrend | null, control: TrendControl): ChartTrend | null {
  return control.visibility === "shown" ? trend : null;
}

function TrendToggle({ control }: { control: TrendControl }) {
  return (
    <button
      type="button"
      className="trend-toggle"
      aria-pressed={control.visibility === "shown"}
      onClick={control.onToggle}
      data-testid="trend-toggle"
    >
      {trendToggleLabel(control.visibility)}
    </button>
  );
}

function HistoryChart(props: {
  city: City;
  day: string | null;
  series: HistorySeries;
  selection: PointSelection;
  trend: ChartTrend | null;
}) {
  return (
    <SeriesChart
      points={chartPoints(props.series.points)}
      levels={historyLevelMarks(props.city.levels)}
      yMaxAtLeast={chartFloorCm(props.city.levels)}
      domainStart={props.series.domainStart}
      domainEnd={trendDomainEnd(props.series.domainEnd, props.trend)}
      pastDay={props.day}
      trend={props.trend ?? undefined}
      pointLabel={chartPointLabelFor(props.city.levels)}
      ariaLabel={HISTORY_TITLE}
      idleValueText={summaryText(props.series)}
      describedBy="history-summary"
      selectedDate={props.selection.selectedDate}
      onSelectDate={props.selection.onSelectDate}
    />
  );
}

function HistoryCaption(props: { city: City; series: HistorySeries; selection: PointSelection }) {
  const extremes = props.series.extremes;
  if (extremes === null) {
    return null;
  }
  return (
    <>
      <SelectedPoint point={props.selection.selected} levels={props.city.levels} />
      <GapNote text={props.series.hasGap ? HISTORY_GAP_TEXT : null} />
      <p
        id="history-summary"
        className="river-history-summary"
        data-testid="history-summary"
        aria-live="polite"
      >
        {summaryText(props.series)}
      </p>
      <SourceLine city={props.city} />
    </>
  );
}

type PointSelection = {
  selected: HistoryPoint | null;
  selectedDate: string | null;
  onSelectDate: (date: string) => void;
};

function usePointSelection(points: readonly HistoryPoint[]): PointSelection {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const selected = points.find((point) => point.date === selectedDate) ?? null;
  return { selected, selectedDate: selected?.date ?? null, onSelectDate: setSelectedDate };
}

function PeriodSelector(props: {
  days: HistoryPeriodDays;
  onPeriod: (days: HistoryPeriodDays) => void;
}) {
  return (
    <fieldset className="history-periods" aria-labelledby="river-history-title">
      {HISTORY_PERIOD_DAYS.map((days) => (
        <PeriodButton key={days} days={days} selected={props.days} onPeriod={props.onPeriod} />
      ))}
    </fieldset>
  );
}

function PeriodButton(props: {
  days: HistoryPeriodDays;
  selected: HistoryPeriodDays;
  onPeriod: (days: HistoryPeriodDays) => void;
}) {
  return (
    <button
      type="button"
      className="history-period-button"
      aria-pressed={props.days === props.selected}
      onClick={() => props.onPeriod(props.days)}
    >
      {formatHistoryPeriodLabel(props.days)}
    </button>
  );
}

function SelectedPoint(props: { point: HistoryPoint | null; levels: CityLevels | null }) {
  if (props.point === null) {
    return null;
  }
  return (
    <p className="river-history-point" data-testid="history-point">
      {formatHistoryPoint(props.point, props.levels)}
    </p>
  );
}

function GapNote({ text }: { text: string | null }) {
  if (text === null) {
    return null;
  }
  return (
    <p className="river-history-gap" data-testid="history-gap">
      {text}
    </p>
  );
}

function SourceLine({ city }: { city: City }) {
  return <p className="river-history-source">{formatHistorySource(city)}</p>;
}

function chartPoints(points: readonly HistoryPoint[]): ChartDatum[] {
  return points.map((point) => ({ date: point.date, value: point.centimeters }));
}

function chartPointLabelFor(levels: CityLevels | null): (point: ChartDatum) => string {
  return (point) => formatHistoryPoint({ date: point.date, centimeters: point.value }, levels);
}

function summaryText(series: HistorySeries): string {
  if (series.extremes === null) {
    return HISTORY_TITLE;
  }
  return formatHistorySummary(series.extremes);
}
