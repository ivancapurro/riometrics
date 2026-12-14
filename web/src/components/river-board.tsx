"use client";

import { useEffect, useState } from "react";

import { upstreamGaugeOf } from "../lib/cities";
import type { EnsoCardView } from "../lib/enso-copy";
import type { CitySnapshot } from "../lib/load-city-snapshot";
import type { City, FetchLike, ForecastRun } from "../lib/types";
import { upstreamStationsFor } from "../lib/upstream-stations";
import { EnsoCard } from "./enso-card";
import { PastDayHeight } from "./past-day-height";
import { RiverComparison } from "./river-comparison";
import { RiverForecast } from "./river-forecast";
import { RiverHistory } from "./river-history";
import { RiverLive } from "./river-live";
import { RiverPrefectura } from "./river-prefectura";
import { RiverPrefecturaHistory } from "./river-prefectura-history";
import { RiverStationsMap } from "./river-stations-map";
import { RiverUpstream } from "./river-upstream";
import { useAppliedPastDay } from "./use-applied-past-day";
import { type PrefecturaPanel, usePrefecturaLoad } from "./use-prefectura-load";

export type RiverBoardProps = {
  city: City;
  snapshot?: CitySnapshot;
  enso?: EnsoCardView | null;
  fetch?: FetchLike;
  now?: () => Date;
  onDayChange?: (day: string | null) => void;
  warn?: (message: string) => void;
  timeoutMs?: number;
};

export function RiverBoard(props: RiverBoardProps) {
  const [forecast, setForecast] = useState<ForecastRun | null>(null);
  const applied = useAppliedPastDay();
  useReportedDay(applied.selection.day, props.onDayChange);
  const prefectura = usePrefecturaLoad({
    city: props.city,
    fetch: props.fetch,
    now: props.now,
    timeoutMs: props.timeoutMs,
    initial: props.snapshot?.prefectura,
  });
  const stations = upstreamOf(prefectura, props.city.slug);
  const historyStations = upstreamGaugeOf(props.city) === null ? stations : [];
  return (
    <>
      <div className="river-stack">
        <RiverLive
          city={props.city}
          initialView={props.snapshot?.view}
          fetch={props.fetch}
          now={props.now}
          warn={props.warn}
          prefectura={prefectura}
          past={applied.shown}
          onReturnToday={applied.onReturnToday}
        >
          <RiverPrefectura panel={prefectura} />
        </RiverLive>
        <PastDayHeight
          city={props.city}
          fetch={props.fetch}
          now={props.now}
          timeoutMs={props.timeoutMs}
          selection={applied.selection}
          onPresentation={applied.onPresentation}
        />
        <EnsoCard card={props.enso ?? null} />
        <RiverUpstream
          city={props.city}
          stations={stations}
          fetch={props.fetch}
          now={props.now}
          timeoutMs={props.timeoutMs}
        />
      </div>
      <div className="river-side">
        <RiverHistory
          city={props.city}
          day={applied.selection.day}
          fetch={props.fetch}
          now={props.now}
          timeoutMs={props.timeoutMs}
          forecast={forecast}
          upstream={historyStations}
        />
        <RiverPrefecturaHistory
          city={props.city}
          fetch={props.fetch}
          now={props.now}
          timeoutMs={props.timeoutMs}
        />
        <RiverForecast
          city={props.city}
          fetch={props.fetch}
          now={props.now}
          timeoutMs={props.timeoutMs}
          onRun={setForecast}
        />
      </div>
      <RiverStationsMap
        city={props.city}
        fetch={props.fetch}
        now={props.now}
        timeoutMs={props.timeoutMs}
      />
      <RiverComparison
        city={props.city}
        day={applied.selection.day}
        fetch={props.fetch}
        now={props.now}
        timeoutMs={props.timeoutMs}
      />
    </>
  );
}

function upstreamOf(panel: PrefecturaPanel, citySlug: string) {
  switch (panel.kind) {
    case "loading":
    case "none":
      return [];
    case "ready":
    case "unavailable":
      return panel.gauges === undefined ? [] : upstreamStationsFor(citySlug, panel.gauges);
    default: {
      const exhaustive: never = panel;
      return exhaustive;
    }
  }
}

function useReportedDay(day: string | null, onDayChange?: (day: string | null) => void): void {
  useEffect(() => {
    onDayChange?.(day);
  }, [day, onDayChange]);
  useEffect(() => () => onDayChange?.(null), [onDayChange]);
}
