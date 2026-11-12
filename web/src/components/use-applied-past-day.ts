import { useCallback, useState } from "react";

import type { PastDayPresentation } from "../lib/past-day";

export type DaySelection = {
  day: string | null;
  onDay: (day: string | null) => void;
};

export type AppliedPastDay = {
  shown: PastDayPresentation | null;
  selection: DaySelection;
  onPresentation: (past: PastDayPresentation | null) => void;
  onReturnToday: () => void;
};

export function useAppliedPastDay(): AppliedPastDay {
  const [day, setDay] = useState<string | null>(null);
  const [past, setPast] = useState<PastDayPresentation | null>(null);
  const onReturnToday = useCallback(() => {
    setDay(null);
  }, []);
  return {
    shown: past !== null && past.day === day ? past : null,
    selection: { day, onDay: setDay },
    onPresentation: setPast,
    onReturnToday,
  };
}
