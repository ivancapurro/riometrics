"use client";

import { useEffect, useState } from "react";

import { browserFetch, defaultNow } from "../lib/browser-defaults";
import { type PrefecturaLoadResult, runPrefecturaLoad } from "../lib/load-prefectura";
import { isPrefecturaAllowlistedCity } from "../lib/prefectura";
import type { City, FetchLike } from "../lib/types";

export type PrefecturaPanel = PrefecturaLoadResult | { kind: "loading" };

type PrefecturaState = {
  citySlug: string;
  panel: PrefecturaPanel;
};

export type UsePrefecturaLoadInput = {
  city: City;
  fetch?: FetchLike;
  now?: () => Date;
  timeoutMs?: number;
  initial?: PrefecturaLoadResult;
};

function keepsServerPanel(seed: PrefecturaPanel, next: PrefecturaLoadResult): boolean {
  if (next.kind !== "unavailable" || next.gauges !== undefined) {
    return false;
  }
  switch (seed.kind) {
    case "ready":
      return true;
    case "unavailable":
      return seed.gauges !== undefined;
    case "loading":
    case "none":
      return false;
    default: {
      const exhaustive: never = seed;
      return exhaustive;
    }
  }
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
  const { city, timeoutMs, initial } = input;
  const fetch = input.fetch ?? browserFetch;
  const now = input.now ?? defaultNow;
  const [state, setState] = useState<PrefecturaState>(() => ({
    citySlug: city.slug,
    panel: initialPanel(city.slug, initial),
  }));

  useEffect(() => {
    const seed = initialPanel(city.slug, initial);
    setState({ citySlug: city.slug, panel: seed });
    if (!isPrefecturaAllowlistedCity(city.slug)) {
      return;
    }
    const controller = new AbortController();
    // React effects cannot be async. runPrefecturaLoad settles every rejection itself.
    void runPrefecturaLoad({
      city,
      fetch,
      now,
      timeoutMs,
      signal: controller.signal,
      onView: (panel) => {
        if (keepsServerPanel(seed, panel)) {
          // A failed browser refresh has no gauges. A parsed payload replaces the seed.
          return;
        }
        setState({ citySlug: city.slug, panel });
      },
    });
    return () => {
      controller.abort();
    };
  }, [city, fetch, initial, now, timeoutMs]);

  return state.citySlug === city.slug ? state.panel : initialPanel(city.slug, initial);
}
