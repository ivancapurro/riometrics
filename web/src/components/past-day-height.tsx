"use client";

import { type Dispatch, type ReactNode, type SetStateAction, useEffect, useState } from "react";

import { browserFetch, defaultNow } from "../lib/browser-defaults";
import { shiftCalendarDate } from "../lib/calendar-date";
import {
  PAST_DAY_DATE_LABEL,
  PAST_DAY_ERROR_TEXT,
  PAST_DAY_NEXT_LABEL,
  PAST_DAY_PREVIOUS_LABEL,
  RETRY_LABEL,
} from "../lib/constants";
import { type PastDayLoadResult, runPastDay } from "../lib/load-past-day";
import {
  adjacentPastDay,
  type PastDayPresentation,
  type PastDayStep,
  type PastDayWindow,
  pastDayWindow,
  presentPastDay,
  reportPastDay,
} from "../lib/past-day";
import type { City, FetchLike } from "../lib/types";
import { PastDayPicker } from "./past-day-picker";
import type { DaySelection } from "./use-applied-past-day";
import {
  keepReadyOnRefresh,
  type LoadKind,
  startQueuedLoad,
  useRefreshQueue,
} from "./use-auto-refresh";

type PastDayPanel = PastDayLoadResult | { kind: "loading" };

type DayControlProps = {
  day: string | null;
  window: PastDayWindow;
  onDay: (day: string | null) => void;
};

type PastDayAnswer = {
  day: string | null;
  view: PastDayLoadResult;
};

type PastDayBindings = {
  city: City;
  day: string | null;
  attempt: number;
  loadKind: LoadKind;
  fetch: FetchLike;
  now: () => Date;
  timeoutMs?: number;
  setAnswer: Dispatch<SetStateAction<PastDayAnswer | null>>;
  beginLoad: () => void;
  finishLoad: () => void;
  cancelLoad: () => void;
};

const STEP_LABEL: Record<PastDayStep, string> = {
  previous: PAST_DAY_PREVIOUS_LABEL,
  next: PAST_DAY_NEXT_LABEL,
};

const STEP_MARK: Record<PastDayStep, string> = {
  previous: "\u2039",
  next: "\u203A",
};

export type PastDayHeightProps = {
  city: City;
  fetch?: FetchLike;
  now?: () => Date;
  timeoutMs?: number;
  selection?: DaySelection;
  onPresentation?: (past: PastDayPresentation | null) => void;
  refreshTick?: number;
};

export function PastDayHeight(props: PastDayHeightProps) {
  const fetch = props.fetch ?? browserFetch;
  const now = props.now ?? defaultNow;
  const selection = useDaySelection(props.selection);
  const loaded = usePastDayLoad({
    city: props.city,
    day: selection.day,
    fetch,
    now,
    timeoutMs: props.timeoutMs,
    refreshTick: props.refreshTick,
  });
  usePublishPastDay({
    day: selection.day,
    answer: loaded.answer,
    onPresentation: props.onPresentation,
  });
  return (
    <section className="river-past-day" data-testid="past-day" aria-labelledby="past-day-label">
      <label id="past-day-label" className="river-past-day-label" htmlFor="past-day-date">
        {PAST_DAY_DATE_LABEL}
      </label>
      <DayControls day={selection.day} window={pastDayWindow(now())} onDay={selection.onDay} />
      <PastDayBody day={selection.day} panel={loaded.panel} onRetry={loaded.retry} />
    </section>
  );
}

function useDaySelection(selection: DaySelection | undefined): DaySelection {
  const [day, setDay] = useState<string | null>(null);
  if (selection !== undefined) {
    return selection;
  }
  return { day, onDay: setDay };
}

function DayControls({ day, window, onDay }: DayControlProps) {
  return (
    <div className="river-past-day-controls">
      <StepButton step="previous" day={day} window={window} onDay={onDay} />
      <PastDayPicker day={day} window={window} onDay={onDay} />
      <StepButton step="next" day={day} window={window} onDay={onDay} />
    </div>
  );
}

function StepButton({ step, ...controls }: DayControlProps & { step: PastDayStep }) {
  return (
    <button
      type="button"
      className="river-past-day-step"
      aria-label={STEP_LABEL[step]}
      disabled={stepDisabled(controls.day, step, controls.window)}
      onClick={() => controls.onDay(moveDay(controls.day, step, controls.window))}
    >
      {STEP_MARK[step]}
    </button>
  );
}

function stepDisabled(day: string | null, step: PastDayStep, window: PastDayWindow): boolean {
  if (day === null) {
    return step === "next" || yesterday(window) === null;
  }
  return adjacentPastDay(day, step, window) === null;
}

function moveDay(day: string | null, step: PastDayStep, window: PastDayWindow): string | null {
  if (day === null) {
    return step === "previous" ? yesterday(window) : null;
  }
  const next = adjacentPastDay(day, step, window);
  if (next === null) {
    return day;
  }
  if (next === window.max) {
    return null;
  }
  return next;
}

