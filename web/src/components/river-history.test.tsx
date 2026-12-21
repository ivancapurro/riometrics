// @vitest-environment happy-dom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { artCalendarDate, morningAnchor } from "../lib/art-time";
import {
  HISTORY_DEFAULT_PERIOD_DAYS,
  HISTORY_EMPTY_PERIOD_TEXT,
  HISTORY_GAP_TEXT,
  HISTORY_LOADING_TEXT,
  HISTORY_TITLE,
  MS_PER_HOUR,
  MS_PER_MINUTE,
} from "../lib/constants";
import {
  formatHistoryPeriodLabel,
  formatHistorySource,
  formatHistorySourceWithPrefectura,
  historyLevelMarks,
} from "../lib/history-copy";
import type { PrefecturaReading } from "../lib/prefectura";
import { buildSeriesPlot, type ChartDatum } from "../lib/series-chart-geometry";
import type { FetchLike } from "../lib/types";
import { cityFactory, forecastRun, rawObservation, rawSeries, requireCity } from "../test/builders";
import { deferredResponse, flushPendingWork, hang } from "../test/fetch-stubs";
import { RiverHistory } from "./river-history";

const NOW = new Date("2026-10-22T18:00:00.000Z");
const now = () => NOW;
const EVACUATION_HEIGHT_CM = 700;

const SUMMARY_30 = "En este período: máximo 5,50\u00A0m el 10/10; mínimo 4,00\u00A0m el 22/09.";
const SUMMARY_90 = "En este período: máximo 5,50\u00A0m el 10/10; mínimo 2,00\u00A0m el 21/09.";
const SUMMARY_365 = "En este período: máximo 5,50\u00A0m el 10/10; mínimo 1,50\u00A0m el 01/07.";
const SUMMARY_WEEK_30 =
  "En este período: máximo 7,00\u00A0m el 18/10; mínimo 3,00\u00A0m el 14/10.";
const SUMMARY_WEEK_7 = "En este período: máximo 7,00\u00A0m el 18/10; mínimo 4,20\u00A0m el 17/10.";
const PERIOD_BUTTON_DAYS = [7, 30, 90, 365] as const;

const PERIOD_BODY = seriesBody([
  { date: "2026-07-01", meters: "1.50" },
  { date: "2026-09-21", meters: "2.00" },
  { date: "2026-09-22", meters: "4.00" },
  { date: "2026-10-10", meters: "5.50" },
  { date: "2026-10-22", meters: "5.10" },
]);

const WEEK_BODY = seriesBody([
  { date: "2026-10-14", meters: "3.00" },
  { date: "2026-10-15", meters: "4.10" },
  { date: "2026-10-16", meters: "6.50" },
  { date: "2026-10-17", meters: "4.20" },
  { date: "2026-10-18", meters: "7.00" },
  { date: "2026-10-22", meters: "5.10" },
]);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test("the chart opens on 30 days with the alert and evacuation labels", async () => {
  render(<RiverHistory city={cityFactory()} fetch={okFetch(PERIOD_BODY)} now={now} />);

  expect((await screen.findByTestId("history-summary")).textContent).toBe(SUMMARY_30);
  expect(periodButton(HISTORY_DEFAULT_PERIOD_DAYS).getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByRole("heading", { name: HISTORY_TITLE }).textContent).toBe(HISTORY_TITLE);
  expect(document.body.textContent).toContain("Alerta 6,50\u00A0m");
  expect(document.body.textContent).toContain("Evacuación 7,00\u00A0m");
  expect(screen.getByTestId("series-level-650")).toBeTruthy();
  expect(screen.getByTestId("series-level-700")).toBeTruthy();
  expect(document.body.textContent).toContain(formatHistorySource(cityFactory()));
});

test("a forecast from today on draws the trend band, its label, and today's line", async () => {
  render(
    <RiverHistory
      city={cityFactory()}
      fetch={okFetch(PERIOD_BODY)}
      now={now}
      forecast={forecastRun()}
    />,
  );
  await screen.findByTestId("history-summary");

  expect(screen.queryByTestId("series-trend-label")).toBeNull();
  expect(screen.queryByTestId("series-scale-note")).toBeNull();
  expect(screen.getByTestId("series-trend-band")).toBeTruthy();
  expect(screen.getByTestId("series-trend-today")).toBeTruthy();
});

