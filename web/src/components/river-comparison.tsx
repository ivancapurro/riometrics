"use client";

import { useEffect, useState } from "react";

import {
  type AnnualPeak,
  PASO_ANNUAL_PEAKS,
  type PeakRanking,
  peakRanking,
} from "../lib/annual-peaks";
import { artCalendarDate } from "../lib/art-time";
import { browserFetch, defaultNow } from "../lib/browser-defaults";
import { formatDayMonth } from "../lib/calendar-date";
import { DEFAULT_CITY_SLUG, EMPTY_READINGS_TEXT } from "../lib/constants";
import { formatHeightMeters } from "../lib/height-centimeters";
import { formatHistorySource } from "../lib/history-copy";
import { runYearComparison, type YearComparisonResult } from "../lib/load-year-comparison";
import type { City, FetchLike, SeriesReading } from "../lib/types";
import type { ComparisonAnchor, ComparisonRow } from "../lib/year-comparison";
import {
  COMPARISON_LOADING_TEXT,
  COMPARISON_UNAVAILABLE_TEXT,
  comparisonHeading,
  formatComparisonLine,
  formatDayMonthYear,
  formatIncompleteNote,
  formatLastReadingNotice,
  formatPeakRow,
  IN_PROGRESS_LABEL,
  MISSING_DAY_TEXT,
  peaksTitle,
  SCALE_ZERO_NOTE,
} from "../lib/year-comparison-copy";
import { keepReadyOnRefresh, type LoadKind, useRefreshQueue } from "./use-auto-refresh";

const BAR_SCALE_MAX_CM = 1000;
const PERCENT_UNIT = "%";

type ComparisonView = YearComparisonResult | { kind: "loading" };

type ComparisonBindings = {
  city: City;
  day: string | null;
  fetch: FetchLike;
  now: () => Date;
  timeoutMs?: number;
  refreshTick?: number;
};

type ReadyComparison = Extract<YearComparisonResult, { kind: "ready" }>;
type DatedAnchor = Exclude<ComparisonAnchor, { kind: "none" | "missing" }>;

export type RiverComparisonProps = {
  city: City;
  day?: string | null;
  fetch?: FetchLike;
  now?: () => Date;
  timeoutMs?: number;
  refreshTick?: number;
};

export function RiverComparison(props: RiverComparisonProps) {
  const fetch = props.fetch ?? browserFetch;
  const now = props.now ?? defaultNow;
  const day = props.day ?? null;
  const view = useYearComparison({
    city: props.city,
    day,
    fetch,
    now,
    timeoutMs: props.timeoutMs,
    refreshTick: props.refreshTick,
  });
  if (props.city.slug !== DEFAULT_CITY_SLUG) {
    return null;
  }
  return (
    <section
      className="river-comparison"
      aria-labelledby="river-comparison-title"
      data-testid="river-comparison"
    >
      <div className="river-comparison-today-block">
        <h2 id="river-comparison-title" className="river-comparison-title">
          {comparisonHeading(day, artCalendarDate(now()))}
        </h2>
        <ComparisonBody view={view} now={now} day={day} />
      </div>
      <div className="river-comparison-peaks-block">
        <PeakList ranking={peakRanking(PASO_ANNUAL_PEAKS.peaks, liveReading(view))} />
      </div>
      <div className="river-comparison-footer">
        <p className="river-comparison-note" data-testid="scale-zero-note">
          {SCALE_ZERO_NOTE}
        </p>
        <p className="river-comparison-source">{formatHistorySource(props.city)}</p>
      </div>
    </section>
  );
}

function preserveValidComparisonRows(
  previous: readonly ComparisonRow[],
  next: readonly ComparisonRow[],
): readonly ComparisonRow[] {
  const previousByLabel = new Map(previous.map((row) => [row.label, row]));
  return next.map((row) => {
    if (row.value.kind !== "unavailable") {
      return row;
    }
    const prior = previousByLabel.get(row.label);
    return prior !== undefined && prior.value.kind !== "unavailable" ? prior : row;
  });
}

function nextComparisonView(input: {
  current: ComparisonView;
  next: YearComparisonResult;
  loadKind: LoadKind;
}): ComparisonView {
  const kept = keepReadyOnRefresh(input);
  if (
    input.loadKind === "refresh" &&
    input.current.kind === "ready" &&
    kept.kind === "ready" &&
    kept !== input.current
  ) {
    return {
      ...kept,
      rows: preserveValidComparisonRows(input.current.rows, kept.rows),
    };
  }
  return kept;
}

