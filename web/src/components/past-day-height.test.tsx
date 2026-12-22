// @vitest-environment happy-dom

import { readFileSync } from "node:fs";

import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { formatDayMonthYear } from "../lib/calendar-date";
import {
  CITIES,
  PAST_DAY_APPLY_LABEL,
  PAST_DAY_CALENDAR_LABEL,
  PAST_DAY_DATE_LABEL,
  PAST_DAY_DATE_PLACEHOLDER,
  PAST_DAY_ERROR_TEXT,
  PAST_DAY_MISSING_TEXT,
  PAST_DAY_NEXT_LABEL,
  PAST_DAY_PREVIOUS_LABEL,
  PAST_DAY_PREVIOUS_MONTH_LABEL,
  PAST_DAY_RANGE_HINT,
  PAST_DAY_RETURN_LABEL,
} from "../lib/constants";
import { NUMBER_UNIT_SEPARATOR } from "../lib/number-unit";
import { buildRiverPageView } from "../lib/river-page-view";
import type { City, FetchLike, ReadingPageView } from "../lib/types";
import {
  cityFactory,
  pageInput,
  rawObservation,
  rawSeries,
  reading,
  requireCity,
} from "../test/builders";
import { deferredResponse, flushPendingWork } from "../test/fetch-stubs";
import { PastDayHeight } from "./past-day-height";
import { RiverStatusPage } from "./river-status-page";
import { useAppliedPastDay } from "./use-applied-past-day";

const NOW = new Date("2026-11-09T18:00:00.000Z");
const WINDOW_MIN = "2026-10-10";
const WINDOW_MAX = "2026-11-09";
const FETCH_START = "2026-10-09";
const DAY_WITH_HEIGHT = "2026-11-02";
const SERIES_PATH = "/a5/obs/puntual/series/18/observaciones";
const NBSP = NUMBER_UNIT_SEPARATOR;
const CURRENT_HEIGHT = `6,50${NBSP}m`;
const now = () => NOW;
const CITY = cityFactory();

const RANGE_VALUES = [
  { timestart: "2026-10-09T03:00:00.000Z", valorText: "3.00" },
  { timestart: "2026-10-10T03:00:00.000Z", valorText: "3.10" },
  { timestart: "2026-11-01T03:00:00.000Z", valorText: "3.78" },
  { timestart: "2026-11-02T03:00:00.000Z", valorText: "4.00" },
  { timestart: "2026-11-06T03:00:00.000Z", valorText: "3.65" },
  { timestart: "2026-11-07T03:00:00.000Z", valorText: "3.53" },
  { timestart: "2026-11-09T03:00:00.000Z", valorText: "3.65" },
] as const;
const RANGE_POINTS = RANGE_VALUES.map((point) => rawObservation(point));
const NOV_8_POINT = rawObservation({ timestart: "2026-11-08T03:00:00.000Z", valorText: "3.70" });
const RANGE = rawSeries(RANGE_POINTS);
const RANGE_WITH_NOV_8 = rawSeries([...RANGE_POINTS, NOV_8_POINT]);

function rangeSeries(seriesId: number): string {
  return rawSeries(RANGE_VALUES.map((point) => rawObservation({ ...point, seriesId })));
}

afterEach(() => {
  cleanup();
});

test("the day starts empty, inside the last thirty ART days, with the next arrow disabled", async () => {
  const requested: string[] = [];
  renderDay(recordFetch(requested, RANGE));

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
  expect(previousButton().disabled).toBe(false);
  expect(nextButton().disabled).toBe(true);
  expect(screen.queryByTestId("past-day-height")).toBeNull();
  expect(screen.queryByTestId("past-day-missing")).toBeNull();
  expect(screen.queryByTestId("past-day-comparison")).toBeNull();
});

