"use client";

import type { FetchLike } from "../lib/types";
import { RiverForecast } from "./river-forecast";
import { RiverHistory } from "./river-history";
import { RiverLive } from "./river-live";

export type RiverBoardProps = {
  fetch?: FetchLike;
  now?: () => Date;
  warn?: (message: string) => void;
  timeoutMs?: number;
};

export function RiverBoard(props: RiverBoardProps) {
  return (
    <>
      <RiverLive fetch={props.fetch} now={props.now} warn={props.warn} />
      <RiverHistory fetch={props.fetch} now={props.now} timeoutMs={props.timeoutMs} />
      <RiverForecast fetch={props.fetch} now={props.now} timeoutMs={props.timeoutMs} />
    </>
  );
}
