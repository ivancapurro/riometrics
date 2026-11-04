"use client";

import { useEffect, useState } from "react";

import { browserFetch, defaultNow } from "../lib/browser-defaults";
import { runRiverLoad } from "../lib/load-river-page";
import { loadingPageView } from "../lib/river-page-view";
import type { City, FetchLike, RiverPageView } from "../lib/types";
import { RiverStatusPage } from "./river-status-page";

type RiverLiveProps = {
  city: City;
  fetch?: FetchLike;
  now?: () => Date;
  warn?: (message: string) => void;
};

type RiverBindings = {
  city: City;
  attempt: number;
  fetch: FetchLike;
  now: () => Date;
  warn: (message: string) => void;
  setView: (view: RiverPageView) => void;
};

export function RiverLive(props: RiverLiveProps) {
  const bindings = {
    city: props.city,
    fetch: props.fetch ?? browserFetch,
    now: props.now ?? defaultNow,
    warn: props.warn ?? defaultWarn,
  };
  const { view, retry } = useRiverAttempt(bindings);
  return <RiverStatusPage view={view} onRetry={retry} />;
}

function useRiverAttempt(bindings: Omit<RiverBindings, "attempt" | "setView">): {
  view: RiverPageView;
  retry: () => void;
} {
  const [attempt, setAttempt] = useState(0);
  const [view, setView] = useState<RiverPageView>(loadingPageView());
  useRiverLoad({ ...bindings, attempt, setView });
  return { view, retry: () => startRetry(setView, setAttempt) };
}

function useRiverLoad(bindings: RiverBindings): void {
  const { attempt, city, fetch, now, warn, setView } = bindings;
  useEffect(() => {
    const controller = new AbortController();
    // A city change must not keep the previous city's reading under the new title.
    setView(loadingPageView());
    // React effects cannot be async. runRiverLoad settles every rejection itself.
    void runRiverLoad({
      city,
      fetch,
      now,
      warn,
      signal: controller.signal,
      onView: setView,
    });
    return () => {
      controller.abort(attempt);
    };
  }, [attempt, city, fetch, now, warn, setView]);
}

function startRetry(
  setView: (view: RiverPageView) => void,
  setAttempt: (update: (current: number) => number) => void,
): void {
  setView(loadingPageView());
  setAttempt((current) => current + 1);
}

function defaultWarn(message: string): void {
  console.warn(message);
}
