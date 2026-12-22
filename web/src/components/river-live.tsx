"use client";

import { type Dispatch, type ReactNode, type SetStateAction, useEffect, useState } from "react";

import { browserFetch, defaultLastReadings, defaultNow } from "../lib/browser-defaults";
import { type CurrentReadingState, currentReadingOf } from "../lib/current-reading";
import type { LastReadingStore } from "../lib/last-reading";
import { runRiverLoad } from "../lib/load-river-page";
import type { PastDayPresentation } from "../lib/past-day";
import type { PrefecturaReading } from "../lib/prefectura";
import { resolvePrimaryRiverView } from "../lib/primary-reading";
import { loadingPageView } from "../lib/river-page-view";
import type { City, FetchLike, RiverPageView } from "../lib/types";
import { RiverStatusPage } from "./river-status-page";
import {
  type LoadKind,
  type QueuedLoadStarter,
  useAutoRefreshTrigger,
  useRefreshQueue,
} from "./use-auto-refresh";
import type { PrefecturaPanel } from "./use-prefectura-load";

type RiverViewState = {
  citySlug: string;
  view: RiverPageView;
};

type RiverLiveProps = {
  city: City;
  initialView?: RiverPageView;
  refreshTick?: number;
  fetch?: FetchLike;
  now?: () => Date;
  warn?: (message: string) => void;
  lastReadings?: LastReadingStore;
  prefectura?: PrefecturaPanel;
  past?: PastDayPresentation | null;
  onReturnToday?: () => void;
  onCurrentReading?: (current: CurrentReadingState) => void;
  onView?: (view: RiverPageView) => void;
  children?: ReactNode;
};

type RiverBindings = {
  city: City;
  initialView?: RiverPageView;
  loadKind: LoadKind;
  fetch: FetchLike;
  now: () => Date;
  warn: (message: string) => void;
  lastReadings: LastReadingStore;
  setState: Dispatch<SetStateAction<RiverViewState>>;
  startLoad: QueuedLoadStarter;
};

export function RiverLive(props: RiverLiveProps) {
  const bindings = {
    city: props.city,
    initialView: props.initialView,
    fetch: props.fetch ?? browserFetch,
    now: props.now ?? defaultNow,
    warn: props.warn ?? defaultWarn,
    lastReadings: props.lastReadings ?? defaultLastReadings,
  };
  const { view, retry } = useRiverAttempt({ ...bindings, refreshTick: props.refreshTick });
  const resolvedView = resolvePrimaryRiverView({
    inaView: view,
    prefectura: prefecturaReadingOf(props.prefectura),
    city: props.city,
    now: bindings.now(),
  });
  useReportedReading(resolvedView, props.onCurrentReading);
  useReportedView(resolvedView, props.onView);
  return (
    <RiverStatusPage
      view={resolvedView}
      onRetry={retry}
      past={props.past}
      onReturnToday={props.onReturnToday}
    >
      {props.children}
    </RiverStatusPage>
  );
}

function useReportedReading(
  view: RiverPageView,
  onCurrentReading?: (current: CurrentReadingState) => void,
): void {
  useEffect(() => {
    onCurrentReading?.(currentReadingOf(view));
  }, [view, onCurrentReading]);
}

function useReportedView(view: RiverPageView, onView?: (view: RiverPageView) => void): void {
  useEffect(() => {
    onView?.(view);
  }, [view, onView]);
}

function prefecturaReadingOf(panel: PrefecturaPanel | undefined): PrefecturaReading | null {
  return panel?.kind === "ready" ? panel.reading : null;
}

function useRiverAttempt(
  bindings: Omit<RiverBindings, "loadKind" | "setState" | "startLoad"> & { refreshTick?: number },
): {
  view: RiverPageView;
  retry: () => void;
} {
  const [state, setState] = useState<RiverViewState>(() => ({
    citySlug: bindings.city.slug,
    view: bindings.initialView ?? loadingPageView(),
  }));
  const queue = useRefreshQueue({
    scopeKey: bindings.city.slug,
    refreshTick: bindings.refreshTick,
  });
  useAutoRefreshTrigger(bindings.refreshTick === undefined ? queue.requestRefresh : null);
  useRiverLoad({
    city: bindings.city,
    initialView: bindings.initialView,
    fetch: bindings.fetch,
    now: bindings.now,
    warn: bindings.warn,
    lastReadings: bindings.lastReadings,
    loadKind: queue.loadKind,
    setState,
    startLoad: queue.startLoad,
  });
  const view =
    state.citySlug === bindings.city.slug
      ? state.view
      : (bindings.initialView ?? loadingPageView());
  return {
    view,
    retry: () =>
      startRetry({
        citySlug: bindings.city.slug,
        setState,
        requestRetry: queue.requestRetry,
      }),
  };
}

function isFallbackRefreshResult(next: RiverPageView): boolean {
  return next.kind === "unavailable" || (next.kind === "reading" && next.notice !== null);
}

function nextRiverView(input: {
  current: RiverPageView;
  next: RiverPageView;
  loadKind: LoadKind;
}): RiverPageView {
  if (input.loadKind !== "refresh" || input.current.kind !== "reading") {
    return input.next;
  }
  if (input.current.notice === null && isFallbackRefreshResult(input.next)) {
    return input.current;
  }
  if (input.next.kind === "unavailable") {
    return input.current;
  }
  return input.next;
}

function useRiverLoad(bindings: RiverBindings): void {
  const { city, fetch, initialView, lastReadings, loadKind, now, setState, startLoad, warn } =
    bindings;
  useEffect(() => {
    if (loadKind === "initial") {
      // A city change must replace the previous city's reading with the new snapshot or loading.
      setState((current) => {
        if (current.citySlug === city.slug && initialView !== undefined) {
          return current;
        }
        return { citySlug: city.slug, view: initialView ?? loadingPageView() };
      });
    }
    return startLoad((signal) =>
      runRiverLoad({
        city,
        fetch,
        now,
        warn,
        lastReadings,
        signal,
        onView: (next) =>
          setState((current) => {
            if (current.citySlug !== city.slug) {
              return { citySlug: city.slug, view: next };
            }
            const nextView = nextRiverView({ current: current.view, next, loadKind });
            return nextView === current.view ? current : { citySlug: city.slug, view: nextView };
          }),
      }),
    );
  }, [city, fetch, initialView, lastReadings, loadKind, now, setState, startLoad, warn]);
}

function startRetry(input: {
  citySlug: string;
  setState: Dispatch<SetStateAction<RiverViewState>>;
  requestRetry: () => void;
}): void {
  input.setState({ citySlug: input.citySlug, view: loadingPageView() });
  input.requestRetry();
}

function defaultWarn(message: string): void {
  console.warn(message);
}
