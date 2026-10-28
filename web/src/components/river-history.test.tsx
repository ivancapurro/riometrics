// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { artCalendarDate, morningAnchor } from "../lib/art-time";
import {
  HISTORY_DEFAULT_PERIOD_DAYS,
  HISTORY_EMPTY_PERIOD_TEXT,
  HISTORY_GAP_TEXT,
  HISTORY_SOURCE_TEXT,
  HISTORY_TITLE,
  MS_PER_HOUR,
  MS_PER_MINUTE,
} from "../lib/constants";
import { formatHistoryPeriodLabel } from "../lib/history-copy";
import type { FetchLike } from "../lib/types";
import { rawObservation, rawSeries } from "../test/builders";
import { RiverHistory } from "./river-history";

const NOW = new Date("2026-10-22T18:00:00.000Z");
const now = () => NOW;

const SUMMARY_30 = "En este período: máximo 5,50\u00A0m el 10/10; mínimo 4,00\u00A0m el 22/09.";
const SUMMARY_90 = "En este período: máximo 5,50\u00A0m el 10/10; mínimo 2,00\u00A0m el 21/09.";
const SUMMARY_365 = "En este período: máximo 5,50\u00A0m el 10/10; mínimo 1,50\u00A0m el 01/07.";

const PERIOD_BODY = seriesBody([
  { date: "2026-07-01", meters: "1.50" },
  { date: "2026-09-21", meters: "2.00" },
  { date: "2026-09-22", meters: "4.00" },
  { date: "2026-10-10", meters: "5.50" },
  { date: "2026-10-22", meters: "5.10" },
]);

afterEach(() => {
  cleanup();
});

test("the chart opens on 30 days with the alert and evacuation labels", async () => {
  render(<RiverHistory fetch={okFetch(PERIOD_BODY)} now={now} />);

  expect((await screen.findByTestId("history-summary")).textContent).toBe(SUMMARY_30);
  expect(periodButton(HISTORY_DEFAULT_PERIOD_DAYS).getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByRole("heading", { name: HISTORY_TITLE }).textContent).toBe(HISTORY_TITLE);
  expect(document.body.textContent).toContain("Alerta 6,50\u00A0m");
  expect(document.body.textContent).toContain("Evacuación 7,00\u00A0m");
  expect(screen.getByTestId("series-level-650")).toBeTruthy();
  expect(screen.getByTestId("series-level-700")).toBeTruthy();
  expect(document.body.textContent).toContain(HISTORY_SOURCE_TEXT);
});

test("choosing 90 days recalculates the summary for those 90 days", async () => {
  render(<RiverHistory fetch={okFetch(PERIOD_BODY)} now={now} />);
  await screen.findByTestId("history-summary");

  fireEvent.click(periodButton(90));

  expect(screen.getByTestId("history-summary").textContent).toBe(SUMMARY_90);
  expect(periodButton(90).getAttribute("aria-pressed")).toBe("true");
});

test("choosing 365 days recalculates the summary for those 365 days", async () => {
  render(<RiverHistory fetch={okFetch(PERIOD_BODY)} now={now} />);
  await screen.findByTestId("history-summary");

  fireEvent.click(periodButton(365));

  expect(screen.getByTestId("history-summary").textContent).toBe(SUMMARY_365);
});

test("the history section requests 365 days once and slices periods locally", async () => {
  const seen: string[] = [];
  const fetch: FetchLike = async (url, init) => {
    seen.push(url);
    expect(init.credentials).toBe("omit");
    expect(init.referrerPolicy).toBe("no-referrer");
    return new Response(PERIOD_BODY, { status: 200 });
  };
  render(<RiverHistory fetch={fetch} now={now} />);
  await screen.findByTestId("history-summary");

  fireEvent.click(periodButton(90));
  fireEvent.click(periodButton(365));

  expect(seen).toHaveLength(1);
  const url = new URL(seen[0] ?? "");
  expect(url.protocol).toBe("https:");
  expect(url.searchParams.get("timestart")).toBe("2025-10-22");
  expect(url.searchParams.get("timeend")).toBe("2026-10-22");
  expect(screen.getByTestId("history-summary").textContent).toBe(SUMMARY_365);
});

test("a missing day breaks the line and says so", async () => {
  const body = seriesBody([
    { date: "2026-10-18", meters: "4.10" },
    { date: "2026-10-19", meters: "4.20" },
    { date: "2026-10-21", meters: "4.40" },
    { date: "2026-10-22", meters: "4.50" },
  ]);
  render(<RiverHistory fetch={okFetch(body)} now={now} />);
  await screen.findByTestId("history-summary");

  expect(screen.getAllByTestId("series-segment")).toHaveLength(2);
  expect(screen.getByTestId("history-gap").textContent).toBe(HISTORY_GAP_TEXT);
  expect(screen.queryByTestId("series-point-2026-10-20")).toBeNull();
});