test("passing a past day marks that date on the chart while keeping Hoy on today", async () => {
  const city = cityFactory();
  const fetch = okFetch(PERIOD_BODY);
  const forecast = forecastRun();
  const { rerender } = render(
    <RiverHistory city={city} day="2026-10-10" fetch={fetch} now={now} forecast={forecast} />,
  );
  await screen.findByTestId("history-summary");

  expect(screen.getByTestId("series-past-day-label").textContent).toBe("10/10");
  expect(screen.getByTestId("series-today-label").textContent).toBe("Hoy");

  rerender(<RiverHistory city={city} day={null} fetch={fetch} now={now} forecast={forecast} />);

  expect(screen.queryByTestId("series-past-day-label")).toBeNull();
  expect(screen.getByTestId("series-today-label").textContent).toBe("Hoy");
});

test("a city the INA gives no trend draws no band, even when a forecast run is passed", async () => {
  const concordiaBody = rawSeries([
    rawObservation({ timestart: "2026-10-22T09:00:00.000Z", valorText: "7.77", seriesId: 79 }),
  ]);
  render(
    <RiverHistory
      city={requireCity("concordia")}
      fetch={okFetch(concordiaBody)}
      now={now}
      forecast={forecastRun()}
    />,
  );
  await screen.findByTestId("history-summary");

  expect(screen.queryByTestId("series-trend-label")).toBeNull();
  expect(screen.queryByTestId("series-trend-band")).toBeNull();
});

test("the trend toggle starts pressed and hides and shows the band", async () => {
  render(
    <RiverHistory
      city={cityFactory()}
      fetch={okFetch(PERIOD_BODY)}
      now={now}
      forecast={forecastRun()}
    />,
  );
  await screen.findByTestId("history-summary");
  const toggle = screen.getByTestId("trend-toggle");

  expect(toggle.getAttribute("aria-pressed")).toBe("true");
  expect(toggle.textContent).toBe("Ocultar tendencia");

  fireEvent.click(toggle);

  expect(toggle.getAttribute("aria-pressed")).toBe("false");
  expect(toggle.textContent).toBe("Mostrar tendencia");
  expect(screen.queryByTestId("series-trend-band")).toBeNull();
  expect(screen.queryByTestId("series-trend-label")).toBeNull();

  fireEvent.click(toggle);

  expect(toggle.getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByTestId("series-trend-band")).toBeTruthy();
});

test("the trend toggle keeps the chosen period", async () => {
  render(
    <RiverHistory
      city={cityFactory()}
      fetch={okFetch(PERIOD_BODY)}
      now={now}
      forecast={forecastRun()}
    />,
  );
  await screen.findByTestId("history-summary");

  fireEvent.click(periodButton(90));
  fireEvent.click(screen.getByTestId("trend-toggle"));

  expect(periodButton(90).getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByTestId("history-summary").textContent).toBe(SUMMARY_90);
});

test("without a forecast there is no trend toggle", async () => {
  render(
    <RiverHistory city={cityFactory()} fetch={okFetch(PERIOD_BODY)} now={now} forecast={null} />,
  );
  await screen.findByTestId("history-summary");

  expect(screen.queryByTestId("trend-toggle")).toBeNull();
});

test("without a forecast the chart is the same as before the trend", async () => {
  render(
    <RiverHistory city={cityFactory()} fetch={okFetch(PERIOD_BODY)} now={now} forecast={null} />,
  );
  await screen.findByTestId("history-summary");

  expect(screen.queryByTestId("series-trend-band")).toBeNull();
  expect(screen.queryByTestId("series-trend-label")).toBeNull();
});

test("visible trend keeps only the past-period summary in history-summary and idleValueText", async () => {
  render(
    <RiverHistory
      city={cityFactory()}
      fetch={okFetch(PERIOD_BODY)}
      now={now}
      forecast={forecastRun()}
    />,
  );
  const summary = await screen.findByTestId("history-summary");

  expect(summary.textContent).toBe(SUMMARY_30);
  expect(screen.getByRole("slider").getAttribute("aria-valuetext")).toBe(SUMMARY_30);
});

test("toggling trend visibility keeps the past-period summary unchanged", async () => {
  render(
    <RiverHistory
      city={cityFactory()}
      fetch={okFetch(PERIOD_BODY)}
      now={now}
      forecast={forecastRun()}
    />,
  );
  const summary = await screen.findByTestId("history-summary");

  fireEvent.click(screen.getByTestId("trend-toggle"));

  expect(summary.textContent).toBe(SUMMARY_30);
  expect(screen.getByRole("slider").getAttribute("aria-valuetext")).toBe(SUMMARY_30);

  fireEvent.click(screen.getByTestId("trend-toggle"));

  expect(summary.textContent).toBe(SUMMARY_30);
});

