import { useEffect, useRef, useState } from "react";

import { formatDayMonthYear, parseCalendarDate } from "../lib/calendar-date";
import {
  PAST_DAY_CALENDAR_LABEL,
  PAST_DAY_DATE_PLACEHOLDER,
  PAST_DAY_NEXT_MONTH_LABEL,
  PAST_DAY_PREVIOUS_MONTH_LABEL,
  PAST_DAY_RANGE_HINT,
} from "../lib/constants";
import { choosePastDay, type PastDayWindow } from "../lib/past-day";
import {
  isDayInWindow,
  monthIntersectsWindow,
  PAST_DAY_WEEKDAYS_ES,
  type PastDayCalendarCell,
  pastDayMonthCaption,
  pastDayMonthGrid,
  shiftPastDayMonth,
} from "../lib/past-day-calendar";

const MONTH_STEP = { previous: -1, next: 1 } as const;
const ESCAPE_KEY = "Escape";
const DISMISS_EVENTS = ["keydown", "pointerdown"] as const;
const SCROLL_NEAREST = "nearest" as const;

type MonthStep = keyof typeof MONTH_STEP;

type PastDayPickerProps = {
  day: string | null;
  window: PastDayWindow;
  onDay: (day: string | null) => void;
};

type CalendarProps = {
  day: string | null;
  window: PastDayWindow;
  onPick: (day: string) => void;
};

type MonthNavProps = {
  month: string;
  window: PastDayWindow;
  onMonth: (month: string) => void;
};

type DayCellProps = {
  cell: PastDayCalendarCell;
  selected: string | null;
  window: PastDayWindow;
  onPick: (day: string) => void;
};

export function PastDayPicker({ day, window, onDay }: PastDayPickerProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  useDismissWhenOpen(open, rootRef, setOpen);
  return (
    <div className="river-past-day-picker" ref={rootRef}>
      <DateButton day={day} open={open} onToggle={() => setOpen((current) => !current)} />
      {open ? (
        <DayCalendar
          day={day}
          window={window}
          onPick={(value) => {
            onDay(choosePastDay(value, day, window));
            setOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}

function useDismissWhenOpen(
  open: boolean,
  rootRef: { current: HTMLDivElement | null },
  setOpen: (open: false) => void,
): void {
  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const onDocumentEvent = (event: Event): void => {
      if (shouldDismissCalendar(event, rootRef.current)) {
        setOpen(false);
      }
    };
    for (const type of DISMISS_EVENTS) {
      document.addEventListener(type, onDocumentEvent);
    }
    return () => {
      for (const type of DISMISS_EVENTS) {
        document.removeEventListener(type, onDocumentEvent);
      }
    };
  }, [open, rootRef, setOpen]);
}

function useScrollPopupIntoView(popupRef: { current: HTMLElement | null }): void {
  useEffect(() => {
    popupRef.current?.scrollIntoView({ block: SCROLL_NEAREST });
  }, [popupRef]);
}

function shouldDismissCalendar(event: Event, root: HTMLElement | null): boolean {
  if (event instanceof KeyboardEvent) {
    return event.key === ESCAPE_KEY;
  }
  return root !== null && event.target instanceof Node && !root.contains(event.target);
}

function DateButton(props: { day: string | null; open: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      id="past-day-date"
      className="river-past-day-date"
      aria-haspopup="dialog"
      aria-expanded={props.open}
      aria-controls="past-day-calendar"
      title={PAST_DAY_RANGE_HINT}
      data-empty={props.day === null ? "true" : undefined}
      data-testid="past-day-date"
      onClick={props.onToggle}
    >
      {dateButtonLabel(props.day)}
    </button>
  );
}

function dateButtonLabel(day: string | null): string {
  if (day === null) {
    return PAST_DAY_DATE_PLACEHOLDER;
  }
  return formatDayMonthYear(day);
}

function DayCalendar(props: CalendarProps) {
  const popupRef = useRef<HTMLDivElement>(null);
  const [month, setMonth] = useState(props.day ?? props.window.max);
  useScrollPopupIntoView(popupRef);
  return (
    <div
      ref={popupRef}
      id="past-day-calendar"
      className="river-past-day-calendar"
      role="dialog"
      aria-label={PAST_DAY_CALENDAR_LABEL}
    >
      <MonthHeader month={month} window={props.window} onMonth={setMonth} />
      <div className="river-past-day-weekdays">
        {PAST_DAY_WEEKDAYS_ES.map((label) => (
          <span key={label} className="river-past-day-weekday">
            {label}
          </span>
        ))}
      </div>
      <div className="river-past-day-grid">
        {pastDayMonthGrid(month).map((cell) => (
          <DayCell
            key={cell.date}
            cell={cell}
            selected={props.day}
            window={props.window}
            onPick={props.onPick}
          />
        ))}
      </div>
    </div>
  );
}

function MonthHeader(props: MonthNavProps) {
  return (
    <div className="river-past-day-month">
      <MonthButton step="previous" nav={props} />
      <p className="river-past-day-caption">{pastDayMonthCaption(props.month)}</p>
      <MonthButton step="next" nav={props} />
    </div>
  );
}

function MonthButton(props: { step: MonthStep; nav: MonthNavProps }) {
  const next = shiftPastDayMonth(props.nav.month, MONTH_STEP[props.step]);
  return (
    <button
      type="button"
      className="river-past-day-month-step"
      aria-label={monthStepLabel(props.step)}
      disabled={!monthIntersectsWindow(next, props.nav.window)}
      onClick={() => props.nav.onMonth(next)}
    >
      {monthStepMark(props.step)}
    </button>
  );
}

function monthStepLabel(step: MonthStep): string {
  switch (step) {
    case "previous":
      return PAST_DAY_PREVIOUS_MONTH_LABEL;
    case "next":
      return PAST_DAY_NEXT_MONTH_LABEL;
    default: {
      const exhaustive: never = step;
      return exhaustive;
    }
  }
}

function monthStepMark(step: MonthStep): string {
  switch (step) {
    case "previous":
      return "\u2039";
    case "next":
      return "\u203A";
    default: {
      const exhaustive: never = step;
      return exhaustive;
    }
  }
}

function DayCell(props: DayCellProps) {
  const allowed = isDayInWindow(props.cell.date, props.window);
  return (
    <button
      type="button"
      className="river-past-day-day"
      aria-label={formatDayMonthYear(props.cell.date)}
      aria-pressed={props.cell.date === props.selected}
      data-outside={props.cell.inMonth ? undefined : "true"}
      data-selected={props.cell.date === props.selected ? "true" : undefined}
      disabled={!allowed}
      onClick={() => props.onPick(props.cell.date)}
    >
      {dayNumber(props.cell.date)}
    </button>
  );
}

function dayNumber(date: string): string {
  return String(parseCalendarDate(date).day);
}
