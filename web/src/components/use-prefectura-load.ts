"use client";

import { useEffect, useState } from "react";

import { browserFetch, defaultNow } from "../lib/browser-defaults";
import { type PrefecturaLoadResult, runPrefecturaLoad } from "../lib/load-prefectura";
import { isPrefecturaAllowlistedCity } from "../lib/prefectura";
import type { City, FetchLike } from "../lib/types";
import { type LoadKind, startQueuedLoad, useRefreshQueue } from "./use-auto-refresh";

export type PrefecturaPanel = PrefecturaLoadResult | { kind: "loading" };

type PrefecturaState = {
  citySlug: string;
  panel: PrefecturaPanel;
};

type PrefecturaResolutionInput = {
  current: PrefecturaState;
  citySlug: string;
  next: PrefecturaLoadResult;
  seed: PrefecturaPanel;
  loadKind: LoadKind;
};

export type UsePrefecturaLoadInput = {
  city: City;
  fetch?: FetchLike;
  now?: () => Date;
  timeoutMs?: number;
  initial?: PrefecturaLoadResult;
  refreshTick?: number;
};

function keepsPreviousPanel(previous: PrefecturaPanel, next: PrefecturaLoadResult): boolean {
  if (next.kind !== "unavailable" || next.gauges !== undefined) {
    return false;
  }
  switch (previous.kind) {
    case "ready":
      return true;
    case "unavailable":
      return previous.gauges !== undefined;
    case "loading":
    case "none":
      return false;
    default: {
      const exhaustive: never = previous;
      return exhaustive;
    }
  }
}

function resolvePrefecturaState(input: PrefecturaResolutionInput): PrefecturaState {
  const { current, citySlug, next, seed, loadKind } = input;
  const basePanel =
    loadKind === "initial" ? seed : current.citySlug === citySlug ? current.panel : seed;
  if (keepsPreviousPanel(basePanel, next)) {
    if (loadKind === "refresh" && current.citySlug === citySlug) {
      return current;
    }
    return { citySlug, panel: seed };
  }
  return { citySlug, panel: next };
}

function initialPanel(citySlug: string, initial?: PrefecturaLoadResult): PrefecturaPanel {
  if (!isPrefecturaAllowlistedCity(citySlug)) {
    return { kind: "none" };
  }
  if (initial !== undefined) {
    return initial;
  }
  return { kind: "loading" };
}

export function usePrefecturaLoad(input: UsePrefecturaLoadInput): PrefecturaPanel {
  const { city, timeoutMs, initial, refreshTick } = input;
  const allowlisted = isPrefecturaAllowlistedCity(city.slug);
  const fetch = input.fetch ?? browserFetch;
  const now = input.now ?? defaultNow;
  const [state, setState] = useState<PrefecturaState>(() => ({
    citySlug: city.slug,
    panel: initialPanel(city.slug, initial),
  }));
  const { attempt, loadKind, beginLoad, finishLoad, cancelLoad } = useRefreshQueue({
    scopeKey: city.slug,
    refreshTick: allowlisted ? refreshTick : undefined,
  });

  useEffect(() => {
    const seed = initialPanel(city.slug, initial);
    if (loadKind === "initial") {
      setState({ citySlug: city.slug, panel: seed });
    }
    if (!allowlisted) {
      cancelLoad();
      return;
    }
    return startQueuedLoad({
      attempt,
      queue: { beginLoad, finishLoad, cancelLoad },
      run: (signal) =>
        runPrefecturaLoad({
          city,
          fetch,
          now,
          timeoutMs,
          signal,
          onView: (next) => {
            setState((current) =>
              resolvePrefecturaState({ current, citySlug: city.slug, next, seed, loadKind }),
            );
          },
        }),
    });
  }, [
    allowlisted,
    attempt,
    beginLoad,
    cancelLoad,
    city,
    fetch,
    finishLoad,
    initial,
    loadKind,
    now,
    timeoutMs,
  ]);

  return state.citySlug === city.slug ? state.panel : initialPanel(city.slug, initial);
}
