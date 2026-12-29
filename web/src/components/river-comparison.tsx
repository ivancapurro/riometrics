"use client";

import { useEffect, useState } from "react";

import {
  type AnnualPeak,
  type AnnualPeakCatalog,
  annualPeaksFor,
  barScaleMaxCm,
  type PeakRanking,
  peakRanking,
} from "../lib/annual-peaks";
import { artCalendarDate } from "../lib/art-time";
import { browserFetch, defaultNow } from "../lib/browser-defaults";
import { formatDayMonth } from "../lib/calendar-date";
import { EMPTY_READINGS_TEXT } from "../lib/constants";
import { type CurrentReadingState, NO_CURRENT_READING } from "../lib/current-reading";
import { formatHeightMeters } from "../lib/height-centimeters";
import { formatCurrentSource } from "../lib/history-copy";
import { runYearComparison, type YearComparisonResult } from "../lib/load-year-comparison";
import type { City, FetchLike, PrimarySource, SeriesReading } from "../lib/types";
import {
  type ComparisonRow,
  chosenPastDay,
  currentAnchor,
  type DatedAnchor,
} from "../lib/year-comparison";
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
  PREFECTURA_PEAK_NOTE,
  peakDataNotes,
  peaksTitle,
  scaleZeroNote,
} from "../lib/year-comparison-copy";
import { keepReadyOnRefresh, type LoadKind, useRefreshQueue } from "./use-auto-refresh";

const PERCENT_UNIT = "%";

type ComparisonView = YearComparisonResult | { kind: "loading" };

type ComparisonBindings = {
  city: City;
  day: string | null;
  current: CurrentReadingState;
  fetch: FetchLike;
  now: () => Date;
  timeoutMs?: number;
  refreshTick?: number;
};

type ReadyComparison = Extract<YearComparisonResult, { kind: "ready" }>;

export type RiverComparisonProps = {
  city: City;
  day?: string | null;
  current?: CurrentReadingState;
  fetch?: FetchLike;
  now?: () => Date;
  timeoutMs?: number;
  refreshTick?: number;
};

export function RiverComparison(props: RiverComparisonProps) {
  const fetch = props.fetch ?? browserFetch;
  const now = props.now ?? defaultNow;
  const day = props.day ?? null;
  const current = props.current ?? NO_CURRENT_READING;
  const view = useYearComparison({
    city: props.city,
    day,
    current,
    fetch,
    now,
    timeoutMs: props.timeoutMs,
    refreshTick: props.refreshTick,
  });
  const catalog = annualPeaksFor(props.city.slug);
  if (catalog === null) {
    return null;
  }
  const ranking = peakRanking(catalog.peaks, liveReading(view, current));
  const scaleMaxCm = barScaleMaxCm(ranking);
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
        <ComparisonBody view={view} current={current} now={now} day={day} scaleMaxCm={scaleMaxCm} />
      </div>
      <div className="river-comparison-peaks-block">
        <PeakList city={props.city} ranking={ranking} current={current} scaleMaxCm={scaleMaxCm} />
      </div>
      <div className="river-comparison-footer">
        <p className="river-comparison-note" data-testid="scale-zero-note">
          {scaleZeroNote(props.city, catalog.fromYear)}
        </p>
        <PeakDataNotes catalog={catalog} />
        <p className="river-comparison-source">{formatCurrentSource(props.city, current)}</p>
      </div>
    </section>
  );
}

function PeakDataNotes({ catalog }: { catalog: AnnualPeakCatalog }) {
  return peakDataNotes(catalog).map((note) => (
    <p key={note} className="river-comparison-source" data-testid="peak-data-note">
      {note}
    </p>
  ));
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
  const { city, day, current, fetch, now, timeoutMs, refreshTick } = bindings;
  const enabled = annualPeaksFor(city.slug) !== null;
  const comparesCurrent = chosenPastDay(day, artCalendarDate(now())) === null;
  const isWaiting = comparesCurrent && current.kind === "loading";
  const currentDate = comparesCurrent ? calendarDateOf(current) : null;
  const [view, setView] = useState<ComparisonView>({ kind: "loading" });
  const { loadKind, startLoad } = useRefreshQueue({
    scopeKey: `${city.slug}:${day ?? ""}`,
    refreshTick: enabled ? refreshTick : undefined,
  });
  useEffect(() => {
    if (!enabled || isWaiting) {
      return;
    }
    if (loadKind === "initial") {
      setView({ kind: "loading" });
    }
    return startLoad((signal) =>
      runYearComparison({
        city,
        day,
        currentDate,
        fetch,
        now,
        timeoutMs,
        signal,
        onView: (next) => setView((current) => nextComparisonView({ current, next, loadKind })),
      }),
    );
  }, [city, currentDate, day, enabled, fetch, isWaiting, loadKind, now, startLoad, timeoutMs]);
  return view;
}

function calendarDateOf(current: CurrentReadingState): string | null {
  return current.kind === "reading" ? current.reading.calendarDate : null;
}

function liveReading(view: ComparisonView, current: CurrentReadingState): SeriesReading | null {
  if (current.kind === "reading") {
    return current.reading;
  }
  if (view.kind !== "ready") {
    return null;
  }
  return view.live;
}

