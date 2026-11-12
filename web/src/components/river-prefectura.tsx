"use client";

import { useEffect, useState } from "react";

import { browserFetch, defaultNow } from "../lib/browser-defaults";
import { DEFAULT_CITY_SLUG } from "../lib/constants";
import { type PrefecturaLoadResult, runPrefecturaLoad } from "../lib/load-prefectura";
import type { City, FetchLike } from "../lib/types";

type PrefecturaPanel = PrefecturaLoadResult | { kind: "loading" };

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
  const panel = usePrefecturaLoad({
    city: props.city,
    fetch: props.fetch ?? browserFetch,
    now: props.now ?? defaultNow,
    timeoutMs: props.timeoutMs,
  });

  if (props.city.slug !== DEFAULT_CITY_SLUG) {
    return null;
  }

  if (panel.kind !== "ready" && panel.kind !== "unavailable") {
    return null;
  }

  return (
    <p className="river-prefectura" data-testid="prefectura-line">
      {panel.line}
    </p>
  );
}

function usePrefecturaLoad(bindings: PrefecturaBindings): PrefecturaPanel {
  const { city, fetch, now, timeoutMs } = bindings;
  const isTargetCity = city.slug === DEFAULT_CITY_SLUG;
  const [panel, setPanel] = useState<PrefecturaPanel>(() =>
    isTargetCity ? { kind: "loading" } : { kind: "none" },
  );

  useEffect(() => {
    if (!isTargetCity) {
      setPanel({ kind: "none" });
      return;
    }
    const controller = new AbortController();
    setPanel({ kind: "loading" });
    // React effects cannot be async. runPrefecturaLoad settles every rejection itself.
    void runPrefecturaLoad({
      city,
      fetch,
      now,
      timeoutMs,
      signal: controller.signal,
      onView: setPanel,
    });
    return () => {
      controller.abort();
    };
  }, [city, fetch, isTargetCity, now, timeoutMs]);

  return panel;
}
