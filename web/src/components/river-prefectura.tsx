"use client";

import { useEffect, useState } from "react";

import { browserFetch, defaultNow } from "../lib/browser-defaults";
import { type PrefecturaLoadResult, runPrefecturaLoad } from "../lib/load-prefectura";
import { isPrefecturaAllowlistedCity } from "../lib/prefectura";
import type { City, FetchLike } from "../lib/types";

type PrefecturaPanel = PrefecturaLoadResult | { kind: "loading" };

type PrefecturaState = {
  citySlug: string;
  panel: PrefecturaPanel;
};

type PrefecturaBindings = {
  city: City;
  fetch: FetchLike;
  now: () => Date;
  timeoutMs?: number;
};

export type RiverPrefecturaProps = {
  city: City;
  fetch?: FetchLike;
  now?: () => Date;
  timeoutMs?: number;
};

export function RiverPrefectura(props: RiverPrefecturaProps) {
  const state = usePrefecturaLoad({
    city: props.city,
    fetch: props.fetch ?? browserFetch,
    now: props.now ?? defaultNow,
    timeoutMs: props.timeoutMs,
  });

  if (!isPrefecturaAllowlistedCity(props.city.slug)) {
    return null;
  }

  if (state.citySlug !== props.city.slug) {
    return null;
  }

  const { panel } = state;
  if (panel.kind !== "ready" && panel.kind !== "unavailable") {
    return null;
  }

  return (
    <p className="river-prefectura" data-testid="prefectura-line">
      {panel.line}
    </p>
  );
}

function usePrefecturaLoad(bindings: PrefecturaBindings): PrefecturaState {
  const { city, fetch, now, timeoutMs } = bindings;
  const isAllowlisted = isPrefecturaAllowlistedCity(city.slug);
  const [state, setState] = useState<PrefecturaState>(() => ({
    citySlug: city.slug,
    panel: isAllowlisted ? { kind: "loading" } : { kind: "none" },
  }));

  useEffect(() => {
    if (!isPrefecturaAllowlistedCity(city.slug)) {
      setState({ citySlug: city.slug, panel: { kind: "none" } });
      return;
    }
    const controller = new AbortController();
    setState({ citySlug: city.slug, panel: { kind: "loading" } });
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

  return state;
}