test("the date control says Elegir fecha, is named by its label, and opens the calendar", () => {
  renderDay(readingFetch(RANGE));

  const field = dateField();
  expect(field.textContent).toBe("Elegir fecha");
  expect(
    screen.getByRole("button", { name: `${PAST_DAY_DATE_LABEL} ${PAST_DAY_DATE_PLACEHOLDER}` }),
  ).toBe(field);
  expect(field.disabled).toBe(false);
  expect(field.getAttribute("aria-expanded")).toBe("false");

  fireEvent.click(field);
  expect(field.getAttribute("aria-expanded")).toBe("true");
  expect(screen.getByRole("dialog", { name: PAST_DAY_CALENDAR_LABEL })).not.toBeNull();
});

test("the picker shows dd/mm/yyyy and compares against the previous day", async () => {
  renderDay(readingFetch(RANGE));
  pickCalendarDay(DAY_WITH_HEIGHT);

  expect(dateField().textContent).toBe("02/11/2026");
  expect((await screen.findByTestId("past-day-date-line")).textContent).toBe(
    "lunes 02/11/2026 lectura de la mañana",
  );
  expect(screen.getByTestId("river-height").textContent).toBe(`4,00${NBSP}m`);
  expect(screen.getByTestId("past-day-comparison").textContent).toBe(
    `+0,22${NBSP}m respecto del 01/11`,
  );
  const section = heightSection();
  expect(section.textContent).not.toContain("Altura del");
  expect(section.textContent).not.toContain("Medido el");
  expect(section.querySelector("[data-testid='river-status']")).toBeNull();
  expect(section.querySelector("[data-testid='river-band']")).toBeNull();
});

test("the oldest selectable day shows its comparison against the day before", async () => {
  renderDay(readingFetch(RANGE));
  pickCalendarDay(WINDOW_MIN);

  expect(dateField().textContent).toBe("10/10/2026");
  expect(previousButton().disabled).toBe(true);
  expect((await screen.findByTestId("past-day-comparison")).textContent).toBe(
    `+0,10${NBSP}m respecto del 09/10`,
  );
  fireEvent.click(dateField());
  expect(calendarDay(FETCH_START).disabled).toBe(true);
});

test("opening the calendar scrolls it into view", () => {
  const scrollIntoView = vi
    .spyOn(HTMLElement.prototype, "scrollIntoView")
    .mockImplementation(() => undefined);
  try {
    renderDay(readingFetch(RANGE));
    fireEvent.click(dateField());
    const popup = screen.getByRole("dialog", { name: PAST_DAY_CALENDAR_LABEL });
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest" });
    expect(scrollIntoView.mock.instances).toContain(popup);
  } finally {
    scrollIntoView.mockRestore();
  }
});

test("Escape closes the calendar", () => {
  renderDay(readingFetch(RANGE));
  fireEvent.click(dateField());

  expect(screen.getByRole("dialog", { name: PAST_DAY_CALENDAR_LABEL })).not.toBeNull();
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("dialog", { name: PAST_DAY_CALENDAR_LABEL })).toBeNull();
});

test("opening the calendar moves the focus into it", () => {
  renderDay(readingFetch(RANGE));

  fireEvent.click(dateField());

  expect(document.activeElement).toBe(
    screen.getByRole("dialog", { name: PAST_DAY_CALENDAR_LABEL }),
  );
});

test("Escape gives the focus back to the date button", () => {
  renderDay(readingFetch(RANGE));
  fireEvent.click(dateField());

  fireEvent.keyDown(document, { key: "Escape" });

  expect(document.activeElement).toBe(dateField());
});

test("applying a day gives the focus back to the date button, which now says the day", () => {
  renderDay(readingFetch(RANGE));

  pickCalendarDay(DAY_WITH_HEIGHT);

  expect(document.activeElement).toBe(dateField());
  expect(screen.getByRole("button", { name: `${PAST_DAY_DATE_LABEL} 02/11/2026` })).toBe(
    dateField(),
  );
});

test("a pointer outside the picker closes the calendar", () => {
  renderDay(readingFetch(RANGE));
  fireEvent.click(dateField());

  expect(screen.getByRole("dialog", { name: PAST_DAY_CALENDAR_LABEL })).not.toBeNull();
  fireEvent.pointerDown(document.body);
  expect(screen.queryByRole("dialog", { name: PAST_DAY_CALENDAR_LABEL })).toBeNull();
});

