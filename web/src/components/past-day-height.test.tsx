// @vitest-environment happy-dom

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { formatDayMonthYear } from "../lib/calendar-date";
import {
  PAST_DAY_CALENDAR_LABEL,
  PAST_DAY_DATE_LABEL,
  PAST_DAY_DATE_PLACEHOLDER,
  PAST_DAY_ERROR_TEXT,
  PAST_DAY_MISSING_TEXT,
  PAST_DAY_NEXT_LABEL,
  PAST_DAY_PREVIOUS_LABEL,
  PAST_DAY_RANGE_HINT,
  RETRY_LABEL,
} from "../lib/constants";
import { NUMBER_UNIT_SEPARATOR } from "../lib/number-unit";
import type { FetchLike } from "../lib/types";
import { cityFactory, rawObservation, rawSeries } from "../test/builders";
import { deferredResponse, flushPendingWork } from "../test/fetch-stubs";
import { PastDayHeight } from "./past-day-height";

const NOW = new Date("2026-11-09T18:00:00.000Z");
const WINDOW_MIN = "2026-11-02";
const WINDOW_MAX = "2026-11-09";
const FETCH_START = "2026-11-01";
const SERIES_PATH = "/a5/obs/puntual/series/18/observaciones";
const NBSP = NUMBER_UNIT_SEPARATOR;
const now = () => NOW;

const WEEK_POINTS = [
  rawObservation({ timestart: "2026-11-01T03:00:00.000Z", valorText: "3.78" }),
  rawObservation({ timestart: "2026-11-02T03:00:00.000Z", valorText: "4.00" }),
  rawObservation({ timestart: "2026-11-06T03:00:00.000Z", valorText: "3.65" }),
  rawObservation({ timestart: "2026-11-07T03:00:00.000Z", valorText: "3.53" }),
  rawObservation({ timestart: "2026-11-09T03:00:00.000Z", valorText: "3.65" }),
];
const NOV_8_POINT = rawObservation({ timestart: "2026-11-08T03:00:00.000Z", valorText: "3.70" });
const WEEK = rawSeries(WEEK_POINTS);
const WEEK_WITH_NOV_8 = rawSeries([...WEEK_POINTS, NOV_8_POINT]);

afterEach(() => {
  cleanup();
});

test("the day starts empty, inside the last seven ART days, with the arrows disabled", async () => {
  const requested: string[] = [];
  render(<PastDayHeight city={cityFactory()} fetch={recordFetch(requested, WEEK)} now={now} />);

  const field = dateField();
  await waitFor(() => {
    expect(requested).toHaveLength(1);
  });
  const url = new URL(requested[0] ?? "");

  expect(field.textContent).toBe(PAST_DAY_DATE_PLACEHOLDER);
  expect(field.getAttribute("title")).toBe(PAST_DAY_RANGE_HINT);
  expect(url.pathname).toBe(SERIES_PATH);
  expect(url.searchParams.get("timestart")).toBe(FETCH_START);
  expect(url.searchParams.get("timeend")).toBe(WINDOW_MAX);
  expect(previousButton().disabled).toBe(true);
  expect(nextButton().disabled).toBe(true);
  expect(screen.queryByTestId("past-day-height")).toBeNull();
  expect(screen.queryByTestId("past-day-missing")).toBeNull();
  expect(screen.queryByTestId("past-day-comparison")).toBeNull();
});

test("the date control says Elegir fecha, is named by its label, and opens the calendar", () => {
  render(<PastDayHeight city={cityFactory()} fetch={readingFetch(WEEK)} now={now} />);

  const field = dateField();
  expect(field.textContent).toBe("Elegir fecha");
  expect(screen.getByRole("button", { name: PAST_DAY_DATE_LABEL })).toBe(field);
  expect(field.disabled).toBe(false);
  expect(field.getAttribute("aria-expanded")).toBe("false");

  fireEvent.click(field);
  expect(field.getAttribute("aria-expanded")).toBe("true");
  expect(screen.getByRole("dialog", { name: PAST_DAY_CALENDAR_LABEL })).not.toBeNull();
});

