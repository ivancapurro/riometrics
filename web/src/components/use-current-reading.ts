import { useCallback, useState } from "react";

import {
  type CurrentReadingState,
  LOADING_CURRENT_READING,
  sameCurrentReading,
} from "../lib/current-reading";

export type SharedCurrentReading = {
  current: CurrentReadingState;
  onCurrentReading: (next: CurrentReadingState) => void;
};

/** Keeps the same object while the reading does not change, so the panels do not render again. */
export function useCurrentReading(initial?: CurrentReadingState): SharedCurrentReading {
  const [current, setCurrent] = useState<CurrentReadingState>(initial ?? LOADING_CURRENT_READING);
  const onCurrentReading = useCallback((next: CurrentReadingState) => {
    setCurrent((previous) => (sameCurrentReading(previous, next) ? previous : next));
  }, []);
  return { current, onCurrentReading };
}
