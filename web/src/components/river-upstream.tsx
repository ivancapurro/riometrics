"use client";

import { useEffect, useState } from "react";
import { browserFetch, defaultNow } from "../lib/browser-defaults";
import { upstreamGaugeOf } from "../lib/cities";
import {
  UPSTREAM_LOADING_TEXT,
  UPSTREAM_NOTE_TEXT,
  UPSTREAM_SOURCE_LEAD,
  UPSTREAM_TITLE_LEAD,
  UPSTREAM_UNAVAILABLE_LEAD,
} from "../lib/constants";
import { runUpstreamGauge, type UpstreamLoadResult } from "../lib/load-upstream-gauge";
import type { City, FetchLike, UpstreamGauge, UpstreamReadingView } from "../lib/types";

type UpstreamPanel = UpstreamLoadResult | { kind: "loading" };

type UpstreamBindings = {
  city: City;
  fetch: FetchLike;
  now: () => Date;
  timeoutMs?: number;
};

export type RiverUpstreamProps = {
  city: City;
  fetch?: FetchLike;
  now?: () => Date;
  timeoutMs?: number;
};

export function RiverUpstream(props: RiverUpstreamProps) {
  const panel = useUpstreamLoad({
    city: props.city,
    fetch: props.fetch ?? browserFetch,
    now: props.now ?? defaultNow,
    timeoutMs: props.timeoutMs,
  });
  const gauge = upstreamGaugeOf(props.city);
  if (gauge === null) {
    return null;
  }
  return (
    <section
      className="river-upstream"
      aria-labelledby="river-upstream-title"
      data-testid="river-upstream"
    >
      <h2 id="river-upstream-title" className="river-upstream-title">
        {`${UPSTREAM_TITLE_LEAD} ${gauge.name}`}
      </h2>
      <UpstreamBody panel={panel} gauge={gauge} />
      <p className="river-upstream-note">{UPSTREAM_NOTE_TEXT}</p>
      <p className="river-upstream-source">{`${UPSTREAM_SOURCE_LEAD} ${gauge.name}.`}</p>
    </section>
  );
}

function useUpstreamLoad(bindings: UpstreamBindings): UpstreamPanel {
  const { city, fetch, now, timeoutMs } = bindings;
  const [panel, setPanel] = useState<UpstreamPanel>({ kind: "loading" });
  useEffect(() => {
    const controller = new AbortController();
    setPanel({ kind: "loading" });
    // React effects cannot be async. runUpstreamGauge settles every rejection itself.
    void runUpstreamGauge({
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
  }, [city, fetch, now, timeoutMs]);
  return panel;
}

function UpstreamBody({ panel, gauge }: { panel: UpstreamPanel; gauge: UpstreamGauge }) {
  switch (panel.kind) {
    case "loading":
      return (
        <p className="river-upstream-line" role="status" data-testid="upstream-loading">
          {UPSTREAM_LOADING_TEXT}
        </p>
      );
    case "ready":
      return <UpstreamReading view={panel.view} />;
    case "unavailable":
      return (
        <p className="river-upstream-line" data-testid="upstream-unavailable">
          {`${UPSTREAM_UNAVAILABLE_LEAD} ${gauge.name}`}
        </p>
      );
    case "none":
      return null;
    default: {
      const exhaustive: never = panel;
      return exhaustive;
    }
  }
}

function UpstreamReading({ view }: { view: UpstreamReadingView }) {
  return (
    <>
      <p className="river-upstream-line" data-testid="upstream-reading">
        {view.readingLine}
      </p>
      <UpstreamStaleWarning text={view.staleWarning} />
    </>
  );
}

function UpstreamStaleWarning({ text }: { text: string | null }) {
  if (text === null) {
    return null;
  }
  return (
    <p className="river-stale" role="status" data-testid="upstream-stale">
      {text}
    </p>
  );
}