test("the picker shows dd/mm/yyyy and compares against the previous day", async () => {
  render(<PastDayHeight city={cityFactory()} fetch={readingFetch(WEEK)} now={now} />);
  pickCalendarDay(WINDOW_MIN);

  const card = screen.getByTestId("past-day");
  expect(dateField().textContent).toBe("02/11/2026");
  expect((await within(card).findByTestId("past-day-height")).textContent).toBe(
    `Altura del 02/11 (lectura de la mañana): 4,00${NBSP}m`,
  );
  expect(within(card).getByTestId("past-day-comparison").textContent).toBe(
    `+0,22${NBSP}m respecto del 01/11`,
  );
  expect(card.textContent).not.toContain("Medido el");
  expect(card.textContent).not.toContain("Alerta");
  expect(within(card).queryByTestId("river-status")).toBeNull();
});

test("the oldest selectable day shows its comparison against the day before", async () => {
  render(<PastDayHeight city={cityFactory()} fetch={readingFetch(WEEK)} now={now} />);
  pickCalendarDay(WINDOW_MIN);

  expect(dateField().textContent).toBe("02/11/2026");
  expect(previousButton().disabled).toBe(true);
  expect((await screen.findByTestId("past-day-comparison")).textContent).toBe(
    `+0,22${NBSP}m respecto del 01/11`,
  );
  fireEvent.click(dateField());
  expect(calendarDay(FETCH_START).disabled).toBe(true);
});

test("opening the calendar scrolls it into view", () => {
  const scrollIntoView = vi
    .spyOn(HTMLElement.prototype, "scrollIntoView")
    .mockImplementation(() => undefined);
  try {
    render(<PastDayHeight city={cityFactory()} fetch={readingFetch(WEEK)} now={now} />);
    fireEvent.click(dateField());
    const popup = screen.getByRole("dialog", { name: PAST_DAY_CALENDAR_LABEL });
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest" });
    expect(scrollIntoView.mock.instances).toContain(popup);
  } finally {
    scrollIntoView.mockRestore();
  }
});

test("Escape closes the calendar", () => {
  render(<PastDayHeight city={cityFactory()} fetch={readingFetch(WEEK)} now={now} />);
  fireEvent.click(dateField());

  expect(screen.getByRole("dialog", { name: PAST_DAY_CALENDAR_LABEL })).not.toBeNull();
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("dialog", { name: PAST_DAY_CALENDAR_LABEL })).toBeNull();
});

test("a pointer outside the picker closes the calendar", () => {
  render(<PastDayHeight city={cityFactory()} fetch={readingFetch(WEEK)} now={now} />);
  fireEvent.click(dateField());

  expect(screen.getByRole("dialog", { name: PAST_DAY_CALENDAR_LABEL })).not.toBeNull();
  fireEvent.pointerDown(document.body);
  expect(screen.queryByRole("dialog", { name: PAST_DAY_CALENDAR_LABEL })).toBeNull();
});

test("days outside the week window cannot be chosen", () => {
  render(<PastDayHeight city={cityFactory()} fetch={readingFetch(WEEK)} now={now} />);
  fireEvent.click(dateField());

  expect(calendarDay("2026-11-01").disabled).toBe(true);
  expect(calendarDay("2026-11-10").disabled).toBe(true);
  expect(calendarDay(WINDOW_MIN).disabled).toBe(false);
  expect(calendarDay(WINDOW_MAX).disabled).toBe(false);
  expect(screen.getByText("noviembre 2026")).not.toBeNull();
  expect(screen.getByText("lun")).not.toBeNull();
});