test("days outside the thirty-day window cannot be chosen", () => {
  renderDay(readingFetch(RANGE));
  fireEvent.click(dateField());

  expect(calendarDay("2026-11-10").disabled).toBe(true);
  expect(calendarDay(WINDOW_MAX).disabled).toBe(false);
  fireEvent.click(buttonNamed(PAST_DAY_PREVIOUS_MONTH_LABEL));
  expect(calendarDay(FETCH_START).disabled).toBe(true);
  expect(calendarDay(WINDOW_MIN).disabled).toBe(false);
  expect(screen.getByText("octubre 2026")).not.toBeNull();
  expect(screen.getByText("lun")).not.toBeNull();
});

test("the arrows move one day and a day without a reading says so", async () => {
  renderDay(readingFetch(RANGE));
  pickCalendarDay(DAY_WITH_HEIGHT);
  await shownHeight(`4,00${NBSP}m`);

  expect(previousButton().disabled).toBe(false);
  expect(nextButton().disabled).toBe(false);
  fireEvent.click(nextButton());

  expect(dateField().textContent).toBe("03/11/2026");
  expect((await shownHeight(PAST_DAY_MISSING_TEXT)).textContent).toBe(PAST_DAY_MISSING_TEXT);
  expect(screen.queryByTestId("past-day-comparison")).toBeNull();
  expect(screen.getByTestId("river-height").textContent).not.toContain("4,00");
  expect(screen.getByTestId("river-height").textContent).not.toContain("3,53");

  pickCalendarDay(WINDOW_MAX);
  expect(nextButton().disabled).toBe(true);
  expect(previousButton().disabled).toBe(false);
  expect(dateField().textContent).toBe(PAST_DAY_DATE_PLACEHOLDER);
  expect((await shownHeight(CURRENT_HEIGHT)).textContent).toBe(CURRENT_HEIGHT);
  expect(screen.queryByTestId("past-day-date-line")).toBeNull();
  expect(screen.queryByTestId("past-day-comparison")).toBeNull();
  expect(screen.getByTestId("past-day").textContent).not.toContain("igual que");
});

test("a day picked while INA is still answering does not say the day is missing", async () => {
  const pending = deferredResponse();
  const fetch: FetchLike = async () => (await pending.promise).clone();
  renderDay(fetch);
  pickCalendarDay("2026-11-08");

  expect(screen.getByTestId("river-height").textContent).not.toBe(PAST_DAY_MISSING_TEXT);
  expect(screen.queryByTestId("past-day-date-line")).toBeNull();

  await act(async () => {
    pending.resolve(new Response(RANGE, { status: 200 }));
    await flushPendingWork();
  });

  expect((await shownHeight(PAST_DAY_MISSING_TEXT)).textContent).toBe(PAST_DAY_MISSING_TEXT);
  expect(screen.getByTestId("river-height").textContent).not.toContain("3,70");
});

test("picking another day replaces the previous height and comparison", async () => {
  renderDay(readingFetch(RANGE));
  pickCalendarDay(DAY_WITH_HEIGHT);
  await screen.findByTestId("past-day-comparison");

  pickCalendarDay("2026-11-07");

  expect((await shownHeight(`3,53${NBSP}m`)).textContent).toBe(`3,53${NBSP}m`);
  expect(screen.getByTestId("past-day-date-line").textContent).toBe(
    "sábado 07/11/2026 lectura de la mañana",
  );
  expect(screen.getByTestId("past-day-comparison").textContent).toBe(
    `\u22120,12${NBSP}m respecto del 06/11`,
  );
  expect(screen.getByTestId("river-height").textContent).not.toContain("4,00");
  expect(screen.getByTestId("past-day-date-line").textContent).not.toContain("02/11");
});