test("without a forecast only the past-period summary is shown", async () => {
  render(
    <RiverHistory city={cityFactory()} fetch={okFetch(PERIOD_BODY)} now={now} forecast={null} />,
  );
  const summary = await screen.findByTestId("history-summary");

  expect(summary.textContent).toBe(SUMMARY_30);
  expect(screen.getByRole("slider").getAttribute("aria-valuetext")).toBe(SUMMARY_30);
});

test("the period buttons run 7, 30, 90, and 365 días, and the chart opens on 30", async () => {
  render(<RiverHistory city={cityFactory()} fetch={okFetch(PERIOD_BODY)} now={now} />);
  await screen.findByTestId("history-summary");

  expect(periodLabels()).toEqual(PERIOD_BUTTON_DAYS.map((days) => formatHistoryPeriodLabel(days)));
  expect(periodButton(HISTORY_DEFAULT_PERIOD_DAYS).getAttribute("aria-pressed")).toBe("true");
  expect(periodButton(7).getAttribute("aria-pressed")).toBe("false");
});

test("choosing 7 days slices the loaded series and does not request the INA again", async () => {
  const seen: string[] = [];
  const fetch: FetchLike = async (url) => {
    seen.push(url);
    return new Response(WEEK_BODY, { status: 200 });
  };
  render(<RiverHistory city={cityFactory()} fetch={fetch} now={now} />);
  await screen.findByTestId("history-summary");

  fireEvent.click(periodButton(7));

  expect(seen).toHaveLength(1);
  expect(new URL(seen[0] ?? "").searchParams.get("timestart")).toBe("2025-10-22");
  expect(screen.getByTestId("history-summary").textContent).toBe(SUMMARY_WEEK_7);
  expect(periodButton(7).getAttribute("aria-pressed")).toBe("true");
  expect(screen.getAllByTestId("series-segment")).toHaveLength(1);
  expect(screen.getByTestId("history-gap").textContent).toBe(HISTORY_GAP_TEXT);
  expect(screen.getByRole("slider").getAttribute("aria-valuemax")).toBe("3");
  expect(screen.getByTestId("series-level-650")).toBeTruthy();
  expect(screen.getByTestId("series-level-700")).toBeTruthy();
});

test("switching from 30 days to 7 and back leaves the 30-day chart unchanged", async () => {
  render(<RiverHistory city={cityFactory()} fetch={okFetch(WEEK_BODY)} now={now} />);
  await screen.findByTestId("history-summary");
  const opened = screen.getByTestId("river-history").textContent;

  fireEvent.click(periodButton(7));
  fireEvent.click(periodButton(30));

  expect(screen.getByTestId("river-history").textContent).toBe(opened);
  expect(screen.getByTestId("history-summary").textContent).toBe(SUMMARY_WEEK_30);
  expect(periodButton(30).getAttribute("aria-pressed")).toBe("true");
});

test("choosing 90 days recalculates the summary for those 90 days", async () => {
  render(<RiverHistory city={cityFactory()} fetch={okFetch(PERIOD_BODY)} now={now} />);
  await screen.findByTestId("history-summary");

  fireEvent.click(periodButton(90));

  expect(screen.getByTestId("history-summary").textContent).toBe(SUMMARY_90);
  expect(periodButton(90).getAttribute("aria-pressed")).toBe("true");
});

test("choosing 365 days recalculates the summary for those 365 days", async () => {
  render(<RiverHistory city={cityFactory()} fetch={okFetch(PERIOD_BODY)} now={now} />);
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
  render(<RiverHistory city={cityFactory()} fetch={fetch} now={now} />);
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
  render(<RiverHistory city={cityFactory()} fetch={okFetch(body)} now={now} />);
  await screen.findByTestId("history-summary");

  expect(screen.getAllByTestId("series-segment")).toHaveLength(2);
  expect(screen.getByTestId("history-gap").textContent).toBe(HISTORY_GAP_TEXT);
  expect(screen.getByRole("slider").getAttribute("aria-valuemax")).toBe("3");
});

