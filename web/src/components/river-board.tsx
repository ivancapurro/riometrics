"use client";

import { useEffect, useState } from "react";

import type { EnsoCardView } from "../lib/enso-copy";
import type { City, FetchLike, ForecastRun } from "../lib/types";
import { EnsoCard } from "./enso-card";
import { PastDayHeight } from "./past-day-height";
import { RiverComparison } from "./river-comparison";
import { RiverForecast } from "./river-forecast";
import { RiverHistory } from "./river-history";
import { RiverLive } from "./river-live";
import { RiverPrefectura } from "./river-prefectura";
import { RiverUpstream } from "./river-upstream";
import { useAppliedPastDay } from "./use-applied-past-day";

export type RiverBoardProps = {
  city: City;
  enso?: EnsoCardView | null;
  fetch?: FetchLike;
  now?: () => Date;
  onDayChange?: (day: string | null) => void;
  warn?: (message: string) => void;
  timeoutMs?: number;
};

export function RiverBoard(props: RiverBoardProps) {
  const [forecast, setForecast] = useState<ForecastRun | null>(null);
  const applied = useAppliedPastDay();
  useReportedDay(applied.selection.day, props.onDayChange);
  return (
    <>
      <div className="river-stack">
        <RiverLive
          city={props.city}
          fetch={props.fetch}
          now={props.now}
          warn={props.warn}
          past={applied.shown}
          onReturnToday={applied.onReturnToday}
        >
          <RiverPrefectura
            city={props.city}
            fetch={props.fetch}
            now={props.now}
            timeoutMs={props.timeoutMs}
          />
        </RiverLive>
        <PastDayHeight
          city={props.city}
          fetch={props.fetch}
          now={props.now}
          timeoutMs={props.timeoutMs}
          selection={applied.selection}
          onPresentation={applied.onPresentation}
        />
        <EnsoCard card={props.enso ?? null} />
        <RiverUpstream
          city={props.city}
          fetch={props.fetch}
          now={props.now}
          timeoutMs={props.timeoutMs}
        />
      </div>
      <div className="river-side">
        <RiverHistory
          city={props.city}
          day={applied.selection.day}
          fetch={props.fetch}
          now={props.now}
          timeoutMs={props.timeoutMs}
          forecast={forecast}
        />
        <RiverForecast
          city={props.city}
          fetch={props.fetch}
          now={props.now}
          timeoutMs={props.timeoutMs}
          onRun={setForecast}
        />
      </div>
      <RiverComparison
        city={props.city}
        day={applied.selection.day}
        fetch={props.fetch}
        now={props.now}
        timeoutMs={props.timeoutMs}
      />
    </>
  );
}

function useReportedDay(day: string | null, onDayChange?: (day: string | null) => void): void {
  useEffect(() => {
    onDayChange?.(day);
  }, [day, onDayChange]);
  useEffect(() => () => onDayChange?.(null), [onDayChange]);
}
