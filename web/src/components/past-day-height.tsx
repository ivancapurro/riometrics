"use client";

import { type ReactNode, useEffect, useState } from "react";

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
  fetch: FetchLike;
  now: () => Date;
  timeoutMs?: number;
  setAnswer: (answer: PastDayAnswer | null) => void;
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

function usePastDayLoad(bindings: Omit<PastDayBindings, "attempt" | "setAnswer">): {
  panel: PastDayPanel;
  answer: PastDayAnswer | null;
  retry: () => void;
} {
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<PastDayAnswer | null>(null);
  usePastDayEffect({ ...bindings, attempt, setAnswer });
  return {
    panel: panelFor(bindings.day, answer),
    answer,
    retry: () => startRetry(setAnswer, setAttempt),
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

function usePastDayEffect(bindings: PastDayBindings): void {
  const { attempt, city, day, fetch, now, timeoutMs, setAnswer } = bindings;
  useEffect(() => {
    const controller = new AbortController();
    setAnswer(null);
    // React effects cannot be async. runPastDay settles every rejection itself.
    void runPastDay({
      city,
      fetch,
      now,
      timeoutMs,
      signal: controller.signal,
      onView: (view) => setAnswer({ day, view }),
    });
    return () => {
      controller.abort(attempt);
    };
  }, [attempt, city, day, fetch, now, timeoutMs, setAnswer]);
}

function startRetry(
  setAnswer: (answer: PastDayAnswer | null) => void,
  setAttempt: (update: (current: number) => number) => void,
): void {
  setAnswer(null);
  setAttempt((current) => current + 1);
}