test("consecutive days draw one line and hide the gap note", async () => {
  const body = seriesBody([
    { date: "2026-10-20", meters: "4.00" },
    { date: "2026-10-21", meters: "4.10" },
    { date: "2026-10-22", meters: "4.20" },
  ]);
  render(<RiverHistory fetch={okFetch(body)} now={now} />);
  await screen.findByTestId("history-summary");

  expect(screen.getAllByTestId("series-segment")).toHaveLength(1);
  expect(screen.queryByTestId("history-gap")).toBeNull();
});

test("tapping 6,50 m says Alerta and 7,00 m says Evacuación", async () => {
  const body = seriesBody([
    { date: "2026-10-21", meters: "7.00" },
    { date: "2026-10-22", meters: "6.50" },
  ]);
  render(<RiverHistory fetch={okFetch(body)} now={now} />);
  await screen.findByTestId("history-summary");

  fireEvent.click(screen.getByTestId("series-point-2026-10-22"));
  expect(screen.getByTestId("history-point").textContent).toBe("22/10: 6,50\u00A0m (Alerta)");

  fireEvent.click(screen.getByTestId("series-point-2026-10-21"));
  expect(screen.getByTestId("history-point").textContent).toBe("21/10: 7,00\u00A0m (Evacuación)");
});

test("ArrowRight selects a point from the keyboard", async () => {
  render(<RiverHistory fetch={okFetch(PERIOD_BODY)} now={now} />);
  await screen.findByTestId("history-summary");

  fireEvent.keyDown(screen.getByTestId("series-chart"), { key: "ArrowRight" });

  expect(screen.getByTestId("history-point").textContent).toBe("22/09: 4,00\u00A0m (Normal)");
});

test("a stale reading is drawn on its own date and not as today", async () => {
  const readingDate = "2026-10-21";
  const staleNow = new Date(
    morningAnchor(readingDate).getTime() + 34 * MS_PER_HOUR + MS_PER_MINUTE,
  );
  const body = seriesBody([{ date: readingDate, meters: "5.20" }]);
  render(<RiverHistory fetch={okFetch(body)} now={() => staleNow} />);
  await screen.findByTestId(`series-point-${readingDate}`);

  expect(screen.queryByTestId(`series-point-${artCalendarDate(staleNow)}`)).toBeNull();
});

test("a rejected reading is not drawn", async () => {
  const body = rawSeries([
    rawObservation({ timestart: "2026-10-22T09:00:00.000Z", valorText: "5.10" }),
    rawObservation({ timestart: "2026-10-21T09:00:00.000Z", valorText: "1e1" }),
    rawObservation({ timestart: "2026-10-20T09:00:00.000Z", valorText: "4.00", seriesId: 99 }),
  ]);
  render(<RiverHistory fetch={okFetch(body)} now={now} />);
  await screen.findByTestId("series-point-2026-10-22");

  expect(screen.queryByTestId("series-point-2026-10-21")).toBeNull();
  expect(screen.queryByTestId("series-point-2026-10-20")).toBeNull();
});

test("a period with no readings says Sin lecturas del INA en este período", async () => {
  const body = seriesBody([{ date: "2026-07-01", meters: "1.50" }]);
  render(<RiverHistory fetch={okFetch(body)} now={now} />);

  expect((await screen.findByTestId("history-empty")).textContent).toBe(HISTORY_EMPTY_PERIOD_TEXT);
  expect(screen.queryByTestId("series-chart")).toBeNull();

  fireEvent.click(periodButton(365));

  expect((await screen.findByTestId("history-summary")).textContent).toBe(
    "En este período: máximo 1,50\u00A0m el 01/07; mínimo 1,50\u00A0m el 01/07.",
  );
});

test("while the history request is pending the chart is not drawn", () => {
  const pending: FetchLike = async (_url, init) => hang(init.signal);
  render(<RiverHistory fetch={pending} now={now} timeoutMs={5_000} />);

  expect(screen.getByRole("heading", { name: HISTORY_TITLE })).toBeTruthy();
  expect(screen.queryByTestId("series-chart")).toBeNull();
  expect(screen.queryByTestId("history-error")).toBeNull();
});

function okFetch(body: string): FetchLike {
  return async () => new Response(body, { status: 200 });
}

function periodButton(days: number): HTMLElement {
  const label = formatHistoryPeriodLabel(days);
  const button = screen.getAllByRole("button").find((item) => item.textContent === label);
  if (button === undefined) {
    throw new Error(`missing period button ${label}`);
  }
  return button;
}

function seriesBody(rows: readonly { date: string; meters: string }[]): string {
  return rawSeries(
    rows.map((row) =>
      rawObservation({ timestart: `${row.date}T09:00:00.000Z`, valorText: row.meters }),
    ),
  );
}

function hang(signal: AbortSignal | null | undefined): Promise<Response> {
  return new Promise((_resolve, reject) => {
    if (signal === undefined || signal === null) {
      reject(new Error("missing AbortSignal"));
      return;
    }
    signal.addEventListener(
      "abort",
      () => {
        reject(signal.reason);
      },
      { once: true },
    );
  });
}
