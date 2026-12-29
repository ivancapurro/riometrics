"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { currentReadingOf } from "../lib/current-reading";
import type { CitySnapshot } from "../lib/load-city-snapshot";
import { loadingPageView } from "../lib/river-page-view";
import type { City, FetchLike, ForecastRun, RiverPageView } from "../lib/types";
import {
  paraguayStationsFor,
  type UpstreamGaugeReading,
  upstreamStationsFor,
} from "../lib/upstream-stations";
import { PastDayHeight } from "./past-day-height";
import { RiverComparison } from "./river-comparison";
import { RiverForecast } from "./river-forecast";
import { RiverHistory } from "./river-history";
import { RiverLive } from "./river-live";
import { RiverPrefectura } from "./river-prefectura";
import { RiverPrefecturaHistory } from "./river-prefectura-history";
import { RiverStationsMap } from "./river-stations-map";
import { UpstreamStrip } from "./upstream-strip";
import { useAppliedPastDay } from "./use-applied-past-day";
import { useAutoRefreshTick } from "./use-auto-refresh";
import { useCurrentReading } from "./use-current-reading";
import { type PrefecturaPanel, usePrefecturaLoad } from "./use-prefectura-load";
import { useWebMcpTools } from "./use-webmcp-tools";

export type RiverBoardProps = {
  city: City;
  snapshot?: CitySnapshot;
  fetch?: FetchLike;
  now?: () => Date;
  onDayChange?: (day: string | null) => void;
  onUpstreamStrip?: (shown: boolean) => void;
  warn?: (message: string) => void;
  timeoutMs?: number;
};

export function RiverBoard(props: RiverBoardProps) {
  const [forecast, setForecast] = useState<ForecastRun | null>(null);
  const refreshTick = useAutoRefreshTick();
  const applied = useAppliedPastDay();
  useReportedDay(applied.selection.day, props.onDayChange);
  const prefectura = usePrefecturaLoad({
    city: props.city,
    fetch: props.fetch,
    now: props.now,
    timeoutMs: props.timeoutMs,
    initial: props.snapshot?.prefectura,
    refreshTick,
  });
  const { current, onCurrentReading } = useCurrentReading(initialCurrentReading(props.snapshot));
  const onView = usePageTools(props, prefectura);
  const gauges = gaugesOf(prefectura);
  const stations = upstreamStationsFor(props.city.slug, gauges);
  useReportedStrip(stations.length > 0, props.onUpstreamStrip);
  return (
    <>
      <div className="river-columns">
        <RiverLive
          city={props.city}
          initialView={props.snapshot?.view}
          fetch={props.fetch}
          now={props.now}
          warn={props.warn}
          prefectura={prefectura}
          past={applied.shown}
          onReturnToday={applied.onReturnToday}
          onCurrentReading={onCurrentReading}
          onView={onView}
          refreshTick={refreshTick}
        >
          <RiverPrefectura panel={prefectura} />
        </RiverLive>
        <UpstreamStrip
          stations={stations}
          paraguayStations={paraguayStationsFor(props.city.slug, gauges)}
        />
        <div className="river-flow">
          <RiverHistory
            city={props.city}
            day={applied.selection.day}
            fetch={props.fetch}
            now={props.now}
            timeoutMs={props.timeoutMs}
            forecast={forecast}
            current={current}
            refreshTick={refreshTick}
          />
        </div>
        <div className="river-follow">
          <PastDayHeight
            city={props.city}
            fetch={props.fetch}
            now={props.now}
            timeoutMs={props.timeoutMs}
            selection={applied.selection}
            onPresentation={applied.onPresentation}
            refreshTick={refreshTick}
          />
          <RiverPrefecturaHistory
            city={props.city}
            fetch={props.fetch}
            now={props.now}
            timeoutMs={props.timeoutMs}
            refreshTick={refreshTick}
          />
        </div>
        <RiverForecast
          city={props.city}
          fetch={props.fetch}
          now={props.now}
          timeoutMs={props.timeoutMs}
          onRun={setForecast}
          refreshTick={refreshTick}
        />
      </div>
      <RiverStationsMap
        city={props.city}
        current={current}
        fetch={props.fetch}
        now={props.now}
        timeoutMs={props.timeoutMs}
        refreshTick={refreshTick}
      />
      <RiverComparison
        city={props.city}
        day={applied.selection.day}
        current={current}
        fetch={props.fetch}
        now={props.now}
        timeoutMs={props.timeoutMs}
        refreshTick={refreshTick}
      />
    </>
  );
}

/** A ref, not state: the agent reads the view when it asks, and the page does not render again. */
function usePageTools(
  props: RiverBoardProps,
  prefectura: PrefecturaPanel,
): (view: RiverPageView) => void {
  const view = useRef<RiverPageView>(props.snapshot?.view ?? loadingPageView());
  useWebMcpTools({
    readPage: () => ({ city: props.city, view: view.current, prefectura }),
    fetch: props.fetch,
    now: props.now,
    timeoutMs: props.timeoutMs,
  });
  return useCallback((next: RiverPageView) => {
    view.current = next;
  }, []);
}

function initialCurrentReading(snapshot: CitySnapshot | undefined) {
  return snapshot === undefined ? undefined : currentReadingOf(snapshot.view);
}

function gaugesOf(panel: PrefecturaPanel): Readonly<Record<string, UpstreamGaugeReading>> {
  switch (panel.kind) {
    case "loading":
    case "none":
      return {};
    case "ready":
    case "unavailable":
      return panel.gauges ?? {};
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

function useReportedStrip(shown: boolean, onChange?: (shown: boolean) => void): void {
  useEffect(() => {
    onChange?.(shown);
  }, [shown, onChange]);
  useEffect(() => () => onChange?.(false), [onChange]);
}
