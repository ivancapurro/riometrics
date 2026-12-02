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
};

function initialPanel(citySlug: string): PrefecturaPanel {
  return isPrefecturaAllowlistedCity(citySlug) ? { kind: "loading" } : { kind: "none" };
}

export function usePrefecturaLoad(input: UsePrefecturaLoadInput): PrefecturaPanel {
  const { city, timeoutMs } = input;
  const fetch = input.fetch ?? browserFetch;
  const now = input.now ?? defaultNow;
  const [state, setState] = useState<PrefecturaState>(() => ({
    citySlug: city.slug,
    panel: initialPanel(city.slug),
  }));

  useEffect(() => {
    const initial = initialPanel(city.slug);
    setState({ citySlug: city.slug, panel: initial });
    if (initial.kind === "none") {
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
        setState({ citySlug: city.slug, panel });
      },
    });
    return () => {
      controller.abort();
    };
  }, [city, fetch, now, timeoutMs]);

  return state.citySlug === city.slug ? state.panel : initialPanel(city.slug);
}
