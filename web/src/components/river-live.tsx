"use client";

import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";

import { browserFetch, defaultLastReadings, defaultNow } from "../lib/browser-defaults";
import { RIVER_REFRESH_INTERVAL_MS } from "../lib/constants";
import type { LastReadingStore } from "../lib/last-reading";
import { runRiverLoad } from "../lib/load-river-page";
import type { PastDayPresentation } from "../lib/past-day";
import type { PrefecturaReading } from "../lib/prefectura";
import { resolvePrimaryRiverView } from "../lib/primary-reading";
import { loadingPageView } from "../lib/river-page-view";
import type { City, FetchLike, RiverPageView } from "../lib/types";
import { RiverStatusPage } from "./river-status-page";
import type { PrefecturaPanel } from "./use-prefectura-load";

type RiverLiveProps = {
  city: City;
  initialView?: RiverPageView;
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
  fetch: FetchLike;
  now: () => Date;
  warn: (message: string) => void;
  lastReadings: LastReadingStore;
  setView: (view: RiverPageView) => void;
  beginLoad: () => void;
  finishLoad: () => void;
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
  const { view, retry } = useRiverAttempt(bindings);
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
  bindings: Omit<RiverBindings, "attempt" | "setView" | "beginLoad" | "finishLoad">,
): {
  view: RiverPageView;
  retry: () => void;
} {
  const [attempt, setAttempt] = useState(0);
  const [view, setView] = useState<RiverPageView>(() => bindings.initialView ?? loadingPageView());
  const refresh = useRiverRefresh(setAttempt);
  useRiverLoad({ ...bindings, attempt, setView, ...refresh });
  useRiverAutoRefresh(refresh.requestRefresh);
  return { view, retry: () => startRetry(setView, setAttempt) };
}

function useRiverLoad(bindings: RiverBindings): void {
  const {
    attempt,
    city,
    initialView,
    fetch,
    now,
    warn,
    lastReadings,
    setView,
    beginLoad,
    finishLoad,
  } = bindings;
  useEffect(() => {
    const controller = new AbortController();
    beginLoad();
    if (initialView === undefined) {
      // A city change without a server snapshot must not keep the previous city's reading.
      setView(loadingPageView());
    }
    // React effects cannot be async. runRiverLoad settles every rejection itself.
    void runRiverLoad({
      city,
      fetch,
      now,
      warn,
      lastReadings,
      signal: controller.signal,
      onView: setView,
    }).finally(() => {
      if (!controller.signal.aborted) {
        finishLoad();
      }
    });
    return () => {
      controller.abort(attempt);
    };
  }, [attempt, beginLoad, city, fetch, finishLoad, initialView, lastReadings, now, setView, warn]);
}

function startRetry(
  setView: (view: RiverPageView) => void,
  setAttempt: (update: (current: number) => number) => void,
): void {
  setView(loadingPageView());
  setAttempt((current) => current + 1);
}

type LoadRefreshControls = {
  beginLoad: () => void;
  finishLoad: () => void;
  requestRefresh: () => void;
};

function useRiverRefresh(
  setAttempt: (update: (current: number) => number) => void,
): LoadRefreshControls {
  const inFlightRef = useRef(false);
  const scheduledRef = useRef(false);
  const pendingRef = useRef(false);

  const beginLoad = useCallback(() => {
    scheduledRef.current = false;
    inFlightRef.current = true;
  }, []);

  const finishLoad = useCallback(() => {
    inFlightRef.current = false;
    if (!pendingRef.current) {
      return;
    }
    pendingRef.current = false;
    scheduledRef.current = true;
    setAttempt((current) => current + 1);
  }, [setAttempt]);

  const requestRefresh = useCallback(() => {
    if (scheduledRef.current) {
      return;
    }
    if (inFlightRef.current) {
      pendingRef.current = true;
      return;
    }
    scheduledRef.current = true;
    setAttempt((current) => current + 1);
  }, [setAttempt]);

  return { beginLoad, finishLoad, requestRefresh };
}

function useRiverAutoRefresh(requestRefresh: () => void): void {
  useEffect(() => {
    const handleVisibilityChange = (): void => {
      if (document.visibilityState === "visible") {
        requestRefresh();
      }
    };
    const intervalId = window.setInterval(requestRefresh, RIVER_REFRESH_INTERVAL_MS);
    window.addEventListener("focus", requestRefresh);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", requestRefresh);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [requestRefresh]);
}

function defaultWarn(message: string): void {
  console.warn(message);
}
