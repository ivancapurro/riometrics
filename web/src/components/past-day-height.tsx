"use client";

import { type ReactNode, useEffect, useState } from "react";

import { browserFetch, defaultNow } from "../lib/browser-defaults";
import {
  PAST_DAY_DATE_LABEL,
  PAST_DAY_ERROR_TEXT,
  PAST_DAY_MISSING_TEXT,
  PAST_DAY_NEXT_LABEL,
  PAST_DAY_PREVIOUS_LABEL,
  RETRY_LABEL,
} from "../lib/constants";
import { type PastDayLoadResult, runPastDay } from "../lib/load-past-day";
import {
  adjacentPastDay,
  choosePastDay,
  type PastDayReport,
  type PastDayStep,
  type PastDayWindow,
  pastDayWindow,
  reportPastDay,
} from "../lib/past-day";
import type { City, FetchLike } from "../lib/types";

type PastDayPanel = PastDayLoadResult | { kind: "loading" };

type DayControlProps = {
  day: string | null;
  window: PastDayWindow;
  onDay: (day: string | null) => void;
};

type PastDayBindings = {
  city: City;
  attempt: number;
  fetch: FetchLike;
  now: () => Date;
  timeoutMs?: number;
  setPanel: (panel: PastDayPanel) => void;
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
};

export function PastDayHeight(props: PastDayHeightProps) {
  const fetch = props.fetch ?? browserFetch;
  const now = props.now ?? defaultNow;
  const [day, setDay] = useState<string | null>(null);
  const { panel, retry } = usePastDayLoad({
    city: props.city,
    fetch,
    now,
    timeoutMs: props.timeoutMs,
  });
  return (
    <section className="river-past-day" data-testid="past-day" aria-labelledby="past-day-label">
      <label id="past-day-label" className="river-past-day-label" htmlFor="past-day-date">
        {PAST_DAY_DATE_LABEL}
      </label>
      <DayControls day={day} window={pastDayWindow(now())} onDay={setDay} />
      <PastDayBody day={day} panel={panel} onRetry={retry} />
    </section>
  );
}

function DayControls({ day, window, onDay }: DayControlProps) {
  return (
    <div className="river-past-day-controls">
      <StepButton step="previous" day={day} window={window} onDay={onDay} />
      <DateField day={day} window={window} onDay={onDay} />
      <StepButton step="next" day={day} window={window} onDay={onDay} />
    </div>
  );
}

function DateField({ day, window, onDay }: DayControlProps) {
  return (
    <input
      id="past-day-date"
      className="river-past-day-date"
      type="date"
      min={window.min}
      max={window.max}
      value={day ?? ""}
      onChange={(event) => onDay(choosePastDay(event.currentTarget.value, day, window))}
      data-testid="past-day-date"
    />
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
  return day === null || adjacentPastDay(day, step, window) === null;
}

function moveDay(day: string | null, step: PastDayStep, window: PastDayWindow): string | null {
  if (day === null) {
    return null;
  }
  return adjacentPastDay(day, step, window) ?? day;
}

function PastDayBody(props: { day: string | null; panel: PastDayPanel; onRetry: () => void }) {
  if (props.day === null) {
    return null;
  }
  return renderPanel(props.day, props.panel, props.onRetry);
}

function renderPanel(day: string, panel: PastDayPanel, onRetry: () => void): ReactNode {
  switch (panel.kind) {
    case "loading":
      return null;
    case "ready":
      return <PastDayLines report={reportPastDay(panel.readings, day)} />;
    case "unavailable":
      return <PastDayError onRetry={onRetry} />;
    default: {
      const exhaustive: never = panel;
      return exhaustive;
    }
  }
}

function PastDayLines({ report }: { report: PastDayReport }) {
  switch (report.kind) {
    case "missing":
      return (
        <p className="river-past-day-line" data-testid="past-day-missing">
          {PAST_DAY_MISSING_TEXT}
        </p>
      );
    case "reading":
      return (
        <>
          <p className="river-past-day-line" data-testid="past-day-height">
            {report.heightLine}
          </p>
          <ComparisonLine text={report.comparisonLine} />
        </>
      );
    default: {
      const exhaustive: never = report;
      return exhaustive;
    }
  }
}

function ComparisonLine({ text }: { text: string | null }) {
  if (text === null) {
    return null;
  }
  return (
    <p className="river-past-day-line" data-testid="past-day-comparison">
      {text}
    </p>
  );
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

function usePastDayLoad(bindings: Omit<PastDayBindings, "attempt" | "setPanel">): {
  panel: PastDayPanel;
  retry: () => void;
} {
  const [attempt, setAttempt] = useState(0);
  const [panel, setPanel] = useState<PastDayPanel>({ kind: "loading" });
  usePastDayEffect({ ...bindings, attempt, setPanel });
  return { panel, retry: () => startRetry(setPanel, setAttempt) };
}

function usePastDayEffect(bindings: PastDayBindings): void {
  const { attempt, city, fetch, now, timeoutMs, setPanel } = bindings;
  useEffect(() => {
    const controller = new AbortController();
    setPanel({ kind: "loading" });
    // React effects cannot be async. runPastDay settles every rejection itself.
    void runPastDay({
      city,
      fetch,
      now,
      timeoutMs,
      signal: controller.signal,
      onView: setPanel,
    });
    return () => {
      controller.abort(attempt);
    };
  }, [attempt, city, fetch, now, timeoutMs, setPanel]);
}

function startRetry(
  setPanel: (panel: PastDayPanel) => void,
  setAttempt: (update: (current: number) => number) => void,
): void {
  setPanel({ kind: "loading" });
  setAttempt((current) => current + 1);
}
