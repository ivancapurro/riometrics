"use client";

import { useEffect, useState } from "react";
import { browserFetch, defaultNow } from "../lib/browser-defaults";
import { upstreamGaugeOf, upstreamHistoryCity } from "../lib/cities";
import {
  UPSTREAM_ARROW_DOWN_LABEL,
  UPSTREAM_ARROW_STEADY_LABEL,
  UPSTREAM_ARROW_UP_LABEL,
  UPSTREAM_LOADING_TEXT,
  UPSTREAM_NOTE_TEXT,
  UPSTREAM_SOURCE_LEAD,
  UPSTREAM_TITLE_LEAD,
  UPSTREAM_UNAVAILABLE_LEAD,
} from "../lib/constants";
import { runUpstreamGauge, type UpstreamLoadResult } from "../lib/load-upstream-gauge";
import type {
  City,
  FetchLike,
  UpstreamGauge,
  UpstreamReadingView,
  UpstreamTrendArrow,
} from "../lib/types";
import type { UpstreamStationView } from "../lib/upstream-stations";
import { UpstreamStationChart } from "./upstream-station-chart";
import { UpstreamArrowMark, UpstreamStrip } from "./upstream-strip";

const TREND_LABEL: Record<UpstreamTrendArrow, string> = {
  up: UPSTREAM_ARROW_UP_LABEL,
  down: UPSTREAM_ARROW_DOWN_LABEL,
  steady: UPSTREAM_ARROW_STEADY_LABEL,
};

type UpstreamPanel = UpstreamLoadResult | { kind: "loading" };

type UpstreamBindings = {
  city: City;
  fetch: FetchLike;
  now: () => Date;
  timeoutMs?: number;
};

export type RiverUpstreamProps = {
  city: City;
  stations?: readonly UpstreamStationView[];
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
      <UpstreamHeader gauge={gauge} panel={panel} />
      <UpstreamBody panel={panel} gauge={gauge} />
      <UpstreamStationChart
        station={upstreamHistoryCity(props.city)}
        fetch={props.fetch}
        now={props.now}
        timeoutMs={props.timeoutMs}
      />
      <UpstreamStrip stations={props.stations ?? []} />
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

function UpstreamHeader({ gauge, panel }: { gauge: UpstreamGauge; panel: UpstreamPanel }) {
  return (
    <div className="river-upstream-header">
      <h2 id="river-upstream-title" className="river-upstream-title">
        {`${UPSTREAM_TITLE_LEAD} ${gauge.name}`}
      </h2>
      <UpstreamTrend panel={panel} />
    </div>
  );
}

function UpstreamTrend({ panel }: { panel: UpstreamPanel }) {
  if (panel.kind !== "ready" || panel.view.trendArrow === null) {
    return null;
  }
  return <UpstreamTrendBadge arrow={panel.view.trendArrow} />;
}

function UpstreamTrendBadge({ arrow }: { arrow: UpstreamTrendArrow }) {
  return (
    <p className="upstream-trend" data-testid="upstream-trend">
      <UpstreamArrowMark arrow={arrow} />
      <span>{TREND_LABEL[arrow]}</span>
    </p>
  );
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
