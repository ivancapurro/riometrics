"use client";

import { useState } from "react";

import type { City, FetchLike, ForecastRun } from "../lib/types";
import { RiverForecast } from "./river-forecast";
import { RiverHistory } from "./river-history";
import { RiverLive } from "./river-live";

export type RiverBoardProps = {
  city: City;
  fetch?: FetchLike;
  now?: () => Date;
  warn?: (message: string) => void;
  timeoutMs?: number;
};

export function RiverBoard(props: RiverBoardProps) {
  const [forecast, setForecast] = useState<ForecastRun | null>(null);
  return (
    <>
      <RiverLive city={props.city} fetch={props.fetch} now={props.now} warn={props.warn} />
      <RiverHistory
        city={props.city}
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
    </>
  );
}