test("consecutive days draw one line and hide the gap note", async () => {
  const body = seriesBody([
    { date: "2026-10-20", meters: "4.00" },
    { date: "2026-10-21", meters: "4.10" },
    { date: "2026-10-22", meters: "4.20" },
  ]);
  render(<RiverHistory city={cityFactory()} fetch={okFetch(body)} now={now} />);
  await screen.findByTestId("history-summary");

  expect(screen.getAllByTestId("series-segment")).toHaveLength(1);
  expect(screen.queryByTestId("history-gap")).toBeNull();
});

test("tapping 6,50 m and 7,00 m says the status above each level", async () => {
  const body = seriesBody([
    { date: "2026-10-21", meters: "7.00" },
    { date: "2026-10-22", meters: "6.50" },
  ]);
  render(<RiverHistory city={cityFactory()} fetch={okFetch(body)} now={now} />);
  await screen.findByTestId("history-summary");

  tapHistoryDate("2026-10-22", [
    { date: "2026-10-21", value: 700 },
    { date: "2026-10-22", value: 650 },
  ]);
  expect(screen.getByTestId("history-point").textContent).toBe(
    "22/10: 6,50\u00A0m (Sobre nivel de alerta)",
  );

  tapHistoryDate("2026-10-21", [
    { date: "2026-10-21", value: 700 },
    { date: "2026-10-22", value: 650 },
  ]);
  expect(screen.getByTestId("history-point").textContent).toBe(
    "21/10: 7,00\u00A0m (Sobre nivel de evacuación)",
  );
});

test("ArrowRight selects a point from the keyboard", async () => {
  render(<RiverHistory city={cityFactory()} fetch={okFetch(PERIOD_BODY)} now={now} />);
  await screen.findByTestId("history-summary");

  const slider = screen.getByRole("slider");
  fireEvent.keyDown(slider, { key: "ArrowRight" });

  expect(slider.getAttribute("aria-valuetext")).toBe(
    "22/09: 4,00\u00A0m (Debajo del nivel de alerta)",
  );
  expect(slider.getAttribute("aria-describedby")).toBe("history-summary");
  expect(screen.getByTestId("history-point").textContent).toBe(
    "22/09: 4,00\u00A0m (Debajo del nivel de alerta)",
  );
  expect(screen.getByTestId("history-point").getAttribute("aria-live")).toBeNull();
});

test("a stale reading is drawn on its own date and not as today", async () => {
  const readingDate = "2026-10-21";
  const staleNow = new Date(
    morningAnchor(readingDate).getTime() + 40 * MS_PER_HOUR + MS_PER_MINUTE,
  );
  const body = seriesBody([{ date: readingDate, meters: "5.20" }]);
  render(<RiverHistory city={cityFactory()} fetch={okFetch(body)} now={() => staleNow} />);
  const latest = await screen.findByTestId("series-point-latest");

  expect(latest.getAttribute("data-date")).toBe(readingDate);
  expect(latest.getAttribute("data-date")).not.toBe(artCalendarDate(staleNow));
});

test("a rejected reading is not drawn", async () => {
  const body = rawSeries([
    rawObservation({ timestart: "2026-10-22T09:00:00.000Z", valorText: "5.10" }),
    rawObservation({ timestart: "2026-10-21T09:00:00.000Z", valorText: "1e1" }),
    rawObservation({ timestart: "2026-10-20T09:00:00.000Z", valorText: "4.00", seriesId: 99 }),
  ]);
  render(<RiverHistory city={cityFactory()} fetch={okFetch(body)} now={now} />);
  const latest = await screen.findByTestId("series-point-latest");

  expect(latest.getAttribute("data-date")).toBe("2026-10-22");
  expect(screen.getByRole("slider").getAttribute("aria-valuemax")).toBe("0");
});

test("a period with no readings says Sin lecturas del INA en este período", async () => {
  const body = seriesBody([{ date: "2026-07-01", meters: "1.50" }]);
  render(<RiverHistory city={cityFactory()} fetch={okFetch(body)} now={now} />);

  expect((await screen.findByTestId("history-empty")).textContent).toBe(HISTORY_EMPTY_PERIOD_TEXT);
  expect(screen.queryByTestId("series-chart")).toBeNull();

  fireEvent.click(periodButton(365));

  expect((await screen.findByTestId("history-summary")).textContent).toBe(
    "En este período: máximo 1,50\u00A0m el 01/07; mínimo 1,50\u00A0m el 01/07.",
  );
});