test("a day without a reading does not keep the height of the day picked before", async () => {
  renderDay(readingFetch(RANGE));
  pickCalendarDay(DAY_WITH_HEIGHT);
  await shownHeight(`4,00${NBSP}m`);

  pickCalendarDay("2026-11-03");

  expect((await shownHeight(PAST_DAY_MISSING_TEXT)).textContent).toBe(PAST_DAY_MISSING_TEXT);
  expect(screen.queryByTestId("past-day-comparison")).toBeNull();
  expect(screen.getByTestId("river-height").textContent).not.toContain("4,00");
  expect(screen.getByTestId("river-height").textContent).not.toContain("0,00");
});

test("a failed INA read does not call the day empty, and Reintentar reads it again", async () => {
  let calls = 0;
  const fetch: FetchLike = async () => {
    calls += 1;
    if (calls === 2) {
      return new Response("no", { status: 500 });
    }
    return new Response(RANGE, { status: 200 });
  };
  renderDay(fetch);
  pickCalendarDay("2026-11-07");

  expect((await screen.findByTestId("past-day-error")).textContent).toBe(PAST_DAY_ERROR_TEXT);
  expect(screen.getByTestId("river-height").textContent).not.toBe(PAST_DAY_MISSING_TEXT);
  fireEvent.click(screen.getByTestId("retry-past-day"));

  expect((await shownHeight(`3,53${NBSP}m`)).textContent).toContain(`3,53${NBSP}m`);
  expect(screen.getByTestId("past-day-comparison").textContent).toBe(
    `\u22120,12${NBSP}m respecto del 06/11`,
  );
  expect(calls).toBe(3);
});

test("each picked day asks INA again", async () => {
  const requested: string[] = [];
  renderDay(recordFetch(requested, RANGE));
  await waitFor(() => {
    expect(requested).toHaveLength(1);
  });

  pickCalendarDay(DAY_WITH_HEIGHT);
  await shownHeight(`4,00${NBSP}m`);
  pickCalendarDay("2026-11-07");
  await shownHeight(`3,53${NBSP}m`);

  expect(requested).toHaveLength(3);
});

test("a day published after the first load shows its reading when picked again", async () => {
  let published = false;
  const fetch: FetchLike = async () =>
    new Response(published ? RANGE_WITH_NOV_8 : RANGE, { status: 200 });
  renderDay(fetch);
  pickCalendarDay("2026-11-08");
  expect((await shownHeight(PAST_DAY_MISSING_TEXT)).textContent).toBe(PAST_DAY_MISSING_TEXT);

  published = true;
  pickCalendarDay(WINDOW_MAX);
  await shownHeight(CURRENT_HEIGHT);
  pickCalendarDay("2026-11-08");

  expect((await shownHeight(`3,70${NBSP}m`)).textContent).toBe(`3,70${NBSP}m`);
  expect(screen.getByTestId("past-day-date-line").textContent).toBe(
    "domingo 08/11/2026 lectura de la mañana",
  );
});

test("a slow answer for an earlier pick does not replace the newer pick", async () => {
  const slow = deferredResponse();
  let calls = 0;
  const fetch: FetchLike = async () => {
    calls += 1;
    return calls === 2 ? slow.promise : new Response(RANGE_WITH_NOV_8, { status: 200 });
  };
  renderDay(fetch);
  pickCalendarDay("2026-11-08");
  pickCalendarDay("2026-11-07");
  expect((await shownHeight(`3,53${NBSP}m`)).textContent).toBe(`3,53${NBSP}m`);

  await act(async () => {
    slow.resolve(new Response(RANGE_WITH_NOV_8, { status: 200 }));
    await flushPendingWork();
  });

  expect(screen.getByTestId("river-height").textContent).toBe(`3,53${NBSP}m`);
  expect(screen.getByTestId("past-day-date-line").textContent).not.toContain("08/11");
  expect(screen.getByTestId("river-height").textContent).not.toContain("3,70");
});