function useYearComparison(bindings: ComparisonBindings): ComparisonView {
  const { city, day, fetch, now, timeoutMs, refreshTick } = bindings;
  const enabled = city.slug === DEFAULT_CITY_SLUG;
  const [view, setView] = useState<ComparisonView>({ kind: "loading" });
  const { loadKind, startLoad } = useRefreshQueue({
    scopeKey: `${city.slug}:${day ?? ""}`,
    refreshTick: enabled ? refreshTick : undefined,
  });
  useEffect(() => {
    if (!enabled) {
      return;
    }
    if (loadKind === "initial") {
      setView({ kind: "loading" });
    }
    return startLoad((signal) =>
      runYearComparison({
        city,
        day,
        fetch,
        now,
        timeoutMs,
        signal,
        onView: (next) => setView((current) => nextComparisonView({ current, next, loadKind })),
      }),
    );
  }, [city, day, enabled, fetch, loadKind, now, startLoad, timeoutMs]);
  return view;
}

function liveReading(view: ComparisonView): SeriesReading | null {
  if (view.kind !== "ready") {
    return null;
  }
  return view.live;
}

function ComparisonBody(props: { view: ComparisonView; now: () => Date; day: string | null }) {
  switch (props.view.kind) {
    case "loading":
      return <ComparisonLoading />;
    case "unavailable":
      return <UnavailableToday now={props.now} day={props.day} />;
    case "empty":
      return <p data-testid="comparison-empty">{EMPTY_READINGS_TEXT}</p>;
    case "ready":
      return <ReadyRows view={props.view} />;
    default: {
      const exhaustive: never = props.view;
      return exhaustive;
    }
  }
}

function ComparisonLoading() {
  return (
    <p className="river-comparison-loading" role="status" data-testid="comparison-loading">
      {COMPARISON_LOADING_TEXT}
    </p>
  );
}

function UnavailableToday({ now, day }: { now: () => Date; day: string | null }) {
  const line = formatComparisonLine(formatDayMonthYear(day ?? artCalendarDate(now())), {
    kind: "unavailable",
  });
  return <p data-testid="comparison-today">{line}</p>;
}

function ReadyRows({ view }: { view: ReadyComparison }) {
  switch (view.anchor.kind) {
    case "missing":
      return <MissingDayList calendarDate={view.anchor.calendarDate} rows={view.rows} />;
    case "today":
    case "last-reading":
      return <DatedDayList anchor={view.anchor} rows={view.rows} />;
    default: {
      const exhaustive: never = view.anchor;
      return exhaustive;
    }
  }
}

function MissingDayList(props: { calendarDate: string; rows: readonly ComparisonRow[] }) {
  return (
    <ul className="river-comparison-list">
      <MissingSelectedItem label={formatDayMonthYear(props.calendarDate)} />
      {props.rows.map((row) => (
        <ComparisonItem key={row.label} row={row} />
      ))}
    </ul>
  );
}

function DatedDayList(props: { anchor: DatedAnchor; rows: readonly ComparisonRow[] }) {
  return (
    <>
      <LastReadingNotice anchor={props.anchor} />
      <ul className="river-comparison-list">
        <TodayItem anchor={props.anchor} />
        {props.rows.map((row) => (
          <ComparisonItem key={row.label} row={row} />
        ))}
      </ul>
    </>
  );
}

function TodayItem({ anchor }: { anchor: DatedAnchor }) {
  const label = formatDayMonthYear(anchor.reading.calendarDate);
  const height = formatHeightMeters(anchor.reading.centimeters);
  const percent = barFillPercent(anchor.reading.centimeters);
  return (
    <li className="comparison-item comparison-item-today" data-testid="comparison-today">
      <div className="comparison-item-head">
        <span className="comparison-date">{label}</span>
        <span className="comparison-sep" aria-hidden="true">
          {": "}
        </span>
        <span className="comparison-value">{height}</span>
      </div>
      <div className="comparison-bar-track" aria-hidden="true">
        <span className="comparison-bar-fill" ref={placeBarFill(percent)} />
      </div>
    </li>
  );
}

function ComparisonItem({ row }: { row: ComparisonRow }) {
  switch (row.value.kind) {
    case "height":
      return <MeasuredComparisonItem label={row.label} centimeters={row.value.centimeters} />;
    case "missing":
      return <MissingComparisonItem label={row.label} />;
    case "unavailable":
      return <UnavailableComparisonItem label={row.label} />;
    default: {
      const exhaustive: never = row.value;
      return exhaustive;
    }
  }
}