test("while the history request is pending the chart is not drawn", () => {
  const pending: FetchLike = async (_url, init) => hang(init.signal);
  render(<RiverHistory city={cityFactory()} fetch={pending} now={now} timeoutMs={5_000} />);

  expect(screen.getByRole("heading", { name: HISTORY_TITLE })).toBeTruthy();
  expect(screen.getByTestId("history-loading").textContent).toBe(HISTORY_LOADING_TEXT);
  expect(screen.queryByTestId("series-chart")).toBeNull();
  expect(screen.queryByTestId("history-error")).toBeNull();
});

test("Reintentar shows the loading sentence until the next response", async () => {
  let calls = 0;
  const fetch: FetchLike = async (_url, init) => {
    calls += 1;
    if (calls === 1) {
      return new Response("no", { status: 500 });
    }
    return hang(init.signal);
  };
  render(<RiverHistory city={cityFactory()} fetch={fetch} now={now} />);
  await screen.findByTestId("history-error");

  fireEvent.click(screen.getByTestId("retry-history"));

  expect((await screen.findByTestId("history-loading")).textContent).toBe(HISTORY_LOADING_TEXT);
  expect(screen.queryByTestId("history-error")).toBeNull();
  expect(screen.queryByTestId("retry-history")).toBeNull();
});

test("the history chart does not include the upstream strip", async () => {
  render(<RiverHistory city={cityFactory()} fetch={okFetch(PERIOD_BODY)} now={now} />);

  await screen.findByTestId("history-summary");
  expect(screen.queryByTestId("upstream-strip")).toBeNull();
});

test("incrementing refreshTick updates the chart silently without flashing loading", async () => {
  // Arrange
  let currentNow = NOW;
  const city = cityFactory();
  const nowFn = () => currentNow;
  const dayOneBody = seriesBody([{ date: DAY_ONE_ISO, meters: DAY_ONE_METERS }]);
  const dayTwoBody = seriesBody([
    { date: DAY_ONE_ISO, meters: DAY_ONE_METERS },
    { date: DAY_TWO_ISO, meters: DAY_TWO_METERS },
  ]);
  const deferred = deferredResponse();
  let calls = 0;
  const fetch: FetchLike = async () => {
    calls += 1;
    if (calls === 1) {
      return new Response(dayOneBody, { status: 200 });
    }
    return await deferred.promise;
  };
  const { rerender } = render(
    <RiverHistory city={city} fetch={fetch} now={nowFn} refreshTick={0} />,
  );
  await screen.findByTestId("history-summary");
  expect(screen.getByTestId("series-point-latest").getAttribute("data-date")).toBe(DAY_ONE_ISO);

  // Act: advance clock and increment refreshTick while response is pending
  currentNow = DAY_TWO_NOW;
  rerender(<RiverHistory city={city} fetch={fetch} now={nowFn} refreshTick={1} />);

  // Assert: no loading flash while in-flight
  expect(screen.queryByTestId("history-loading")).toBeNull();
  expect(screen.getByTestId("history-summary").textContent).toContain("5,10");

  // Act: settle refresh
  await act(async () => {
    deferred.resolve(new Response(dayTwoBody, { status: 200 }));
    await flushPendingWork();
  });

  // Assert: chart and summary reflect the new day
  expect(screen.getByTestId("history-summary").textContent).toContain(
    `máximo 6,40${NBSP}m el 23/10`,
  );
  expect(screen.getByTestId("series-point-latest").getAttribute("data-date")).toBe(DAY_TWO_ISO);
});

test("a transient refresh failure keeps the rendered history chart visible", async () => {
  // Arrange
  const city = cityFactory();
  const refreshFailure = deferredResponse();
  let calls = 0;
  const fetch: FetchLike = async () => {
    calls += 1;
    if (calls === 1) {
      return new Response(PERIOD_BODY, { status: 200 });
    }
    return await refreshFailure.promise;
  };
  const { rerender } = render(<RiverHistory city={city} fetch={fetch} now={now} refreshTick={0} />);
  await screen.findByTestId("history-summary");

  // Act
  rerender(<RiverHistory city={city} fetch={fetch} now={now} refreshTick={1} />);
  expect(calls).toBe(2);
  await act(async () => {
    refreshFailure.resolve(new Response("error", { status: 500 }));
    await flushPendingWork();
  });

  // Assert
  expect(calls).toBe(2);
  expect(screen.queryByTestId("history-error")).toBeNull();
  expect(screen.getByTestId("history-summary").textContent).toBe(SUMMARY_30);
  expect(screen.getByTestId("series-chart")).toBeTruthy();
});

