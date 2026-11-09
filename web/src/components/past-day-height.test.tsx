// @vitest-environment happy-dom

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";

import {
  PAST_DAY_ERROR_TEXT,
  PAST_DAY_MISSING_TEXT,
  PAST_DAY_NEXT_LABEL,
  PAST_DAY_PREVIOUS_LABEL,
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
const SERIES_PATH = "/a5/obs/puntual/series/18/observaciones";
const NBSP = NUMBER_UNIT_SEPARATOR;
const now = () => NOW;

const WEEK = rawSeries([
  rawObservation({ timestart: "2026-11-02T03:00:00.000Z", valorText: "4.00" }),
  rawObservation({ timestart: "2026-11-07T03:00:00.000Z", valorText: "3.53" }),
  rawObservation({ timestart: "2026-11-09T03:00:00.000Z", valorText: "3.65" }),
]);

afterEach(() => {
  cleanup();
});

test("the day starts empty, inside the last seven ART days, with the arrows disabled", async () => {
  const requested: string[] = [];
  render(<PastDayHeight city={cityFactory()} fetch={recordFetch(requested, WEEK)} now={now} />);

  const input = screen.getByTestId("past-day-date");
  await waitFor(() => {
    expect(requested).toHaveLength(1);
  });
  const url = new URL(requested[0] ?? "");

  expect(input).toBeInstanceOf(HTMLInputElement);
  expect((input as HTMLInputElement).value).toBe("");
  expect((input as HTMLInputElement).min).toBe(WINDOW_MIN);
  expect((input as HTMLInputElement).max).toBe(WINDOW_MAX);
  expect(input.getAttribute("type")).toBe("date");
  expect(url.pathname).toBe(SERIES_PATH);
  expect(url.searchParams.get("timestart")).toBe(WINDOW_MIN);
  expect(url.searchParams.get("timeend")).toBe(WINDOW_MAX);
  expect(previousButton().disabled).toBe(true);
  expect(nextButton().disabled).toBe(true);
  expect(screen.queryByTestId("past-day-height")).toBeNull();
  expect(screen.queryByTestId("past-day-missing")).toBeNull();
  expect(screen.queryByTestId("past-day-comparison")).toBeNull();
});

test("a picked morning reading shows its height and the difference from the latest day", async () => {
  render(<PastDayHeight city={cityFactory()} fetch={readingFetch(WEEK)} now={now} />);
  fireEvent.change(screen.getByTestId("past-day-date"), { target: { value: "2026-11-02" } });

  const card = screen.getByTestId("past-day");
  expect((await within(card).findByTestId("past-day-height")).textContent).toBe(
    `Altura del 02/11 (lectura de la mañana): 4,00${NBSP}m`,
  );
  expect(within(card).getByTestId("past-day-comparison").textContent).toBe(
    `+0,35${NBSP}m respecto del 09/11`,
  );
  expect(card.textContent).not.toContain("Medido el");
  expect(card.textContent).not.toContain("Alerta");
  expect(within(card).queryByTestId("river-status")).toBeNull();
});

test("the arrows move one day and a day without a reading says so", async () => {
  render(<PastDayHeight city={cityFactory()} fetch={readingFetch(WEEK)} now={now} />);
  fireEvent.change(dateInput(), { target: { value: WINDOW_MIN } });
  await screen.findByTestId("past-day-height");

  expect(previousButton().disabled).toBe(true);
  expect(nextButton().disabled).toBe(false);
  fireEvent.click(nextButton());

  expect(dateInput().value).toBe("2026-11-03");
  expect(screen.getByTestId("past-day-missing").textContent).toBe(PAST_DAY_MISSING_TEXT);
  expect(screen.queryByTestId("past-day-height")).toBeNull();
  expect(screen.getByTestId("past-day").textContent).not.toContain("4,00");
  expect(screen.getByTestId("past-day").textContent).not.toContain("3,53");

  fireEvent.change(dateInput(), { target: { value: WINDOW_MAX } });
  expect(nextButton().disabled).toBe(true);
  expect(previousButton().disabled).toBe(false);
  expect(screen.getByTestId("past-day-height").textContent).toContain("09/11");
  expect(screen.queryByTestId("past-day-comparison")).toBeNull();
  expect(screen.getByTestId("past-day").textContent).not.toContain("igual que");
});

test("a day picked while INA is still answering does not say the day is missing", async () => {
  const pending = deferredResponse();
  const fetch: FetchLike = async () => pending.promise;
  render(<PastDayHeight city={cityFactory()} fetch={fetch} now={now} />);
  fireEvent.change(dateInput(), { target: { value: "2026-11-08" } });

  expect(screen.queryByTestId("past-day-missing")).toBeNull();
  expect(screen.queryByTestId("past-day-height")).toBeNull();

  await act(async () => {
    pending.resolve(new Response(WEEK, { status: 200 }));
    await flushPendingWork();
  });

  expect(screen.getByTestId("past-day-missing").textContent).toBe(PAST_DAY_MISSING_TEXT);
  expect(screen.queryByTestId("past-day-height")).toBeNull();
});

test("a failed INA read does not call the day empty, and Reintentar reads it again", async () => {
  let calls = 0;
  const fetch: FetchLike = async () => {
    calls += 1;
    if (calls === 1) {
      return new Response("no", { status: 500 });
    }
    return new Response(WEEK, { status: 200 });
  };
  render(<PastDayHeight city={cityFactory()} fetch={fetch} now={now} />);
  fireEvent.change(dateInput(), { target: { value: "2026-11-07" } });

  expect((await screen.findByTestId("past-day-error")).textContent).toBe(PAST_DAY_ERROR_TEXT);
  expect(screen.queryByTestId("past-day-missing")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: RETRY_LABEL }));

  expect((await screen.findByTestId("past-day-height")).textContent).toContain(`3,53${NBSP}m`);
  expect(screen.getByTestId("past-day-comparison").textContent).toBe(
    `\u22120,12${NBSP}m respecto del 09/11`,
  );
  expect(calls).toBe(2);
});

function dateInput(): HTMLInputElement {
  const input = screen.getByTestId("past-day-date");
  if (!(input instanceof HTMLInputElement)) {
    throw new Error("past day control is not a date input");
  }
  return input;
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
