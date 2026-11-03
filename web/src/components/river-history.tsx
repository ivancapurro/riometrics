"use client";

import { useEffect, useState } from "react";

import { artCalendarDate } from "../lib/art-time";
import { browserFetch, defaultNow } from "../lib/browser-defaults";
import {
  EVACUATION_HEIGHT_CM,
  HISTORY_DEFAULT_PERIOD_DAYS,
  HISTORY_EMPTY_PERIOD_TEXT,
  HISTORY_ERROR_TEXT,
  HISTORY_GAP_TEXT,
  HISTORY_LOADING_TEXT,
  HISTORY_PERIOD_DAYS,
  HISTORY_SOURCE_TEXT,
  HISTORY_TITLE,
  type HistoryPeriodDays,
  RETRY_LABEL,
} from "../lib/constants";
import { buildChartTrend, trendDomainEnd } from "../lib/forecast-band";
import type { ForecastRun } from "../lib/forecast19";
import {
  formatHistoryPeriodLabel,
  formatHistoryPoint,
  formatHistorySummary,
  historyLevelMarks,
} from "../lib/history-copy";
import { buildHistorySeries, type HistoryPoint, type HistorySeries } from "../lib/history-series";
import { type HistoryLoadResult, runRiverHistory } from "../lib/load-river-history";
import type { ChartDatum, ChartTrend } from "../lib/series-chart-geometry";
import {
  DEFAULT_TREND_VISIBILITY,
  nextTrendVisibility,
  type TrendVisibility,
  trendToggleLabel,
} from "../lib/trend-visibility";
import type { FetchLike, SeriesReading } from "../lib/types";
import { SeriesChart } from "./series-chart";

type HistoryView = HistoryLoadResult | { kind: "loading" };

type HistoryBindings = {
  attempt: number;
  fetch: FetchLike;
  now: () => Date;
  timeoutMs?: number;
  setView: (view: HistoryView) => void;
};

export type RiverHistoryProps = {
  fetch?: FetchLike;
  now?: () => Date;
  timeoutMs?: number;
  forecast?: ForecastRun | null;
};

export function RiverHistory(props: RiverHistoryProps) {
  const fetch = props.fetch ?? browserFetch;
  const now = props.now ?? defaultNow;
  const { view, retry } = useHistoryAttempt({ fetch, now, timeoutMs: props.timeoutMs });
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

function useHistoryAttempt(bindings: Omit<HistoryBindings, "attempt" | "setView">): {
  view: HistoryView;
  retry: () => void;
} {
  const [attempt, setAttempt] = useState(0);
  const [view, setView] = useState<HistoryView>({ kind: "loading" });
  useHistoryLoad({ ...bindings, attempt, setView });
  return { view, retry: () => startRetry(setView, setAttempt) };
}

function useHistoryLoad(bindings: HistoryBindings): void {
  const { attempt, fetch, now, timeoutMs, setView } = bindings;
  useEffect(() => {
    const controller = new AbortController();
    // React effects cannot be async. runRiverHistory settles every rejection itself.
    void runRiverHistory({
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
  setView: (view: HistoryView) => void,
  setAttempt: (update: (current: number) => number) => void,
): void {
  setView({ kind: "loading" });
  setAttempt((current) => current + 1);
}

type HistoryBodyProps = {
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
    return <HistoryEmpty periodDays={props.periodDays} onPeriod={props.onPeriod} />;
  }
  return (
    <HistoryPlot
      series={series}
      periodDays={props.periodDays}
      onPeriod={props.onPeriod}
      trend={trendFor(props.forecast, now)}
      trendControl={props.trendControl}
    />
  );
}

function trendFor(forecast: ForecastRun | null, now: Date): ChartTrend | null {
  if (forecast === null) {
    return null;
  }
  return buildChartTrend({ run: forecast, today: artCalendarDate(now) });
}

function HistoryEmpty(props: {
  periodDays: HistoryPeriodDays;
  onPeriod: (days: HistoryPeriodDays) => void;
}) {
  return (
    <>
      <PeriodSelector days={props.periodDays} onPeriod={props.onPeriod} />
      <p className="river-history-empty" data-testid="history-empty">
        {HISTORY_EMPTY_PERIOD_TEXT}
      </p>
      <SourceLine />
    </>
  );
}

function HistoryPlot(props: {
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
  return (
    <>
      <PeriodSelector days={props.periodDays} onPeriod={props.onPeriod} />
      {props.trend === null ? null : <TrendToggle control={props.trendControl} />}
      <HistoryChart
        series={props.series}
        selection={selection}
        trend={shownTrend(props.trend, props.trendControl)}
      />
      <HistoryCaption series={props.series} selection={selection} />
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
  series: HistorySeries;
  selection: PointSelection;
  trend: ChartTrend | null;
}) {
  return (
    <SeriesChart
      points={chartPoints(props.series.points)}
      levels={historyLevelMarks()}
      yMaxAtLeast={EVACUATION_HEIGHT_CM}
      domainStart={props.series.domainStart}
      domainEnd={trendDomainEnd(props.series.domainEnd, props.trend)}
      trend={props.trend ?? undefined}
      pointLabel={chartPointLabel}
      ariaLabel={HISTORY_TITLE}
      idleValueText={summaryText(props.series)}
      describedBy="history-summary"
      selectedDate={props.selection.selectedDate}
      onSelectDate={props.selection.onSelectDate}
    />
  );
}

function HistoryCaption(props: { series: HistorySeries; selection: PointSelection }) {
  const extremes = props.series.extremes;
  if (extremes === null) {
    return null;
  }
  return (
    <>
      <SelectedPoint point={props.selection.selected} />
      <GapNote text={props.series.hasGap ? HISTORY_GAP_TEXT : null} />
      <p
        id="history-summary"
        className="river-history-summary"
        data-testid="history-summary"
        aria-live="polite"
      >
        {formatHistorySummary(extremes)}
      </p>
      <SourceLine />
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

function SelectedPoint({ point }: { point: HistoryPoint | null }) {
  if (point === null) {
    return null;
  }
  return (
    <p className="river-history-point" data-testid="history-point">
      {formatHistoryPoint(point)}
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

function SourceLine() {
  return <p className="river-history-source">{HISTORY_SOURCE_TEXT}</p>;
}

function chartPoints(points: readonly HistoryPoint[]): ChartDatum[] {
  return points.map((point) => ({ date: point.date, value: point.centimeters }));
}

function chartPointLabel(point: ChartDatum): string {
  return formatHistoryPoint({ date: point.date, centimeters: point.value });
}

function summaryText(series: HistorySeries): string {
  if (series.extremes === null) {
    return HISTORY_TITLE;
  }
  return formatHistorySummary(series.extremes);
}