test("the arrows move one day and a day without a reading says so", async () => {
  render(<PastDayHeight city={cityFactory()} fetch={readingFetch(WEEK)} now={now} />);
  pickCalendarDay(WINDOW_MIN);
  await screen.findByTestId("past-day-height");

  expect(previousButton().disabled).toBe(true);
  expect(nextButton().disabled).toBe(false);
  fireEvent.click(nextButton());

  expect(dateField().textContent).toBe("03/11/2026");
  expect((await screen.findByTestId("past-day-missing")).textContent).toBe(PAST_DAY_MISSING_TEXT);
  expect(screen.queryByTestId("past-day-height")).toBeNull();
  expect(screen.getByTestId("past-day").textContent).not.toContain("4,00");
  expect(screen.getByTestId("past-day").textContent).not.toContain("3,53");

  pickCalendarDay(WINDOW_MAX);
  expect(nextButton().disabled).toBe(true);
  expect(previousButton().disabled).toBe(false);
  expect(dateField().textContent).toBe("09/11/2026");
  expect((await screen.findByTestId("past-day-height")).textContent).toContain("09/11");
  expect(screen.queryByTestId("past-day-comparison")).toBeNull();
  expect(screen.getByTestId("past-day").textContent).not.toContain("igual que");
});

test("a day picked while INA is still answering does not say the day is missing", async () => {
  const pending = deferredResponse();
  const fetch: FetchLike = async () => (await pending.promise).clone();
  render(<PastDayHeight city={cityFactory()} fetch={fetch} now={now} />);
  pickCalendarDay("2026-11-08");

  expect(screen.queryByTestId("past-day-missing")).toBeNull();
  expect(screen.queryByTestId("past-day-height")).toBeNull();

  await act(async () => {
    pending.resolve(new Response(WEEK, { status: 200 }));
    await flushPendingWork();
  });

  expect(screen.getByTestId("past-day-missing").textContent).toBe(PAST_DAY_MISSING_TEXT);
  expect(screen.queryByTestId("past-day-height")).toBeNull();
});

test("picking another day replaces the previous height and comparison", async () => {
  render(<PastDayHeight city={cityFactory()} fetch={readingFetch(WEEK)} now={now} />);
  pickCalendarDay(WINDOW_MIN);
  await screen.findByTestId("past-day-comparison");

  pickCalendarDay("2026-11-07");

  expect((await screen.findByTestId("past-day-height")).textContent).toBe(
    `Altura del 07/11 (lectura de la mañana): 3,53${NBSP}m`,
  );
  expect(screen.getByTestId("past-day-comparison").textContent).toBe(
    `\u22120,12${NBSP}m respecto del 06/11`,
  );
  expect(screen.getByTestId("past-day").textContent).not.toContain("4,00");
  expect(screen.getByTestId("past-day").textContent).not.toContain("02/11");
});

test("a day without a reading does not keep the height of the day picked before", async () => {
  render(<PastDayHeight city={cityFactory()} fetch={readingFetch(WEEK)} now={now} />);
  pickCalendarDay(WINDOW_MIN);
  await screen.findByTestId("past-day-height");

  pickCalendarDay("2026-11-03");

  expect((await screen.findByTestId("past-day-missing")).textContent).toBe(PAST_DAY_MISSING_TEXT);
  expect(screen.queryByTestId("past-day-height")).toBeNull();
  expect(screen.queryByTestId("past-day-comparison")).toBeNull();
  expect(screen.getByTestId("past-day").textContent).not.toContain("4,00");
});

test("a failed INA read does not call the day empty, and Reintentar reads it again", async () => {
  let calls = 0;
  const fetch: FetchLike = async () => {
    calls += 1;
    if (calls === 2) {
      return new Response("no", { status: 500 });
    }
    return new Response(WEEK, { status: 200 });
  };
  render(<PastDayHeight city={cityFactory()} fetch={fetch} now={now} />);
  pickCalendarDay("2026-11-07");

  expect((await screen.findByTestId("past-day-error")).textContent).toBe(PAST_DAY_ERROR_TEXT);
  expect(screen.queryByTestId("past-day-missing")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: RETRY_LABEL }));

  expect((await screen.findByTestId("past-day-height")).textContent).toContain(`3,53${NBSP}m`);
  expect(screen.getByTestId("past-day-comparison").textContent).toBe(
    `\u22120,12${NBSP}m respecto del 06/11`,
  );
  expect(calls).toBe(3);
});