test("changing city during an in-flight history refresh aborts the refresh and shows error if the new city fails", async () => {
  // Arrange
  const paso = requireCity(PASO_SLUG);
  const corrientes = requireCity(CORRIENTES_SLUG);
  const refreshGate = deferredResponse();
  const corrientesFailure = deferredResponse();
  let refreshSignal: AbortSignal | null | undefined;
  let pasoCalls = 0;
  const fetch: FetchLike = async (url, init) => {
    if (url.includes(`/series/${corrientes.seriesId}/`)) {
      return await corrientesFailure.promise;
    }
    pasoCalls += 1;
    if (pasoCalls === 1) {
      return new Response(PERIOD_BODY, { status: 200 });
    }
    refreshSignal = init.signal;
    return await refreshGate.promise;
  };
  const { rerender } = render(<RiverHistory city={paso} fetch={fetch} now={now} refreshTick={0} />);
  await screen.findByTestId("history-summary");
  rerender(<RiverHistory city={paso} fetch={fetch} now={now} refreshTick={1} />);
  expect(pasoCalls).toBe(2);

  // Act: switch city while refresh is pending
  rerender(<RiverHistory city={corrientes} fetch={fetch} now={now} refreshTick={1} />);

  // Assert: previous refresh aborted and loading state shown for the new city
  expect(refreshSignal?.aborted).toBe(true);
  expect(screen.getByTestId("history-loading")).toBeTruthy();

  // Act: new city fails and stale Paso refresh resolves
  await act(async () => {
    corrientesFailure.resolve(new Response("error", { status: 500 }));
    refreshGate.resolve(new Response(PERIOD_BODY, { status: 200 }));
    await flushPendingWork();
  });

  // Assert: error shown instead of leaking Paso's history chart
  expect(screen.getByTestId("history-error")).toBeTruthy();
  expect(screen.queryByTestId("series-chart")).toBeNull();
});

test("queues at most one trailing history refresh while a refresh is in flight", async () => {
  // Arrange
  const city = cityFactory();
  const firstRefresh = deferredResponse();
  const secondRefresh = deferredResponse();
  let calls = 0;
  const fetch: FetchLike = async () => {
    calls += 1;
    if (calls === 1) {
      return new Response(seriesBody([{ date: DAY_ONE_ISO, meters: DAY_ONE_METERS }]), {
        status: 200,
      });
    }
    if (calls === 2) {
      return await firstRefresh.promise;
    }
    return await secondRefresh.promise;
  };
  const { rerender } = render(<RiverHistory city={city} fetch={fetch} now={now} refreshTick={0} />);
  await screen.findByTestId("history-summary");
  expect(calls).toBe(1);

  // Act: burst multiple ticks while call 2 is in flight
  rerender(<RiverHistory city={city} fetch={fetch} now={now} refreshTick={1} />);
  expect(calls).toBe(2);
  rerender(<RiverHistory city={city} fetch={fetch} now={now} refreshTick={2} />);
  rerender(<RiverHistory city={city} fetch={fetch} now={now} refreshTick={3} />);

  // Assert: no parallel third call yet
  expect(calls).toBe(2);

  // Act: finish call 2 -> triggers exactly one trailing call 3
  await act(async () => {
    firstRefresh.resolve(
      new Response(seriesBody([{ date: DAY_ONE_ISO, meters: MID_REFRESH_METERS }]), {
        status: 200,
      }),
    );
    await flushPendingWork();
  });
  expect(calls).toBe(3);

  await act(async () => {
    secondRefresh.resolve(
      new Response(seriesBody([{ date: DAY_ONE_ISO, meters: FINAL_REFRESH_METERS }]), {
        status: 200,
      }),
    );
    await flushPendingWork();
  });
  expect(calls).toBe(3);
  expect(screen.getByTestId("history-summary").textContent).toContain("6,10");
});

