"use client";

import { useEffect, useState } from "react";

import { browserFetch, defaultNow } from "../lib/browser-defaults";
import {
  OPEN_METEO_HOME_URL,
  OPEN_METEO_LICENSE_NAME,
  OPEN_METEO_LICENSE_URL,
  OPEN_METEO_NAME,
  RAIN_ATTRIBUTION_LEAD,
  RAIN_ERROR_TEXT,
  RAIN_LOADING_TEXT,
  RAIN_TITLE,
} from "../lib/constants";
import { type RainLoadResult, type RainReady, runRainForecast } from "../lib/load-rain-forecast";
import type { FetchLike } from "../lib/types";

type RainPanel = RainLoadResult | { kind: "loading" };

type RainBindings = {
  fetch: FetchLike;
  now: () => Date;
};

export type RainForecastProps = {
  fetch?: FetchLike;
  now?: () => Date;
};

export function RainForecast(props: RainForecastProps) {
  const panel = useRainForecast({
    fetch: props.fetch ?? browserFetch,
    now: props.now ?? defaultNow,
  });
  return (
    <section
      className="rain-forecast"
      aria-labelledby="rain-forecast-title"
      data-testid="rain-forecast"
    >
      <h2 id="rain-forecast-title" className="rain-forecast-title">
        {RAIN_TITLE}
      </h2>
      <RainBody panel={panel} />
    </section>
  );
}

function useRainForecast(bindings: RainBindings): RainPanel {
  const { fetch, now } = bindings;
  const [panel, setPanel] = useState<RainPanel>({ kind: "loading" });
  useEffect(() => {
    const controller = new AbortController();
    // React effects cannot be async. runRainForecast settles every rejection itself.
    void runRainForecast({
      fetch,
      now,
      signal: controller.signal,
      onView: setPanel,
    });
    return () => {
      controller.abort();
    };
  }, [fetch, now]);
  return panel;
}

function RainBody({ panel }: { panel: RainPanel }) {
  switch (panel.kind) {
    case "loading":
      return (
        <p className="rain-forecast-line" role="status" data-testid="rain-loading">
          {RAIN_LOADING_TEXT}
        </p>
      );
    case "ready":
      return <RainDays view={panel} />;
    case "unavailable":
      return (
        <p className="rain-forecast-line" role="status" data-testid="rain-error">
          {RAIN_ERROR_TEXT}
        </p>
      );
    default: {
      const exhaustive: never = panel;
      return exhaustive;
    }
  }
}

function RainDays({ view }: { view: RainReady }) {
  return (
    <>
      <ul className="rain-forecast-days" data-testid="rain-days">
        {view.days.map((day) => (
          <li key={day.date} className="rain-forecast-line">
            {day.line}
          </li>
        ))}
      </ul>
      <p className="rain-forecast-source" data-testid="rain-consulted">
        {view.consultedLine}
      </p>
      <RainAttribution />
    </>
  );
}

function RainAttribution() {
  return (
    <p className="rain-forecast-source" data-testid="rain-attribution">
      {`${RAIN_ATTRIBUTION_LEAD} `}
      <a href={OPEN_METEO_HOME_URL} target="_blank" rel="noopener noreferrer">
        {OPEN_METEO_NAME}
      </a>
      {" ("}
      <a href={OPEN_METEO_LICENSE_URL} target="_blank" rel="noopener noreferrer">
        {OPEN_METEO_LICENSE_NAME}
      </a>
      )
    </p>
  );
}