function ComparisonBody(props: {
  view: ComparisonView;
  current: CurrentReadingState;
  now: () => Date;
  day: string | null;
  scaleMaxCm: number;
}) {
  switch (props.view.kind) {
    case "loading":
      return <ComparisonLoading />;
    case "unavailable":
      return <UnavailableToday now={props.now} day={props.day} />;
    case "empty":
      return <p data-testid="comparison-empty">{EMPTY_READINGS_TEXT}</p>;
    case "ready":
      return (
        <ReadyRows
          view={props.view}
          current={props.current}
          now={props.now}
          scaleMaxCm={props.scaleMaxCm}
        />
      );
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

function ReadyRows(props: {
  view: ReadyComparison;
  current: CurrentReadingState;
  now: () => Date;
  scaleMaxCm: number;
}) {
  const { view, scaleMaxCm } = props;
  switch (view.anchor.kind) {
    case "missing":
      return (
        <MissingDayList
          calendarDate={view.anchor.calendarDate}
          rows={view.rows}
          scaleMaxCm={scaleMaxCm}
        />
      );
    case "today":
    case "last-reading":
      return (
        <DatedDayList anchor={view.anchor} source="ina" rows={view.rows} scaleMaxCm={scaleMaxCm} />
      );
    case "current":
      return (
        <CurrentDayList
          current={props.current}
          now={props.now}
          rows={view.rows}
          scaleMaxCm={scaleMaxCm}
        />
      );
    default: {
      const exhaustive: never = view.anchor;
      return exhaustive;
    }
  }
}

function MissingDayList(props: {
  calendarDate: string;
  rows: readonly ComparisonRow[];
  scaleMaxCm: number;
}) {
  return (
    <ul className="river-comparison-list">
      <MissingSelectedItem label={formatDayMonthYear(props.calendarDate)} />
      {props.rows.map((row) => (
        <ComparisonItem key={row.label} row={row} scaleMaxCm={props.scaleMaxCm} />
      ))}
    </ul>
  );
}

function CurrentDayList(props: {
  current: CurrentReadingState;
  now: () => Date;
  rows: readonly ComparisonRow[];
  scaleMaxCm: number;
}) {
  if (props.current.kind !== "reading") {
    return <ComparisonLoading />;
  }
  const { reading, source } = props.current;
  return (
    <DatedDayList
      anchor={currentAnchor(reading, props.now())}
      source={source}
      rows={props.rows}
      scaleMaxCm={props.scaleMaxCm}
    />
  );
}

function DatedDayList(props: {
  anchor: DatedAnchor;
  source: PrimarySource;
  rows: readonly ComparisonRow[];
  scaleMaxCm: number;
}) {
  return (
    <>
      <LastReadingNotice anchor={props.anchor} source={props.source} />
      <ul className="river-comparison-list">
        <TodayItem anchor={props.anchor} scaleMaxCm={props.scaleMaxCm} />
        {props.rows.map((row) => (
          <ComparisonItem key={row.label} row={row} scaleMaxCm={props.scaleMaxCm} />
        ))}
      </ul>
    </>
  );
}

function TodayItem({ anchor, scaleMaxCm }: { anchor: DatedAnchor; scaleMaxCm: number }) {
  const label = formatDayMonthYear(anchor.reading.calendarDate);
  const height = formatHeightMeters(anchor.reading.centimeters);
  const percent = barFillPercent(anchor.reading.centimeters, scaleMaxCm);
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

function ComparisonItem({ row, scaleMaxCm }: { row: ComparisonRow; scaleMaxCm: number }) {
  switch (row.value.kind) {
    case "height":
      return (
        <MeasuredComparisonItem
          label={row.label}
          centimeters={row.value.centimeters}
          scaleMaxCm={scaleMaxCm}
        />
      );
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

function MeasuredComparisonItem(props: { label: string; centimeters: number; scaleMaxCm: number }) {
  const height = formatHeightMeters(props.centimeters);
  const percent = barFillPercent(props.centimeters, props.scaleMaxCm);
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

function LastReadingNotice({ anchor, source }: { anchor: DatedAnchor; source: PrimarySource }) {
  if (anchor.kind !== "last-reading") {
    return null;
  }
  return (
    <p className="river-comparison-notice" data-testid="comparison-notice">
      {formatLastReadingNotice(anchor.reading.calendarDate, source)}
    </p>
  );
}

function PeakList(props: {
  city: City;
  ranking: PeakRanking;
  current: CurrentReadingState;
  scaleMaxCm: number;
}) {
  const { city, ranking, current, scaleMaxCm } = props;
  return (
    <>
      <h3 id="river-peaks-title" className="river-comparison-subtitle">
        {peaksTitle(city, ranking.rows)}
      </h3>
      <ol className="peak-ranking-list" data-testid="peak-ranking">
        {ranking.rows.map((peak) => (
          <PeakItem
            key={peak.year}
            peak={peak}
            note={peakNote(peak, current)}
            scaleMaxCm={scaleMaxCm}
          />
        ))}
      </ol>
      <InProgressAside peak={ranking.inProgressNote} />
    </>
  );
}

/** The list title names the INA, so a height that Prefectura measured says so in its own row. */
function peakNote(peak: AnnualPeak, current: CurrentReadingState): string | null {
  return isPrefecturaPeak(peak, current) ? PREFECTURA_PEAK_NOTE : formatIncompleteNote(peak);
}

function isPrefecturaPeak(peak: AnnualPeak, current: CurrentReadingState): boolean {
  return (
    peak.inProgress &&
    current.kind === "reading" &&
    current.source === "prefectura" &&
    peak.date === current.reading.calendarDate &&
    peak.centimeters === current.reading.centimeters
  );
}

function PeakItem(props: { peak: AnnualPeak; note: string | null; scaleMaxCm: number }) {
  const { peak, note } = props;
  const percent = barFillPercent(peak.centimeters, props.scaleMaxCm);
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

function barFillPercent(centimeters: number, scaleMaxCm: number): number {
  const clamped = Math.max(0, Math.min(centimeters, scaleMaxCm));
  return Math.round((clamped / scaleMaxCm) * 100);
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