test("Elegir applies the picked day to the headline and leaves it unchanged until then", async () => {
  renderDay(readingFetch(RANGE));
  const before = screen.getByTestId("river-height").textContent;

  fireEvent.click(dateField());
  fireEvent.click(calendarDay(DAY_WITH_HEIGHT));

  expect(screen.getByTestId("river-height").textContent).toBe(before);
  expect(screen.queryByTestId("past-day-date-line")).toBeNull();
  expect(dateField().textContent).toBe(PAST_DAY_DATE_PLACEHOLDER);

  fireEvent.click(applyButton());

  const dateLine = await screen.findByTestId("past-day-date-line");
  const height = screen.getByTestId("river-height");
  const comparison = screen.getByTestId("past-day-comparison");
  expect(dateField().textContent).toBe("02/11/2026");
  expect(height.textContent).toBe(`4,00${NBSP}m`);
  expect(dateLine.textContent).toBe("lunes 02/11/2026 lectura de la mañana");
  expect(comparison.textContent).toBe(`+0,22${NBSP}m respecto del 01/11`);
  expect(document.body.textContent).not.toContain("Altura del");
  expect(follows(dateLine, height)).toBe(true);
  expect(follows(height, comparison)).toBe(true);
});

test("a day without a reading puts Sin dato in the headline and never a zero or a neighbour", async () => {
  renderDay(readingFetch(RANGE));
  pickCalendarDay("2026-11-03");

  const height = await shownHeight(PAST_DAY_MISSING_TEXT);
  expect(height.textContent).toBe(PAST_DAY_MISSING_TEXT);
  expect(height.textContent).not.toContain("0,00");
  expect(height.textContent).not.toContain("4,00");
  expect(height.textContent).not.toContain("3,53");
  expect(height.textContent).not.toContain("3,65");
  expect(screen.queryByTestId("past-day-comparison")).toBeNull();
  expect(screen.getByTestId("past-day-date-line").textContent).toBe(
    "martes 03/11/2026 lectura de la mañana",
  );
});

test("a past day hides the range and the alerts", async () => {
  renderDay(readingFetch(RANGE));
  const section = heightSection();
  expect(section.querySelector("[data-testid='river-band']")).not.toBeNull();
  expect(section.querySelector("[data-testid='river-status']")).not.toBeNull();

  pickCalendarDay(DAY_WITH_HEIGHT);
  await screen.findByTestId("past-day-date-line");

  expect(section.querySelector("[data-testid='river-band']")).toBeNull();
  expect(section.querySelector("[data-testid='river-status']")).toBeNull();
  expect(section.querySelector("[role='alert']")).toBeNull();
  expect(screen.getByRole("button", { name: PAST_DAY_RETURN_LABEL })).not.toBeNull();
});

test("a past day hides the morning reading and the trend", async () => {
  renderDay(readingFetch(RANGE));
  const section = heightSection();
  expect(section.querySelector(".river-morning")).not.toBeNull();
  expect(screen.getByTestId("river-trend")).not.toBeNull();

  pickCalendarDay(DAY_WITH_HEIGHT);
  await screen.findByTestId("past-day-date-line");

  expect(section.querySelector(".river-morning")).toBeNull();
  expect(screen.queryByTestId("river-trend")).toBeNull();
});

test("at 23:59 ART the calendar includes today and the day 30 days back, not tomorrow", () => {
  const clock = () => new Date("2026-11-10T02:59:00.000Z");
  renderDay(readingFetch(RANGE), { now: clock });
  fireEvent.click(dateField());

  expect(calendarDay(WINDOW_MAX).disabled).toBe(false);
  expect(calendarDay("2026-11-10").disabled).toBe(true);
  fireEvent.click(buttonNamed(PAST_DAY_PREVIOUS_MONTH_LABEL));
  expect(calendarDay(WINDOW_MIN).disabled).toBe(false);
  expect(calendarDay(FETCH_START).disabled).toBe(true);
});

test("at 00:00 ART the calendar rolls to the new ART day", () => {
  const clock = () => new Date("2026-11-10T03:00:00.000Z");
  renderDay(readingFetch(RANGE), { now: clock });
  fireEvent.click(dateField());

  expect(calendarDay("2026-11-10").disabled).toBe(false);
  expect(calendarDay("2026-11-11").disabled).toBe(true);
  fireEvent.click(buttonNamed(PAST_DAY_PREVIOUS_MONTH_LABEL));
  expect(calendarDay("2026-10-11").disabled).toBe(false);
  expect(calendarDay(WINDOW_MIN).disabled).toBe(true);
});