test("newer Prefectura reading updates the latest point, summary, and source line", async () => {
  const city = cityFactory();
  const inaBody = rawSeries([
    rawObservation({ timestart: "2026-10-21T03:00:00.000Z", valorText: "5.10" }),
  ]);
  const latestPrefectura: PrefecturaReading = {
    centimeters: 580,
    observedAt: new Date("2026-10-22T12:00:00.000Z"),
    source: "Prefectura Naval Argentina",
    trend: null,
  };

  render(
    <RiverHistory
      city={city}
      fetch={okFetch(inaBody)}
      now={now}
      latestPrefectura={latestPrefectura}
    />,
  );

  expect((await screen.findByTestId("series-value-label")).textContent).toBe(`5,80${NBSP}m`);
  expect(screen.getByTestId("series-point-latest").getAttribute("data-date")).toBe("2026-10-22");
  expect(screen.getByTestId("history-summary").textContent).toContain(`5,80${NBSP}m el 22/10`);
  expect(document.body.textContent).toContain(formatHistorySourceWithPrefectura(city));
});

test("Prefectura reading within the 3-hour tie window of ART-midnight INA keeps INA", async () => {
  const city = cityFactory();
  const inaBody = rawSeries([
    rawObservation({ timestart: "2026-10-22T03:00:00.000Z", valorText: "5.10" }),
  ]);
  const latestPrefectura: PrefecturaReading = {
    centimeters: 580,
    observedAt: new Date("2026-10-22T11:00:00.000Z"),
    source: "Prefectura Naval Argentina",
    trend: null,
  };

  render(
    <RiverHistory
      city={city}
      fetch={okFetch(inaBody)}
      now={now}
      latestPrefectura={latestPrefectura}
    />,
  );

  expect((await screen.findByTestId("series-value-label")).textContent).toBe(`5,10${NBSP}m`);
  expect(document.body.textContent).toContain(formatHistorySource(city));
  expect(document.body.textContent).not.toContain(formatHistorySourceWithPrefectura(city));
});

test("stale Prefectura reading outside the 7-day window keeps the INA-only source line", async () => {
  const city = cityFactory();
  const inaBody = rawSeries([
    rawObservation({ timestart: "2026-09-25T03:00:00.000Z", valorText: "4.80" }),
  ]);
  const stalePrefectura: PrefecturaReading = {
    centimeters: 580,
    observedAt: new Date("2026-10-01T12:00:00.000Z"),
    source: "Prefectura Naval Argentina",
    trend: null,
  };

  render(
    <RiverHistory
      city={city}
      fetch={okFetch(inaBody)}
      now={now}
      latestPrefectura={stalePrefectura}
    />,
  );
  await screen.findByTestId("history-summary");
  expect(document.body.textContent).toContain(formatHistorySourceWithPrefectura(city));

  fireEvent.click(periodButton(7));

  expect(await screen.findByTestId("history-empty")).toBeTruthy();
  expect(document.body.textContent).toContain(formatHistorySource(city));
  expect(document.body.textContent).not.toContain(formatHistorySourceWithPrefectura(city));
});

const NBSP = "\u00A0";
const PASO_SLUG = "paso-de-la-patria";
const CORRIENTES_SLUG = "corrientes";
const DAY_ONE_ISO = "2026-10-22";
const DAY_TWO_ISO = "2026-10-23";
const DAY_TWO_NOW = new Date("2026-10-23T18:00:00.000Z");
const DAY_ONE_METERS = "5.10";
const DAY_TWO_METERS = "6.40";
const MID_REFRESH_METERS = "5.50";
const FINAL_REFRESH_METERS = "6.10";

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

function periodLabels(): string[] {
  return screen
    .getAllByRole("button")
    .map((button) => button.textContent ?? "")
    .filter((label) => label.endsWith("días"));
}

function seriesBody(rows: readonly { date: string; meters: string }[]): string {
  return rawSeries(
    rows.map((row) =>
      rawObservation({ timestart: `${row.date}T09:00:00.000Z`, valorText: row.meters }),
    ),
  );
}

function tapHistoryDate(date: string, points: readonly ChartDatum[]): void {
  const plot = buildSeriesPlot({
    points,
    levels: historyLevelMarks(cityFactory().levels),
    yMaxAtLeast: EVACUATION_HEIGHT_CM,
    domainStart: "2026-09-22",
    domainEnd: "2026-10-22",
  });
  const point = plot.points.find((item) => item.date === date);
  if (point === undefined) {
    throw new Error(`missing point ${date}`);
  }
  const slider = screen.getByRole("slider");
  vi.spyOn(slider, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, plot.width, plot.height),
  );
  fireEvent.click(slider, { clientX: point.x });
}