function MeasuredComparisonItem(props: { label: string; centimeters: number }) {
  const height = formatHeightMeters(props.centimeters);
  const percent = barFillPercent(props.centimeters);
  return (
    <li className="comparison-item comparison-item-measured" data-testid="comparison-row">
      <div className="comparison-item-head">
        <span className="comparison-date">{props.label}</span>
        <span className="comparison-sep" aria-hidden="true">
          {": "}
        </span>
        <span className="comparison-value">{height}</span>
      </div>
      <div className="comparison-bar-track" aria-hidden="true">
        <span className="comparison-bar-fill" ref={placeBarFill(percent)} />
      </div>
    </li>
  );
}

function MissingSelectedItem({ label }: { label: string }) {
  return (
    <li className="comparison-item comparison-item-today" data-testid="comparison-today">
      <div className="comparison-item-head">
        <span className="comparison-date">{label}</span>
        <span className="comparison-sep" aria-hidden="true">
          {": "}
        </span>
        <span className="comparison-missing-tag">{MISSING_DAY_TEXT}</span>
      </div>
    </li>
  );
}

function MissingComparisonItem({ label }: { label: string }) {
  return (
    <li className="comparison-item comparison-item-missing" data-testid="comparison-row">
      <span className="comparison-date">{label}</span>
      <span className="comparison-sep" aria-hidden="true">
        {": "}
      </span>
      <span className="comparison-missing-tag">{MISSING_DAY_TEXT}</span>
    </li>
  );
}

function UnavailableComparisonItem({ label }: { label: string }) {
  return (
    <li className="comparison-item comparison-item-unavailable" data-testid="comparison-row">
      <span className="comparison-date">{label}</span>
      <span className="comparison-sep" aria-hidden="true">
        {": "}
      </span>
      <span className="comparison-missing-tag">{COMPARISON_UNAVAILABLE_TEXT}</span>
    </li>
  );
}

function LastReadingNotice({ anchor }: { anchor: DatedAnchor }) {
  if (anchor.kind !== "last-reading") {
    return null;
  }
  return (
    <p className="river-comparison-notice" data-testid="comparison-notice">
      {formatLastReadingNotice(anchor.reading.calendarDate)}
    </p>
  );
}

function PeakList({ ranking }: { ranking: PeakRanking }) {
  return (
    <>
      <h3 id="river-peaks-title" className="river-comparison-subtitle">
        {peaksTitle(ranking.rows)}
      </h3>
      <ol className="peak-ranking-list" data-testid="peak-ranking">
        {ranking.rows.map((peak) => (
          <PeakItem key={peak.year} peak={peak} />
        ))}
      </ol>
      <InProgressAside peak={ranking.inProgressNote} />
    </>
  );
}

function PeakItem({ peak }: { peak: AnnualPeak }) {
  const note = formatIncompleteNote(peak);
  const percent = barFillPercent(peak.centimeters);
  return (
    <li
      className="peak-item"
      data-in-progress={peak.inProgress ? "true" : undefined}
      data-testid="peak-row"
    >
      <div className="peak-item-body">
        <PeakRowHead peak={peak} />
        <div className="peak-bar-track" aria-hidden="true">
          <span className="peak-bar-fill" ref={placeBarFill(percent)} />
        </div>
        {note === null ? null : <span className="river-comparison-incomplete">{note}</span>}
      </div>
    </li>
  );
}

function PeakRowHead({ peak }: { peak: AnnualPeak }) {
  const height = formatHeightMeters(peak.centimeters);
  return (
    <div className="peak-item-head">
      <span className="peak-year">
        {peak.year}
        {peak.inProgress ? <span className="peak-badge">{` (${IN_PROGRESS_LABEL})`}</span> : null}
      </span>
      <span className="comparison-sep" aria-hidden="true">
        {": "}
      </span>
      <span className="peak-height">{height}</span>
      <span className="peak-date">{peakDateLabel(peak)}</span>
    </div>
  );
}

function peakDateLabel(peak: AnnualPeak): string {
  if (peak.inProgress) {
    return ` hasta el ${formatDayMonth(peak.throughDate ?? peak.date)}`;
  }
  return ` (${formatDayMonth(peak.date)})`;
}

function barFillPercent(centimeters: number): number {
  const clamped = Math.max(0, Math.min(centimeters, BAR_SCALE_MAX_CM));
  return Math.round((clamped / BAR_SCALE_MAX_CM) * 100);
}

/** Set through CSSOM, not through a style attribute, so the CSP keeps working. */
function placeBarFill(percent: number): (element: HTMLElement | null) => void {
  return (element) => {
    if (element === null) {
      return;
    }
    element.style.setProperty("--bar-fill", `${percent}${PERCENT_UNIT}`);
  };
}

function InProgressAside({ peak }: { peak: AnnualPeak | null }) {
  if (peak === null) {
    return null;
  }
  return <p data-testid="peak-in-progress">{formatPeakRow(peak)}</p>;
}
