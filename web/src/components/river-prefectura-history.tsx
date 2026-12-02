"use client";

import { type ReactElement, useEffect, useState } from "react";
import { artCalendarDate } from "../lib/art-time";
import { browserFetch, defaultNow } from "../lib/browser-defaults";
import { formatDayMonth } from "../lib/calendar-date";
import {
  PREFECTURA_HISTORY_DAYS,
  PREFECTURA_HISTORY_DEFAULT_DAYS,
  PREFECTURA_HISTORY_MIN_POINTS,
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
import type { City, FetchLike } from "../lib/types";
import { PrefecturaHistoryChart } from "./prefectura-history-chart";

type HistoryView = PrefecturaHistoryLoadResult | { kind: "loading" };

export type RiverPrefecturaHistoryProps = {
  city: City;
  fetch?: FetchLike;
  now?: () => Date;
  timeoutMs?: number;
};

export function RiverPrefecturaHistory(props: RiverPrefecturaHistoryProps): ReactElement | null {
  const allowlisted = isPrefecturaAllowlistedCity(props.city.slug);
  const fetchFn = props.fetch ?? browserFetch;
  const nowFn = props.now ?? defaultNow;
  const [days, setDays] = useState<PrefecturaHistoryDays>(PREFECTURA_HISTORY_DEFAULT_DAYS);
  const [view, setView] = useState<HistoryView>({ kind: "loading" });

  useEffect(() => {
    if (!allowlisted) {
      return;
    }
    const controller = new AbortController();
    setView({ kind: "loading" });
    void runPrefecturaHistoryLoad({
      city: props.city,
      days,
      fetch: fetchFn,
      timeoutMs: props.timeoutMs,
      signal: controller.signal,
      onResult: setView,
    });
    return () => {
      controller.abort();
    };
  }, [allowlisted, props.city, days, fetchFn, props.timeoutMs]);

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
  return (
    <>
      {stale && latest && (
        <p className="prefectura-history-stale">
          {`${PREFECTURA_STALE_LEAD} (${formatDayMonth(artCalendarDate(latest.observedAt))})`}
        </p>
      )}
      <PrefecturaHistoryChart series={view.series} days={days} now={now} />
    </>
  );
}