test("at 21:00 ART, when UTC is already the next day, the calendar still uses the ART date", () => {
  const clock = () => new Date("2026-11-10T00:00:00.000Z");
  renderDay(readingFetch(RANGE), { now: clock });
  fireEvent.click(dateField());

  expect(calendarDay(WINDOW_MAX).disabled).toBe(false);
  expect(calendarDay("2026-11-10").disabled).toBe(true);
  fireEvent.click(buttonNamed(PAST_DAY_PREVIOUS_MONTH_LABEL));
  expect(calendarDay(WINDOW_MIN).disabled).toBe(false);
  expect(calendarDay(FETCH_START).disabled).toBe(true);
});

test.each(CITIES)("applying a past day shows that day's height for $name", async (city) => {
  const requested: string[] = [];
  renderDay(recordFetch(requested, rangeSeries(city.seriesId)), { city });
  pickCalendarDay(DAY_WITH_HEIGHT);

  expect((await shownHeight(`4,00${NBSP}m`)).textContent).toBe(`4,00${NBSP}m`);
  expect(screen.getByTestId("past-day-date-line").textContent).toBe(
    "lunes 02/11/2026 lectura de la mañana",
  );
  expect(requested.some((url) => url.includes(`/series/${city.seriesId}/`))).toBe(true);
});

test("from today the previous arrow goes to yesterday and the next arrow stays disabled", async () => {
  renderDay(readingFetch(RANGE));
  const today = screen.getByTestId("river-height").textContent ?? "";
  expect(previousButton().disabled).toBe(false);
  expect(nextButton().disabled).toBe(true);

  fireEvent.click(previousButton());

  expect(dateField().textContent).toBe("08/11/2026");
  expect((await shownHeight(PAST_DAY_MISSING_TEXT)).textContent).toBe(PAST_DAY_MISSING_TEXT);
  expect(nextButton().disabled).toBe(false);

  fireEvent.click(nextButton());

  expect(dateField().textContent).toBe(PAST_DAY_DATE_PLACEHOLDER);
  expect((await shownHeight(today)).textContent).toBe(today);
  expect(nextButton().disabled).toBe(true);
  expect(previousButton().disabled).toBe(false);
});

test("reopening the calendar highlights the applied day", async () => {
  renderDay(readingFetch(RANGE));
  pickCalendarDay(DAY_WITH_HEIGHT);
  await shownHeight(`4,00${NBSP}m`);

  fireEvent.click(dateField());

  expect(calendarDay(DAY_WITH_HEIGHT).getAttribute("aria-pressed")).toBe("true");
  expect(calendarDay(DAY_WITH_HEIGHT).getAttribute("data-selected")).toBe("true");
});

test("Volver a hoy restores the headline, the range and the alerts", async () => {
  renderDay(readingFetch(RANGE));
  const section = heightSection();
  const before = section.innerHTML;

  pickCalendarDay(DAY_WITH_HEIGHT);
  await screen.findByTestId("past-day-date-line");
  expect(section.innerHTML).not.toBe(before);

  fireEvent.click(screen.getByRole("button", { name: PAST_DAY_RETURN_LABEL }));

  expect(section.innerHTML).toBe(before);
  expect(screen.queryByTestId("past-day-date-line")).toBeNull();
  expect(screen.queryByRole("button", { name: PAST_DAY_RETURN_LABEL })).toBeNull();
  expect(dateField().textContent).toBe(PAST_DAY_DATE_PLACEHOLDER);
});

