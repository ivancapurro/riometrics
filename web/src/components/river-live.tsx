"use client";

import { type ReactNode, useEffect, useState } from "react";

import { browserFetch, defaultLastReadings, defaultNow } from "../lib/browser-defaults";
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
  startQueuedLoad,
  useAutoRefreshTrigger,
  useRefreshQueue,
} from "./use-auto-refresh";
import type { PrefecturaPanel } from "./use-prefectura-load";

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
  children?: ReactNode;
};

type RiverBindings = {
  city: City;
  initialView?: RiverPageView;
  attempt: number;
  loadKind: LoadKind;
  fetch: FetchLike;
  now: () => Date;
  warn: (message: string) => void;
  lastReadings: LastReadingStore;
  setView: (update: RiverPageView | ((current: RiverPageView) => RiverPageView)) => void;
  beginLoad: () => void;
  finishLoad: () => void;
  cancelLoad: () => void;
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

function prefecturaReadingOf(panel: PrefecturaPanel | undefined): PrefecturaReading | null {
  return panel?.kind === "ready" ? panel.reading : null;
}

function useRiverAttempt(
  bindings: Omit<
    RiverBindings,
    "attempt" | "loadKind" | "setView" | "beginLoad" | "finishLoad" | "cancelLoad"
  > & { refreshTick?: number },
): {
  view: RiverPageView;
  retry: () => void;
} {
  const [view, setView] = useState<RiverPageView>(() => bindings.initialView ?? loadingPageView());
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
    attempt: queue.attempt,
    loadKind: queue.loadKind,
    setView,
    beginLoad: queue.beginLoad,
    finishLoad: queue.finishLoad,
    cancelLoad: queue.cancelLoad,
  });
  return { view, retry: () => startRetry(setView, queue.requestRetry) };
}

function nextRiverView(input: {
  current: RiverPageView;
  next: RiverPageView;
  loadKind: LoadKind;
}): RiverPageView {
  if (
    input.loadKind === "refresh" &&
    input.next.kind === "unavailable" &&
    input.current.kind === "reading"
  ) {
    return input.current;
  }
  return input.next;
}

function useRiverLoad(bindings: RiverBindings): void {
  const {
    attempt,
    beginLoad,
    cancelLoad,
    city,
    fetch,
    finishLoad,
    initialView,
    lastReadings,
    loadKind,
    now,
    setView,
    warn,
  } = bindings;
  useEffect(() => {
    if (loadKind === "initial" && initialView === undefined) {
      // A city change without a server snapshot must not keep the previous city's reading.
      setView(loadingPageView());
    }
    return startQueuedLoad({
      attempt,
      queue: { beginLoad, finishLoad, cancelLoad },
      run: (signal) =>
        runRiverLoad({
          city,
          fetch,
          now,
          warn,
          lastReadings,
          signal,
          onView: (next) => setView((current) => nextRiverView({ current, next, loadKind })),
        }),
    });
  }, [
    attempt,
    beginLoad,
    cancelLoad,
    city,
    fetch,
    finishLoad,
    initialView,
    lastReadings,
    loadKind,
    now,
    setView,
    warn,
  ]);
}

function startRetry(setView: (view: RiverPageView) => void, requestRetry: () => void): void {
  setView(loadingPageView());
  requestRetry();
}

function defaultWarn(message: string): void {
  console.warn(message);
}
