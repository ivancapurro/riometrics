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
import { DEFAULT_CITY_SLUG, EMPTY_READINGS_TEXT } from "../lib/constants";
import { formatHistorySource } from "../lib/history-copy";
import { runYearComparison, type YearComparisonResult } from "../lib/load-year-comparison";
import type { City, FetchLike, SeriesReading } from "../lib/types";
import type { ComparisonAnchor, ComparisonRow } from "../lib/year-comparison";
import {
  COMPARISON_LOADING_TEXT,
  COMPARISON_TITLE,
  formatComparisonLine,
  formatDayMonthYear,
  formatIncompleteNote,
  formatLastReadingNotice,
  formatPeakRow,
  PEAKS_TITLE,
  SCALE_ZERO_NOTE,
} from "../lib/year-comparison-copy";

type ComparisonView = YearComparisonResult | { kind: "loading" };

type ComparisonBindings = {
  city: City;
  fetch: FetchLike;
  now: () => Date;
  timeoutMs?: number;
};

type ReadyComparison = Extract<YearComparisonResult, { kind: "ready" }>;
type DatedAnchor = Exclude<ComparisonAnchor, { kind: "none" }>;

export type RiverComparisonProps = {
  city: City;
  fetch?: FetchLike;
  now?: () => Date;
  timeoutMs?: number;
};

export function RiverComparison(props: RiverComparisonProps) {
  const fetch = props.fetch ?? browserFetch;
  const now = props.now ?? defaultNow;
  const view = useYearComparison({
    city: props.city,
    fetch,
    now,
    timeoutMs: props.timeoutMs,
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
      <h2 id="river-comparison-title" className="river-comparison-title">
        {COMPARISON_TITLE}
      </h2>
      <ComparisonBody view={view} now={now} />
      <PeakList ranking={peakRanking(PASO_ANNUAL_PEAKS.peaks, liveReading(view))} />
      <p className="river-comparison-note" data-testid="scale-zero-note">
        {SCALE_ZERO_NOTE}
      </p>
      <p className="river-comparison-source">{formatHistorySource(props.city)}</p>
    </section>
  );
}

function useYearComparison(bindings: ComparisonBindings): ComparisonView {
  const { city, fetch, now, timeoutMs } = bindings;
  const [view, setView] = useState<ComparisonView>({ kind: "loading" });
  useEffect(() => {
    if (city.slug !== DEFAULT_CITY_SLUG) {
      return;
    }
    const controller = new AbortController();
    setView({ kind: "loading" });
    // React effects cannot be async. runYearComparison settles every rejection itself.
    void runYearComparison({
      city,
      fetch,
      now,
      timeoutMs,
      signal: controller.signal,
      onView: setView,
    });
    return () => {
      controller.abort();
    };
  }, [city, fetch, now, timeoutMs]);
  return view;
}

function liveReading(view: ComparisonView): SeriesReading | null {
  if (view.kind !== "ready") {
    return null;
  }
  return view.anchor.reading;
}

function ComparisonBody(props: { view: ComparisonView; now: () => Date }) {
  switch (props.view.kind) {
    case "loading":
      return <ComparisonLoading />;
    case "unavailable":
      return <UnavailableToday now={props.now} />;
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

function UnavailableToday({ now }: { now: () => Date }) {
  const line = formatComparisonLine(formatDayMonthYear(artCalendarDate(now())), {
    kind: "unavailable",
  });
  return <p data-testid="comparison-today">{line}</p>;
}

function ReadyRows({ view }: { view: ReadyComparison }) {
  return (
    <>
      <LastReadingNotice anchor={view.anchor} />
      <ul className="river-comparison-list">
        <li data-testid="comparison-today">{todayLine(view.anchor)}</li>
        {view.rows.map((row) => (
          <ComparisonItem key={row.label} row={row} />
        ))}
      </ul>
    </>
  );
}

function ComparisonItem({ row }: { row: ComparisonRow }) {
  return <li data-testid="comparison-row">{formatComparisonLine(row.label, row.value)}</li>;
}

function todayLine(anchor: DatedAnchor): string {
  return formatComparisonLine(formatDayMonthYear(anchor.reading.calendarDate), {
    kind: "height",
    centimeters: anchor.reading.centimeters,
  });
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
      <h3 className="river-comparison-subtitle">{PEAKS_TITLE}</h3>
      <ol className="river-comparison-list" data-testid="peak-ranking">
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
  return (
    <li data-testid="peak-row">
      {formatPeakRow(peak)}
      {note === null ? null : <span className="river-comparison-incomplete">{note}</span>}
    </li>
  );
}

function InProgressAside({ peak }: { peak: AnnualPeak | null }) {
  if (peak === null) {
    return null;
  }
  return <p data-testid="peak-in-progress">{formatPeakRow(peak)}</p>;
}