function yesterday(window: PastDayWindow): string | null {
  const day = shiftCalendarDate(window.max, -1);
  if (day < window.min) {
    return null;
  }
  return day;
}

function PastDayBody(props: { day: string | null; panel: PastDayPanel; onRetry: () => void }) {
  if (props.day === null) {
    return null;
  }
  return panelBody(props.panel, props.onRetry);
}

function panelBody(panel: PastDayPanel, onRetry: () => void): ReactNode {
  switch (panel.kind) {
    case "loading":
    case "ready":
      return null;
    case "unavailable":
      return <PastDayError onRetry={onRetry} />;
    default: {
      const exhaustive: never = panel;
      return exhaustive;
    }
  }
}

function PastDayError({ onRetry }: { onRetry: () => void }) {
  return (
    <>
      <p className="river-past-day-line" role="alert" data-testid="past-day-error">
        {PAST_DAY_ERROR_TEXT}
      </p>
      <button type="button" className="retry-button" onClick={onRetry} data-testid="retry-past-day">
        {RETRY_LABEL}
      </button>
    </>
  );
}

function usePastDayLoad(
  bindings: Omit<
    PastDayBindings,
    "attempt" | "loadKind" | "setAnswer" | "beginLoad" | "finishLoad" | "cancelLoad"
  > & { refreshTick?: number },
): {
  panel: PastDayPanel;
  answer: PastDayAnswer | null;
  retry: () => void;
} {
  const [answer, setAnswer] = useState<PastDayAnswer | null>(null);
  const queue = useRefreshQueue({
    scopeKey: `${bindings.city.slug}:${bindings.day ?? ""}`,
    refreshTick: bindings.refreshTick,
  });
  usePastDayEffect({
    city: bindings.city,
    day: bindings.day,
    fetch: bindings.fetch,
    now: bindings.now,
    timeoutMs: bindings.timeoutMs,
    attempt: queue.attempt,
    loadKind: queue.loadKind,
    setAnswer,
    beginLoad: queue.beginLoad,
    finishLoad: queue.finishLoad,
    cancelLoad: queue.cancelLoad,
  });
  return {
    panel: panelFor(bindings.day, answer),
    answer,
    retry: () => startRetry(setAnswer, queue.requestRetry),
  };
}

function usePublishPastDay(input: {
  day: string | null;
  answer: PastDayAnswer | null;
  onPresentation?: (past: PastDayPresentation | null) => void;
}): void {
  const { day, answer, onPresentation } = input;
  useEffect(() => {
    if (onPresentation === undefined) {
      return;
    }
    onPresentation(presentationFor(day, answer));
  }, [day, answer, onPresentation]);
}

function presentationFor(
  day: string | null,
  answer: PastDayAnswer | null,
): PastDayPresentation | null {
  if (day === null || answer === null || answer.day !== day || answer.view.kind !== "ready") {
    return null;
  }
  return presentPastDay(reportPastDay(answer.view.readings, day), day);
}

function panelFor(day: string | null, answer: PastDayAnswer | null): PastDayPanel {
  if (answer === null || answer.day !== day) {
    return { kind: "loading" };
  }
  return answer.view;
}

function nextPastDayAnswer(input: {
  current: PastDayAnswer | null;
  day: string | null;
  view: PastDayLoadResult;
  loadKind: LoadKind;
}): PastDayAnswer {
  if (input.current === null || input.current.day !== input.day) {
    return { day: input.day, view: input.view };
  }
  const kept = keepReadyOnRefresh({
    current: input.current.view,
    next: input.view,
    loadKind: input.loadKind,
  });
  return kept === input.current.view ? input.current : { day: input.day, view: kept };
}

function usePastDayEffect(bindings: PastDayBindings): void {
  const {
    attempt,
    beginLoad,
    cancelLoad,
    city,
    day,
    fetch,
    finishLoad,
    loadKind,
    now,
    timeoutMs,
    setAnswer,
  } = bindings;
  useEffect(() => {
    if (loadKind === "initial") {
      setAnswer(null);
    }
    return startQueuedLoad({
      attempt,
      queue: { beginLoad, finishLoad, cancelLoad },
      run: (signal) =>
        runPastDay({
          city,
          fetch,
          now,
          timeoutMs,
          signal,
          onView: (view) =>
            setAnswer((current) => nextPastDayAnswer({ current, day, view, loadKind })),
        }),
    });
  }, [
    attempt,
    beginLoad,
    cancelLoad,
    city,
    day,
    fetch,
    finishLoad,
    loadKind,
    now,
    timeoutMs,
    setAnswer,
  ]);
}

function startRetry(
  setAnswer: Dispatch<SetStateAction<PastDayAnswer | null>>,
  requestRetry: () => void,
): void {
  setAnswer(null);
  requestRetry();
}