test("each picked day asks INA again", async () => {
  const requested: string[] = [];
  render(<PastDayHeight city={cityFactory()} fetch={recordFetch(requested, WEEK)} now={now} />);
  await waitFor(() => {
    expect(requested).toHaveLength(1);
  });

  pickCalendarDay(WINDOW_MIN);
  await screen.findByTestId("past-day-height");
  pickCalendarDay("2026-11-07");
  await screen.findByTestId("past-day-height");

  expect(requested).toHaveLength(3);
});

test("a day published after the first load shows its reading when picked again", async () => {
  let published = false;
  const fetch: FetchLike = async () =>
    new Response(published ? WEEK_WITH_NOV_8 : WEEK, { status: 200 });
  render(<PastDayHeight city={cityFactory()} fetch={fetch} now={now} />);
  pickCalendarDay("2026-11-08");
  expect((await screen.findByTestId("past-day-missing")).textContent).toBe(PAST_DAY_MISSING_TEXT);

  published = true;
  pickCalendarDay(WINDOW_MAX);
  await screen.findByTestId("past-day-height");
  pickCalendarDay("2026-11-08");

  expect((await screen.findByTestId("past-day-height")).textContent).toBe(
    `Altura del 08/11 (lectura de la mañana): 3,70${NBSP}m`,
  );
});

test("a slow answer for an earlier pick does not replace the newer pick", async () => {
  const slow = deferredResponse();
  let calls = 0;
  const fetch: FetchLike = async () => {
    calls += 1;
    return calls === 2 ? slow.promise : new Response(WEEK_WITH_NOV_8, { status: 200 });
  };
  render(<PastDayHeight city={cityFactory()} fetch={fetch} now={now} />);
  pickCalendarDay("2026-11-08");
  pickCalendarDay("2026-11-07");
  expect((await screen.findByTestId("past-day-height")).textContent).toBe(
    `Altura del 07/11 (lectura de la mañana): 3,53${NBSP}m`,
  );

  await act(async () => {
    slow.resolve(new Response(WEEK_WITH_NOV_8, { status: 200 }));
    await flushPendingWork();
  });

  expect(screen.getByTestId("past-day-height").textContent).toBe(
    `Altura del 07/11 (lectura de la mañana): 3,53${NBSP}m`,
  );
  expect(screen.getByTestId("past-day").textContent).not.toContain("08/11");
});

function dateField(): HTMLButtonElement {
  const field = screen.getByTestId("past-day-date");
  if (!(field instanceof HTMLButtonElement)) {
    throw new Error("past day control is not a button");
  }
  return field;
}

function pickCalendarDay(day: string): void {
  fireEvent.click(dateField());
  fireEvent.click(calendarDay(day));
}

function calendarDay(day: string): HTMLButtonElement {
  return buttonNamed(formatDayMonthYear(day));
}

function previousButton(): HTMLButtonElement {
  return buttonNamed(PAST_DAY_PREVIOUS_LABEL);
}

function nextButton(): HTMLButtonElement {
  return buttonNamed(PAST_DAY_NEXT_LABEL);
}

function buttonNamed(name: string): HTMLButtonElement {
  const button = screen.getByRole("button", { name });
  if (!(button instanceof HTMLButtonElement)) {
    throw new Error(`${name} is not a button`);
  }
  return button;
}

function readingFetch(body: string): FetchLike {
  return async () => new Response(body, { status: 200 });
}

function recordFetch(requested: string[], body: string): FetchLike {
  return async (url) => {
    requested.push(url);
    return new Response(body, { status: 200 });
  };
}
