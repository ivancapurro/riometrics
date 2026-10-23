"use client";

import { useEffect, useState } from "react";

import { runRiverLoad } from "../lib/load-river-page";
import { loadingPageView } from "../lib/river-page-view";
import type { FetchLike, RiverPageView } from "../lib/types";
import { RiverStatusPage } from "./river-status-page";

type RiverLiveProps = {
  fetch?: FetchLike;
  now?: () => Date;
  warn?: (message: string) => void;
};

type RiverBindings = {
  attempt: number;
  fetch: FetchLike;
  now: () => Date;
  warn: (message: string) => void;
  setView: (view: RiverPageView) => void;
};

export function RiverLive(props: RiverLiveProps) {
  const bindings = {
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
  const { attempt, fetch, now, warn, setView } = bindings;
  useEffect(() => {
    const controller = new AbortController();
    // React effects cannot be async. runRiverLoad settles every rejection itself.
    void runRiverLoad({
      fetch,
      now,
      warn,
      signal: controller.signal,
      onView: setView,
    });
    return () => {
      controller.abort(attempt);
    };
  }, [attempt, fetch, now, warn, setView]);
}

function startRetry(
  setView: (view: RiverPageView) => void,
  setAttempt: (update: (current: number) => number) => void,
): void {
  setView(loadingPageView());
  setAttempt((current) => current + 1);
}

async function browserFetch(input: string, init: RequestInit): Promise<Response> {
  return await globalThis.fetch(input, init);
}

function defaultNow(): Date {
  return new Date();
}

function defaultWarn(message: string): void {
  console.warn(message);
}
