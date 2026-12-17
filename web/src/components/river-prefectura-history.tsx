"use client";

import { type ReactElement, useEffect, useState } from "react";
import { artCalendarDate } from "../lib/art-time";
import { browserFetch, defaultNow } from "../lib/browser-defaults";
import { formatDayMonth } from "../lib/calendar-date";
import {
  MS_PER_DAY,
  PREFECTURA_HISTORY_DAYS,
  PREFECTURA_HISTORY_DEFAULT_DAYS,
  PREFECTURA_HISTORY_MIN_POINTS,
  PREFECTURA_HISTORY_PARTIAL_LEAD,
  PREFECTURA_HISTORY_TITLE,
  PREFECTURA_HISTORY_TOO_FEW_TEXT,
  PREFECTURA_HISTORY_UNAVAILABLE_TEXT,
  PREFECTURA_STALE_LEAD,
  type PrefecturaHistoryDays,
} from "../lib/constants";
import {
  type PrefecturaHistoryLoadResult,
  runPrefecturaHistoryLoad,
} from "../lib/load-prefectura-history";
import { isPrefecturaAllowlistedCity, isPrefecturaStale } from "../lib/prefectura";
import type { PrefecturaHistoryPoint } from "../lib/prefectura-history";
import type { City, FetchLike } from "../lib/types";
import { PrefecturaHistoryChart } from "./prefectura-history-chart";
import { keepReadyOnRefresh, startQueuedLoad, useRefreshQueue } from "./use-auto-refresh";

type HistoryView = PrefecturaHistoryLoadResult | { kind: "loading" };

export type RiverPrefecturaHistoryProps = {
  city: City;
  fetch?: FetchLike;
  now?: () => Date;
  timeoutMs?: number;
  refreshTick?: number;
};

export function RiverPrefecturaHistory(props: RiverPrefecturaHistoryProps): ReactElement | null {
  const allowlisted = isPrefecturaAllowlistedCity(props.city.slug);
  const fetchFn = props.fetch ?? browserFetch;
  const nowFn = props.now ?? defaultNow;
  const [days, setDays] = useState<PrefecturaHistoryDays>(PREFECTURA_HISTORY_DEFAULT_DAYS);
  const [view, setView] = useState<HistoryView>({ kind: "loading" });
  const { attempt, loadKind, beginLoad, finishLoad, cancelLoad } = useRefreshQueue({
    scopeKey: `${props.city.slug}:${days}`,
    refreshTick: allowlisted ? props.refreshTick : undefined,
  });

  useEffect(() => {
    if (!allowlisted) {
      cancelLoad();
      return;
    }
    if (loadKind === "initial") {
      setView({ kind: "loading" });
    }
    return startQueuedLoad({
      attempt,
      queue: { beginLoad, finishLoad, cancelLoad },
      run: (signal) =>
        runPrefecturaHistoryLoad({
          city: props.city,
          days,
          fetch: fetchFn,
          timeoutMs: props.timeoutMs,
          signal,
          onResult: (next) => setView((current) => keepReadyOnRefresh({ current, next, loadKind })),
        }),
    });
  }, [
    allowlisted,
    attempt,
    beginLoad,
    cancelLoad,
    days,
    fetchFn,
    finishLoad,
    loadKind,
    props.city,
    props.timeoutMs,
  ]);

  if (!allowlisted) {
    return null;
  }

  return (
    <section
      className="river-prefectura-history"
      aria-labelledby="prefectura-history-title"
      data-testid="river-prefectura-history"
    >
      <PrefecturaHistoryHeader days={days} onSelectDays={setDays} />
      <PrefecturaHistoryBody view={view} days={days} now={nowFn} />
    </section>
  );
}

function PrefecturaHistoryHeader({
  days,
  onSelectDays,
}: {
  days: PrefecturaHistoryDays;
  onSelectDays: (days: PrefecturaHistoryDays) => void;
}): ReactElement {
  return (
    <div className="prefectura-history-header">
      <h2 id="prefectura-history-title" className="river-prefectura-history-title">
        {PREFECTURA_HISTORY_TITLE}
      </h2>
      <div className="history-periods">
        {PREFECTURA_HISTORY_DAYS.map((option) => (
          <button
            key={option}
            type="button"
            className="history-period-button"
            aria-pressed={days === option}
            onClick={() => onSelectDays(option)}
          >
            {option} días
          </button>
        ))}
      </div>
    </div>
  );
}

function PrefecturaHistoryBody({
  view,
  days,
  now,
}: {
  view: HistoryView;
  days: PrefecturaHistoryDays;
  now: () => Date;
}): ReactElement | null {
  if (view.kind === "loading") {
    return <p className="prefectura-history-status">Cargando historial de Prefectura…</p>;
  }
  if (view.kind === "unavailable") {
    return <p className="prefectura-history-status">{PREFECTURA_HISTORY_UNAVAILABLE_TEXT}</p>;
  }
  if (view.kind !== "ready") {
    return null;
  }
  if (view.series.points.length < PREFECTURA_HISTORY_MIN_POINTS) {
    return <p className="prefectura-history-status">{PREFECTURA_HISTORY_TOO_FEW_TEXT}</p>;
  }
  return <ReadyPrefecturaHistory view={view} days={days} now={now} />;
}

function ReadyPrefecturaHistory({
  view,
  days,
  now,
}: {
  view: Extract<HistoryView, { kind: "ready" }>;
  days: PrefecturaHistoryDays;
  now: () => Date;
}): ReactElement {
  const latest = view.series.points[view.series.points.length - 1];
  const stale = latest ? isPrefecturaStale(latest.observedAt, now()) : false;
  const partial = partialRangeNotice(view.series.points, days, now());
  return (
    <>
      {stale && latest && (
        <p className="prefectura-history-stale">
          {`${PREFECTURA_STALE_LEAD} (${formatDayMonth(artCalendarDate(latest.observedAt))})`}
        </p>
      )}
      {partial === null ? null : (
        <p className="prefectura-history-partial" data-testid="prefectura-history-partial">
          {partial}
        </p>
      )}
      <PrefecturaHistoryChart series={view.series} days={days} now={now} />
    </>
  );
}

function partialRangeNotice(
  points: readonly PrefecturaHistoryPoint[],
  days: PrefecturaHistoryDays,
  now: Date,
): string | null {
  const earliest = points[0];
  if (earliest === undefined) {
    return null;
  }
  const windowStart = artCalendarDate(new Date(now.getTime() - days * MS_PER_DAY));
  const firstDay = artCalendarDate(earliest.observedAt);
  if (firstDay <= windowStart) {
    return null;
  }
  return `${PREFECTURA_HISTORY_PARTIAL_LEAD} ${formatDayMonth(firstDay)}`;
}
