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
  initialLine?: string | null;
};

function initialPanel(citySlug: string, initialLine?: string | null): PrefecturaPanel {
  if (!isPrefecturaAllowlistedCity(citySlug)) {
    return { kind: "none" };
  }
  if (initialLine !== undefined && initialLine !== null) {
    // Server snapshot carries only the formatted line without a reading object.
    return { kind: "unavailable", line: initialLine };
  }
  return { kind: "loading" };
}

export function usePrefecturaLoad(input: UsePrefecturaLoadInput): PrefecturaPanel {
  const { city, timeoutMs, initialLine } = input;
  const fetch = input.fetch ?? browserFetch;
  const now = input.now ?? defaultNow;
  const [state, setState] = useState<PrefecturaState>(() => ({
    citySlug: city.slug,
    panel: initialPanel(city.slug, initialLine),
  }));

  useEffect(() => {
    const initial = initialPanel(city.slug, initialLine);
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
  }, [city, fetch, initialLine, now, timeoutMs]);

  return state.citySlug === city.slug ? state.panel : initialPanel(city.slug, initialLine);
}