test("the day calendar and the date line stay within a 360 px width", () => {
  const css = readFileSync(`${process.cwd()}/src/app/globals.css`, "utf8");

  expect(css).toContain("--touch-target: 2.75rem");
  expect(ruleBody(css, ".river-past-day-calendar")).toContain("left: 0");
  expect(ruleBody(css, ".river-past-day-calendar")).toContain("right: 0");
  expect(ruleBody(css, ".river-past-day-controls")).toContain("position: relative");
  expect(ruleBody(css, ".river-past-day-picker")).not.toContain("position");
  expect(css).toContain("grid-template-columns: repeat(7, minmax(0, 1fr))");
  expect(ruleBody(css, ".river-past-date-line")).toContain("overflow-wrap: anywhere");
  expect(ruleBody(css, ".retry-button")).toContain("max-width: 100%");
  expect(ruleBody(css, ".retry-button")).toContain("min-height: var(--touch-target)");
  expect(ruleBody(css, ".river-past-day-apply,\n.river-past-return")).toContain("max-width: 100%");

  renderDay(readingFetch(RANGE));
  fireEvent.click(dateField());
  const dialog = screen.getByRole("dialog", { name: PAST_DAY_CALENDAR_LABEL });
  expect(dialog.contains(applyButton())).toBe(true);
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
  revealCalendarDay(day);
  fireEvent.click(calendarDay(day));
  fireEvent.click(applyButton());
}

function revealCalendarDay(day: string): void {
  const label = formatDayMonthYear(day);
  for (let step = 0; step < 3; step += 1) {
    if (screen.queryByRole("button", { name: label }) !== null) {
      return;
    }
    fireEvent.click(buttonNamed(PAST_DAY_PREVIOUS_MONTH_LABEL));
  }
}

function applyButton(): HTMLButtonElement {
  return buttonNamed(PAST_DAY_APPLY_LABEL);
}

function renderDay(fetch: FetchLike, options: { city?: City; now?: () => Date } = {}): void {
  render(<PastDayHarness fetch={fetch} city={options.city ?? CITY} now={options.now ?? now} />);
}

function PastDayHarness(props: {
  fetch: FetchLike;
  city: City;
  now: () => Date;
  refreshTick?: number;
}) {
  const applied = useAppliedPastDay();
  return (
    <>
      <RiverStatusPage
        view={todayView(props.city)}
        onRetry={() => undefined}
        past={applied.shown}
        onReturnToday={applied.onReturnToday}
      />
      <PastDayHeight
        city={props.city}
        fetch={props.fetch}
        now={props.now}
        selection={applied.selection}
        onPresentation={applied.onPresentation}
        refreshTick={props.refreshTick}
      />
    </>
  );
}

test("incrementing refreshTick advances the selectable window, updates a selected past day, and keeps it on HTTP 500", async () => {
  // Arrange
  let currentNow = NOW;
  const nowFn = () => currentNow;
  const updatedRange = rawSeries([
    ...RANGE_VALUES.filter((point) => !point.timestart.startsWith("2026-11-02")).map((point) =>
      rawObservation(point),
    ),
    rawObservation({ timestart: "2026-11-02T03:00:00.000Z", valorText: "4.45" }),
    rawObservation({ timestart: "2026-11-10T03:00:00.000Z", valorText: "4.60" }),
  ]);
  const refreshGate = deferredResponse();
  const failureGate = deferredResponse();
  let phase: "initial" | "refresh" | "fail" = "initial";
  let calls = 0;
  const fetch: FetchLike = async () => {
    calls += 1;
    if (phase === "initial") {
      return new Response(RANGE, { status: 200 });
    }
    if (phase === "refresh") {
      return await refreshGate.promise;
    }
    return await failureGate.promise;
  };
  const { rerender } = render(
    <PastDayHarness fetch={fetch} city={CITY} now={nowFn} refreshTick={0} />,
  );
  pickCalendarDay(DAY_WITH_HEIGHT);
  await shownHeight(`4,00${NBSP}m`);
  const callsBeforeRefresh = calls;

  // Act: advance clock to next day and refresh
  currentNow = new Date("2026-11-10T18:00:00.000Z");
  phase = "refresh";
  rerender(<PastDayHarness fetch={fetch} city={CITY} now={nowFn} refreshTick={1} />);
  expect(calls).toBe(callsBeforeRefresh + 1);
  expect(screen.getByTestId("river-height").textContent).toBe(`4,00${NBSP}m`);
  await act(async () => {
    refreshGate.resolve(new Response(updatedRange, { status: 200 }));
    await flushPendingWork();
  });

  // Assert: selected day updated and window rolled forward to 2026-11-10
  await shownHeight(`4,45${NBSP}m`);
  fireEvent.click(dateField());
  expect(calendarDay("2026-11-10").disabled).toBe(false);
  fireEvent.keyDown(document, { key: "Escape" });

  // Act: failing refresh
  phase = "fail";
  rerender(<PastDayHarness fetch={fetch} city={CITY} now={nowFn} refreshTick={2} />);
  expect(calls).toBe(callsBeforeRefresh + 2);
  await act(async () => {
    failureGate.resolve(new Response("error", { status: 500 }));
    await flushPendingWork();
  });

  // Assert: updated selected past day preserved without error takeover
  expect(calls).toBe(callsBeforeRefresh + 2);
  expect(screen.getByTestId("river-height").textContent).toBe(`4,45${NBSP}m`);
  expect(screen.queryByTestId("past-day-error")).toBeNull();
});

test("recovers from initial past-day-error on refreshTick and clears previous city's answer on city change", async () => {
  // Arrange
  const corrientes = requireCity("corrientes");
  const corrientesGate = deferredResponse();
  let pasoMode: "fail" | "ok" = "fail";
  const fetch: FetchLike = async (url) => {
    if (url.includes(`/series/${corrientes.seriesId}/`)) {
      return await corrientesGate.promise;
    }
    if (pasoMode === "fail") {
      return new Response("error", { status: 500 });
    }
    return new Response(RANGE, { status: 200 });
  };
  const { rerender } = render(
    <PastDayHarness fetch={fetch} city={CITY} now={now} refreshTick={0} />,
  );
  pickCalendarDay(DAY_WITH_HEIGHT);
  expect(await screen.findByTestId("past-day-error")).toBeTruthy();

  // Act: refresh recovers from initial failure
  pasoMode = "ok";
  rerender(<PastDayHarness fetch={fetch} city={CITY} now={now} refreshTick={1} />);
  await shownHeight(`4,00${NBSP}m`);
  expect(screen.queryByTestId("past-day-error")).toBeNull();

  // Act: switch city while the same day remains selected
  rerender(<PastDayHarness fetch={fetch} city={corrientes} now={now} refreshTick={1} />);

  // Assert: Paso's height is not leaked onto Corrientes while Corrientes loads
  expect(screen.getByTestId("river-height").textContent).not.toContain("4,00");
  expect(screen.queryByTestId("past-day-date-line")).toBeNull();
  await act(async () => {
    corrientesGate.resolve(new Response(rangeSeries(corrientes.seriesId), { status: 200 }));
    await flushPendingWork();
  });
  await shownHeight(`4,00${NBSP}m`);
});

function todayView(city: City = CITY): ReadingPageView {
  const view = buildRiverPageView(
    pageInput({
      reading: reading({ height: "6,50", calendarDate: "2026-11-09" }),
      trendBase: reading({ height: "6,40", calendarDate: "2026-11-08" }),
      now: NOW,
      levels: city.levels,
      stationSlug: "paso-de-la-patria",
    }),
  );
  if (view.kind !== "reading") {
    throw new Error("expected a reading");
  }
  return view;
}

async function shownHeight(text: string): Promise<HTMLElement> {
  await waitFor(() => {
    expect(screen.getByTestId("river-height").textContent).toBe(text);
  });
  const height = screen.getByTestId("river-height");
  if (!(height instanceof HTMLElement)) {
    throw new Error("height is missing");
  }
  return height;
}

function heightSection(): HTMLElement {
  const section = document.getElementById("lectura-actual");
  if (section === null) {
    throw new Error("height block is missing");
  }
  return section;
}

function follows(earlier: Element, later: Element): boolean {
  return (earlier.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

function ruleBody(css: string, selector: string): string {
  const start = css.indexOf(`${selector} {`);
  const open = css.indexOf("{", start);
  const close = css.indexOf("}", open);
  if (start < 0 || open < 0 || close < 0) {
    throw new Error(`missing ${selector}`);
  }
  return css.slice(open + 1, close);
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
