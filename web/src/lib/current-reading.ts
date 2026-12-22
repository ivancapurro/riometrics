import type { PrimarySource, RiverPageView, SeriesReading } from "./types";

export type CurrentReading = {
  kind: "reading";
  source: PrimarySource;
  reading: SeriesReading;
};

export type CurrentReadingState = CurrentReading | { kind: "loading" } | { kind: "none" };

export const LOADING_CURRENT_READING: CurrentReadingState = { kind: "loading" };
export const NO_CURRENT_READING: CurrentReadingState = { kind: "none" };

/** The reading behind the main height, so every panel shows that one and none picks its own. */
export function currentReadingOf(view: RiverPageView): CurrentReadingState {
  switch (view.kind) {
    case "loading":
      return LOADING_CURRENT_READING;
    case "empty":
    case "unavailable":
      return NO_CURRENT_READING;
    case "reading":
      // A notice marks a height remembered from an earlier visit, not a reading from a source.
      return view.notice === null
        ? { kind: "reading", source: view.primarySource, reading: view.measurement }
        : NO_CURRENT_READING;
    default: {
      const exhaustive: never = view;
      return exhaustive;
    }
  }
}

export function sameCurrentReading(left: CurrentReadingState, right: CurrentReadingState): boolean {
  if (left.kind !== "reading" || right.kind !== "reading") {
    return left.kind === right.kind;
  }
  return (
    left.source === right.source &&
    left.reading.centimeters === right.reading.centimeters &&
    left.reading.observedAtUtc === right.reading.observedAtUtc
  );
}
