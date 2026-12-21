// @vitest-environment happy-dom

import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  FORECAST_ERROR_TEXT,
  HISTORY_ERROR_TEXT,
  INA_CALIBRADOS_PATH,
  INA_STATIONS_API_PATH,
  INA_UNAVAILABLE_TEXT,
  PAST_DAY_APPLY_LABEL,
  PAST_DAY_PREVIOUS_LABEL,
  PAST_DAY_RETURN_LABEL,
  PREFECTURA_API_PATH,
  PREFECTURA_HISTORY_API_PATH,
  PREFECTURA_HISTORY_UNAVAILABLE_TEXT,
  PREFECTURA_PRIMARY_SOURCE_LABEL,
  PREFECTURA_SOURCE,
  RETRY_LABEL,
  RIVER_REFRESH_COOLDOWN_MS,
  RIVER_REFRESH_INTERVAL_MS,
  STATIONS_MAP_UNAVAILABLE_TEXT,
} from "../lib/constants";
import { calibradosUrl, seriesHistoryUrl, seriesPastDayUrl } from "../lib/ina-urls";
import type { CitySnapshot } from "../lib/load-city-snapshot";
import { buildPrefecturaPageView, buildRiverPageView } from "../lib/river-page-view";
import type { FetchLike } from "../lib/types";
import type { UpstreamGaugeReading } from "../lib/upstream-stations";
import {
  cityFactory,
  forecastBands,
  forecastCorrida,
  forecastPayload,
  pageInput,
  rawObservation,
  rawSeries,
  requireCity,
} from "../test/builders";
import { restoreDocumentVisibility, setDocumentVisibility } from "../test/document-visibility";
import { deferredResponse, flushPendingWork, hang } from "../test/fetch-stubs";
import { RiverBoard } from "./river-board";

const NOW = new Date("2026-10-22T18:00:00.000Z");
const now = () => NOW;
const warn = () => undefined;
const CORRIENTES_FORECAST_URL = calibradosUrl(19);
const SHORT_TIMEOUT_MS = 20;
const HISTORY_START = "2025-10-22";
const EXPECTED_OBSERVATIONS_REFRESH_CALLS = 2;
const EXPECTED_HISTORY_REFRESH_CALLS = 1;
const PASO_SERIES_ID = 18;
const ITATI_SERIES_ID = 17;
const ITATI_SERIES_PATH = `/series/${ITATI_SERIES_ID}/`;
const COMPARISON_TEST_YEAR = "1983";
const PAST_DAY_CHIP_DEC_15 = "Viendo un día pasado · 15/12/2026";
const COOLDOWN_SUBSET_MS = 500;
const NBSP = "\u00A0";
const MAIN_BODY = rawSeries([
  rawObservation({ timestart: "2026-10-22T09:00:00.000Z", valorText: "7.77" }),
]);
beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  restoreDocumentVisibility();
});

test.each([
  ["the network is down", networkFetch()],
  ["INA times out", timeoutFetch()],
  ["INA responds HTTP 500", http500Fetch()],
  ["INA changes the JSON shape", changedJsonFetch()],
])(
  "when %s the history error offers a retry button and the height stays",
  async (_label, historyFetch) => {
    render(
      <RiverBoard
        city={cityFactory()}
        fetch={splitFetch(historyFetch)}
        now={now}
        warn={warn}
        timeoutMs={SHORT_TIMEOUT_MS}
      />,
    );

    const height = await screen.findByTestId("river-height");
    const before = height.textContent;
    expect(before).toContain("7,77");
    expect((await screen.findByTestId("history-error")).textContent).toBe(HISTORY_ERROR_TEXT);
    expect(screen.getByTestId("retry-history").textContent).toBe(RETRY_LABEL);
    expect(screen.queryByTestId("series-chart")).toBeNull();
    expect(screen.getByTestId("river-height").textContent).toBe(before);

    fireEvent.click(screen.getByTestId("retry-history"));

    expect((await screen.findByTestId("history-error")).textContent).toBe(HISTORY_ERROR_TEXT);
    expect(screen.getByTestId("river-height").textContent).toBe(before);
    expect(screen.queryByTestId("series-chart")).toBeNull();
  },
);

test("when the forecast fails the height and the history stay as they are", async () => {
  render(
    <RiverBoard
      city={cityFactory()}
      fetch={splitFetch(okHistoryFetch())}
      now={now}
      warn={warn}
      timeoutMs={SHORT_TIMEOUT_MS}
    />,
  );

  const height = await screen.findByTestId("river-height");
  const before = height.textContent;
  expect((await screen.findByTestId("forecast-error")).textContent).toBe(FORECAST_ERROR_TEXT);
  expect(screen.getByTestId("retry-forecast").textContent).toBe(RETRY_LABEL);
  expect(await screen.findByTestId("history-summary")).toBeTruthy();
  expect(screen.getByTestId("river-height").textContent).toBe(before);
  expect(before).toContain("7,77");
});

test("the trend and upstream block sits under the height and before a past day", async () => {
  render(
    <RiverBoard
      city={requireCity("paso-de-la-patria")}
      fetch={splitFetch(okHistoryFetch())}
      now={now}
      warn={warn}
      timeoutMs={SHORT_TIMEOUT_MS}
    />,
  );

  const height = await screen.findByTestId("river-height");
  const flow = document.querySelector(".river-flow");
  const history = screen.getByTestId("river-history");
  const upstream = screen.getByTestId("river-upstream");
  const past = screen.getByTestId("past-day");
  const forecast = screen.getByTestId("river-forecast");

  if (flow === null) {
    throw new Error("missing trend block");
  }
  expect(flow.contains(history)).toBe(true);
  expect(flow.contains(upstream)).toBe(true);
  expect(comesBefore(height, flow)).toBe(true);
  expect(comesBefore(flow, past)).toBe(true);
  expect(comesBefore(past, forecast)).toBe(true);
});

test("when the main reading also fails the page shows the INA unavailable state and draws no axes", async () => {
  const fetch: FetchLike = async () => {
    throw new TypeError("offline");
  };
  render(
    <RiverBoard
      city={cityFactory()}
      fetch={fetch}
      now={now}
      warn={warn}
      timeoutMs={SHORT_TIMEOUT_MS}
    />,
  );

  expect((await screen.findByTestId("ina-unavailable")).textContent).toBe(INA_UNAVAILABLE_TEXT);
  expect((await screen.findByTestId("history-error")).textContent).toBe(HISTORY_ERROR_TEXT);
  expect(document.querySelector("svg")).toBeNull();
  expect(document.body.textContent).not.toContain("0,00");
  expect(screen.queryByTestId("river-height")).toBeNull();
  expect(screen.queryByTestId("series-chart")).toBeNull();
});

test("selecting a past day marks it on the history chart and returning to today clears it", async () => {
  render(
    <RiverBoard
      city={cityFactory()}
      fetch={splitFetch(okHistoryFetch())}
      now={now}
      warn={warn}
      timeoutMs={SHORT_TIMEOUT_MS}
    />,
  );

  await screen.findByTestId("history-summary");
  fireEvent.click(screen.getByRole("button", { name: PAST_DAY_PREVIOUS_LABEL }));

  expect((await screen.findByTestId("series-past-day-label")).textContent).toBe("21/10");
  expect((await screen.findByTestId("past-day-chip")).textContent).toBe(
    "Viendo un día pasado · 21/10/2026",
  );

  fireEvent.click(screen.getByRole("button", { name: PAST_DAY_RETURN_LABEL }));

  expect(screen.queryByTestId("series-past-day-label")).toBeNull();
  expect(screen.queryByTestId("past-day-chip")).toBeNull();
  expect(PAST_DAY_APPLY_LABEL).toBe("Elegir");
});

test("RiverBoard reports the selected past day and null after returning to today", async () => {
  const onDayChange = vi.fn();
  render(
    <RiverBoard
      city={cityFactory()}
      fetch={splitFetch(okHistoryFetch())}
      now={now}
      onDayChange={onDayChange}
      warn={warn}
      timeoutMs={SHORT_TIMEOUT_MS}
    />,
  );

  await screen.findByTestId("history-summary");
  fireEvent.click(screen.getByRole("button", { name: PAST_DAY_PREVIOUS_LABEL }));
  await screen.findByTestId("past-day-chip");
  expect(onDayChange).toHaveBeenLastCalledWith("2026-10-21");

  fireEvent.click(screen.getByRole("button", { name: PAST_DAY_RETURN_LABEL }));
  expect(onDayChange).toHaveBeenLastCalledWith(null);
});

function onlyStrip(): HTMLElement {
  const strips = screen.getAllByTestId("upstream-strip");
  expect(strips).toHaveLength(1);
  const strip = strips[0];
  if (strip === undefined) {
    throw new Error("missing Aguas arriba");
  }
  return strip;
}

function comesBefore(first: Element, second: Element): boolean {
  return (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

function splitFetch(history: FetchLike): FetchLike {
  return async (url, init) => {
    if (url === CORRIENTES_FORECAST_URL) {
      return new Response("no", { status: 500 });
    }
    if (new URL(url).searchParams.get("timestart") === HISTORY_START) {
      return await history(url, init);
    }
    return new Response(MAIN_BODY, { status: 200 });
  };
}

function okHistoryFetch(): FetchLike {
  return async () => new Response(MAIN_BODY, { status: 200 });
}

function networkFetch(): FetchLike {
  return async () => {
    throw new TypeError("offline");
  };
}

function timeoutFetch(): FetchLike {
  return async (_url, init) => hang(init.signal);
}

function http500Fetch(): FetchLike {
  return async () => new Response("no", { status: 500 });
}

function changedJsonFetch(): FetchLike {
  return async () => new Response('{"valor":7.77}', { status: 200 });
}

test("when /api/prefectura/history fails, the Prefectura history block shows the unavailable fallback while INA height and chart remain intact", async () => {
  // Arrange
  const fetch: FetchLike = async (url, init) => {
    if (String(url).includes("/api/prefectura/history")) {
      return new Response("error", { status: 500 });
    }
    return await splitFetch(okHistoryFetch())(url, init);
  };

  // Act
  render(
    <RiverBoard
      city={cityFactory()}
      fetch={fetch}
      now={now}
      warn={warn}
      timeoutMs={SHORT_TIMEOUT_MS}
    />,
  );

  // Assert
  expect((await screen.findByTestId("river-height")).textContent).toContain("7,77");
  expect(await screen.findByTestId("history-summary")).toBeTruthy();
  expect(await screen.findByText(PREFECTURA_HISTORY_UNAVAILABLE_TEXT)).toBeTruthy();
});

test("with snapshot (INA primary), renders height and prefecturaLine immediately without loading flash", () => {
  // Arrange
  const city = requireCity("paso-de-la-patria");
  const view = buildRiverPageView(pageInput({ verification: null }));
  const observedAt = view.kind === "reading" ? view.observedAt : NOW;
  const snapshot: CitySnapshot = {
    city,
    view,
    prefecturaLine: "Prefectura: 6,98 m (22/10 15:00)",
    prefectura: {
      kind: "ready",
      line: "Prefectura: 6,98 m (22/10 15:00)",
      reading: {
        centimeters: 698,
        observedAt,
        source: PREFECTURA_SOURCE,
        trend: null,
      },
    },
  };
  const pending = deferredResponse();
  const fetch: FetchLike = async () => await pending.promise;

  // Act
  render(<RiverBoard city={city} snapshot={snapshot} fetch={fetch} now={now} warn={warn} />);

  // Assert
  expect(screen.queryByTestId("river-loading")).toBeNull();
  expect(screen.getByTestId("river-height").textContent).toContain("7,77");
  expect(screen.getByTestId("prefectura-line").textContent).toBe(
    "Prefectura: 6,98 m (22/10 15:00)",
  );
});

test("with snapshot (Prefectura primary), does not render prefectura-line", () => {
  // Arrange
  const city = requireCity("paso-de-la-patria");
  const prefecturaReading = {
    centimeters: 698,
    observedAt: new Date("2026-10-22T18:00:00.000Z"),
    source: PREFECTURA_SOURCE,
    trend: null,
  };
  const snapshot: CitySnapshot = {
    city,
    view: buildPrefecturaPageView({
      reading: prefecturaReading,
      city,
      now: NOW,
      inaTrendLine: null,
    }),
    prefecturaLine: null,
    prefectura: {
      kind: "ready",
      line: "Prefectura: 6,98 m (22/10 15:00)",
      reading: prefecturaReading,
    },
  };
  const pending = deferredResponse();
  const fetch: FetchLike = async () => await pending.promise;

  // Act
  render(<RiverBoard city={city} snapshot={snapshot} fetch={fetch} now={now} warn={warn} />);

  // Assert
  expect(screen.queryByTestId("river-loading")).toBeNull();
  expect(screen.getByTestId("river-height").textContent).toContain("6,98");
  expect(screen.queryByTestId("prefectura-line")).toBeNull();
});

test("with Prefectura-primary snapshot, keeps Prefectura height and label when browser INA settles with older reading and browser Prefectura fails", async () => {
  // Arrange
  const city = requireCity("paso-de-la-patria");
  const prefecturaReading = {
    centimeters: 698,
    observedAt: new Date("2026-10-22T18:00:00.000Z"),
    source: PREFECTURA_SOURCE,
    trend: null,
  };
  const snapshot: CitySnapshot = {
    city,
    view: buildPrefecturaPageView({
      reading: prefecturaReading,
      city,
      now: NOW,
      inaTrendLine: null,
    }),
    prefecturaLine: null,
    prefectura: {
      kind: "ready",
      line: "Prefectura: 6,98 m (22/10 15:00)",
      reading: prefecturaReading,
    },
  };
  const fetch: FetchLike = async (url, init) => {
    if (String(url).includes(PREFECTURA_API_PATH)) {
      return new Response("error", { status: 500 });
    }
    return await splitFetch(okHistoryFetch())(url, init);
  };

  // Act
  render(
    <RiverBoard
      city={city}
      snapshot={snapshot}
      fetch={fetch}
      now={now}
      warn={warn}
      timeoutMs={SHORT_TIMEOUT_MS}
    />,
  );

  // Assert
  expect(await screen.findByTestId("history-summary")).toBeTruthy();
  expect(screen.getByTestId("river-height").textContent).toContain("6,98");
  expect(screen.getByTestId("river-height").textContent).not.toContain("7,77");
  expect(screen.getByTestId("river-source").textContent).toContain(PREFECTURA_PRIMARY_SOURCE_LABEL);
  expect(screen.queryByTestId("prefectura-line")).toBeNull();
});

test.each([
  ["formosa", "pilcomayo", "Pilcomayo"],
  ["santo-tome", "el-soberbio", "El Soberbio"],
])(
  "%s shows the upstream strip once, above the height and off the chart",
  (slug, gaugeSlug, name) => {
    const city = requireCity(slug);
    const pending = deferredResponse();
    render(
      <RiverBoard
        city={city}
        snapshot={snapshotWithGauge(city, gaugeSlug)}
        fetch={async () => pending.promise}
        now={now}
        warn={warn}
      />,
    );

    const strip = onlyStrip();
    const height = screen.getByTestId("river-height");
    expect(comesBefore(strip, height)).toBe(true);
    expect(strip.closest("[data-testid='river-history']")).toBeNull();
    expect(strip.closest("[data-testid='river-upstream']")).toBeNull();
    expect(strip.textContent).toContain(name);
  },
);

test("a city with an upstream card shows the upstream strip once, above the height", () => {
  const city = requireCity("paso-de-la-patria");
  const pending = deferredResponse();
  render(
    <RiverBoard
      city={city}
      snapshot={snapshotWithGauge(city, "itati")}
      fetch={async () => pending.promise}
      now={now}
      warn={warn}
    />,
  );

  const strip = onlyStrip();
  const height = screen.getByTestId("river-height");
  expect(comesBefore(strip, height)).toBe(true);
  expect(strip.closest("[data-testid='river-upstream']")).toBeNull();
  expect(strip.closest("[data-testid='river-history']")).toBeNull();
});

function snapshotWithGauge(city: CitySnapshot["city"], gaugeSlug: string): CitySnapshot {
  const gauge: UpstreamGaugeReading = {
    heightM: 4.5,
    estado: "CRECE",
    variationM: 0.1,
    observedAt: null,
  };
  return {
    city,
    view: buildRiverPageView(pageInput({ verification: null })),
    prefecturaLine: null,
    prefectura: {
      kind: "unavailable",
      line: "Prefectura: sin dato",
      gauges: { [gaugeSlug]: gauge },
    },
  };
}

type BoardDayData = {
  now: Date;
  inaMeters: string;
  itatiMeters: string;
  prefecturaMeters: number;
  prefecturaObservedAtArt: string;
  itatiGaugeMeters: number;
  forecastIssuedAt: string;
  prefecturaHistoryHeight: number;
};

type BoardEndpointKind =
  | "prefectura-stations"
  | "prefectura-history"
  | "ina-stations"
  | "forecast"
  | "upstream"
  | "series-history"
  | "series-observations"
  | "series-past-day"
  | "comparison-day";

const DAY_ONE_BOARD: BoardDayData = {
  now: new Date("2026-12-16T22:00:00.000Z"),
  inaMeters: "7.21",
  itatiMeters: "7.80",
  prefecturaMeters: 7.36,
  prefecturaObservedAtArt: "2026-12-16T08:00:00-03:00",
  itatiGaugeMeters: 7.8,
  forecastIssuedAt: "2026-12-16T03:00:00.000Z",
  prefecturaHistoryHeight: 7.3,
};

const DAY_TWO_BOARD: BoardDayData = {
  now: new Date("2026-12-17T21:00:00.000Z"),
  inaMeters: "7.55",
  itatiMeters: "8.18",
  prefecturaMeters: 7.69,
  prefecturaObservedAtArt: "2026-12-17T15:00:00-03:00",
  itatiGaugeMeters: 8.18,
  forecastIssuedAt: "2026-12-17T03:00:00.000Z",
  prefecturaHistoryHeight: 7.69,
};

function startParamOf(url: string): string {
  const value = new URL(url).searchParams.get("timestart");
  if (value === null) {
    throw new Error(`Expected timestart query parameter in ${url}`);
  }
  return value;
}

const HISTORY_START_DATES = new Set([
  startParamOf(seriesHistoryUrl(PASO_SERIES_ID, DAY_ONE_BOARD.now)),
  startParamOf(seriesHistoryUrl(PASO_SERIES_ID, DAY_TWO_BOARD.now)),
]);
const PAST_DAY_START_DATES = new Set([
  startParamOf(seriesPastDayUrl(PASO_SERIES_ID, DAY_ONE_BOARD.now)),
  startParamOf(seriesPastDayUrl(PASO_SERIES_ID, DAY_TWO_BOARD.now)),
]);

function assertDayTwoBoardRendered(): void {
  expect(screen.getByTestId("river-height").textContent).toContain("7,69");
  expect(screen.getByTestId("river-source").textContent).toContain(PREFECTURA_PRIMARY_SOURCE_LABEL);
  expect(screen.getByTestId("history-summary").textContent).toContain(`7,69${NBSP}m el 17/12`);
  expect(screen.getByTestId("series-value-label").textContent).toBe(`7,69${NBSP}m`);
  expect(screen.getByTestId("series-point-latest").getAttribute("data-date")).toBe("2026-12-17");
  expect(screen.getByTestId("prefectura-history-chart").textContent).toContain("7,69");
  expect(screen.getByTestId("upstream-strip").textContent).toContain("8,18");
  expect(screen.getByTestId("upstream-reading").textContent).toContain("8,18");
  expect(screen.getByTestId("forecast-emitted").textContent).toContain("17/12");
  expect(screen.getByTestId("comparison-today").textContent).toContain("17/12/2026: 7,55");
  expect(screen.getAllByTestId("station-map-item")[0]?.textContent).toContain("7,55");
}

function assertDayTwoBoardRequests(requestsByKind: Map<BoardEndpointKind, string[]>): void {
  expect(requestsByKind.get("series-observations")?.at(-1)).toContain("timeend=2026-12-17");
  expect(requestsByKind.get("series-history")?.at(-1)).toContain("timeend=2026-12-17");
  expect(requestsByKind.get("series-past-day")?.at(-1)).toContain("timeend=2026-12-17");
  expect(requestsByKind.get("upstream")?.at(-1)).toContain("timeend=2026-12-17");
  expect(requestsByKind.get("prefectura-stations")?.length).toBeGreaterThanOrEqual(1);
  expect(requestsByKind.get("prefectura-history")?.length).toBeGreaterThanOrEqual(1);
  expect(requestsByKind.get("forecast")?.length).toBeGreaterThanOrEqual(1);
  expect(requestsByKind.get("ina-stations")?.length).toBeGreaterThanOrEqual(1);
  expect(
    requestsByKind
      .get("comparison-day")
      ?.some((url) => url.includes(`${COMPARISON_TEST_YEAR}-12-17`)),
  ).toBe(true);
}

test("tab focus synchronizes headline, history chart, Prefectura, upstream strip, and secondary cards across a day change without loading flash", async () => {
  // Arrange
  let currentDay = DAY_ONE_BOARD;
  const requestsByKind = new Map<BoardEndpointKind, string[]>();
  const pendingHistory = deferredResponse();
  let holdHistoryRefresh = false;
  const fetch: FetchLike = async (url) => {
    const kind = classifyBoardEndpoint(url);
    recordEndpointRequest(requestsByKind, kind, url);
    if (holdHistoryRefresh && kind === "series-history") {
      return await pendingHistory.promise;
    }
    return buildBoardResponse(kind, currentDay);
  };

  render(
    <RiverBoard
      city={requireCity(PASO_SLUG)}
      fetch={fetch}
      now={() => currentDay.now}
      warn={warn}
    />,
  );

  expect((await screen.findByTestId("river-height")).textContent).toContain("7,21");
  expect((await screen.findByTestId("history-summary")).textContent).toContain(
    `7,21${NBSP}m el 16/12`,
  );
  expect((await screen.findByTestId("prefectura-line")).textContent).toContain("7,36");
  expect(await screen.findByTestId("prefectura-history-chart")).toBeTruthy();
  expect(screen.getByTestId("upstream-strip").textContent).toContain("7,80");
  expect((await screen.findByTestId("upstream-reading")).textContent).toContain("7,80");
  expect((await screen.findByTestId("forecast-emitted")).textContent).toContain("16/12");
  expect((await screen.findByTestId("comparison-today")).textContent).toContain("16/12/2026: 7,21");
  expect((await screen.findAllByTestId("station-map-item"))[0]?.textContent).toContain("7,21");

  // Act: advance to Day 2 and focus the tab while history refresh is pending
  currentDay = DAY_TWO_BOARD;
  holdHistoryRefresh = true;
  requestsByKind.clear();
  fireEvent.focus(window);

  // Assert: no loading flash on history while refresh is in-flight
  expect(screen.queryByTestId("history-loading")).toBeNull();
  expect(screen.getByTestId("history-summary").textContent).toContain("7,21");

  // Act: resolve pending Day 2 history response
  pendingHistory.resolve(buildBoardResponse("series-history", DAY_TWO_BOARD));

  // Assert: headline, chart, upstream strip, and secondary cards all match Day 2
  await waitFor(() => {
    assertDayTwoBoardRendered();
    assertDayTwoBoardRequests(requestsByKind);
  });
});

test("30-minute interval refreshes the board in sync and coalesces concurrent focus events", async () => {
  // Arrange
  vi.useFakeTimers();
  setDocumentVisibility("visible");
  const dayTwoInaPrimary: BoardDayData = {
    ...DAY_TWO_BOARD,
    prefecturaObservedAtArt: "2026-12-17T08:00:00-03:00",
  };
  let currentDay = DAY_ONE_BOARD;
  let countRefreshes = false;
  let holdRefresh = false;
  let pendingGates: Array<{ kind: BoardEndpointKind; resolve: (response: Response) => void }> = [];
  const refreshCounts = new Map<BoardEndpointKind, number>();
  const fetch: FetchLike = async (url) => {
    const kind = classifyBoardEndpoint(url);
    if (countRefreshes) {
      refreshCounts.set(kind, (refreshCounts.get(kind) ?? 0) + 1);
    }
    if (!holdRefresh) {
      return buildBoardResponse(kind, currentDay);
    }
    const gate = deferredResponse();
    pendingGates.push({ kind, resolve: gate.resolve });
    return await gate.promise;
  };

  render(
    <RiverBoard
      city={requireCity(PASO_SLUG)}
      fetch={fetch}
      now={() => currentDay.now}
      warn={warn}
      timeoutMs={RIVER_REFRESH_INTERVAL_MS}
    />,
  );

  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(screen.getByTestId("river-height").textContent).toContain("7,21");
  expect(screen.getByTestId("history-summary").textContent).toContain("7,21");

  // Act: advance 30 minutes to start Day 2 refresh and hold gates open
  currentDay = dayTwoInaPrimary;
  countRefreshes = true;
  holdRefresh = true;
  await act(async () => {
    await vi.advanceTimersByTimeAsync(RIVER_REFRESH_INTERVAL_MS);
  });

  // Assert: no loading flashes while refresh wave 1 is held open
  expect(screen.queryByTestId("history-loading")).toBeNull();
  expect(screen.queryByTestId("forecast-loading")).toBeNull();
  expect(screen.queryByTestId("upstream-loading")).toBeNull();
  expect(screen.queryByTestId("comparison-loading")).toBeNull();
  expect(refreshCounts.get("series-history")).toBe(EXPECTED_HISTORY_REFRESH_CALLS);
  expect(refreshCounts.get("series-observations")).toBe(EXPECTED_OBSERVATIONS_REFRESH_CALLS);

  // Act: fire two distinct triggers past trigger cooldown while wave 1 is still in-flight
  await act(async () => {
    await vi.advanceTimersByTimeAsync(RIVER_REFRESH_COOLDOWN_MS);
  });
  fireEvent.focus(window);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(RIVER_REFRESH_COOLDOWN_MS);
  });
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });

  // Assert: queue coalesces both in-flight ticks without starting parallel requests
  expect(refreshCounts.get("series-history")).toBe(EXPECTED_HISTORY_REFRESH_CALLS);
  expect(refreshCounts.get("series-observations")).toBe(EXPECTED_OBSERVATIONS_REFRESH_CALLS);

  // Act: release wave 1 while keeping countRefreshes enabled so the single trailing wave is counted
  holdRefresh = false;
  await act(async () => {
    const gates = pendingGates;
    pendingGates = [];
    for (const gate of gates) {
      gate.resolve(buildBoardResponse(gate.kind, dayTwoInaPrimary));
    }
    await vi.advanceTimersByTimeAsync(0);
  });

  // Assert: exactly one trailing refresh ran and every panel synchronized on Day 2
  expect(refreshCounts.get("series-history")).toBe(EXPECTED_HISTORY_REFRESH_CALLS * 2);
  expect(refreshCounts.get("series-observations")).toBe(EXPECTED_OBSERVATIONS_REFRESH_CALLS * 2);
  expect(screen.getByTestId("river-height").textContent).toContain("7,55");
  expect(screen.getByTestId("prefectura-line").textContent).toContain("7,69");
  expect(screen.getByTestId("history-summary").textContent).toContain(`7,55${NBSP}m el 17/12`);
  expect(screen.getByTestId("series-value-label").textContent).toBe(`7,55${NBSP}m`);
});

test("back-to-back visibilitychange and focus within cooldown trigger a single board refresh wave", async () => {
  // Arrange
  vi.useFakeTimers();
  setDocumentVisibility("visible");
  let countRefreshes = false;
  const refreshCounts = new Map<BoardEndpointKind, number>();
  const fetch: FetchLike = async (url) => {
    const kind = classifyBoardEndpoint(url);
    if (countRefreshes) {
      refreshCounts.set(kind, (refreshCounts.get(kind) ?? 0) + 1);
    }
    return buildBoardResponse(kind, DAY_ONE_BOARD);
  };

  render(
    <RiverBoard
      city={requireCity(PASO_SLUG)}
      fetch={fetch}
      now={() => DAY_ONE_BOARD.now}
      warn={warn}
      timeoutMs={RIVER_REFRESH_INTERVAL_MS}
    />,
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });

  // Act: visibilitychange followed shortly by focus inside cooldown
  countRefreshes = true;
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(COOLDOWN_SUBSET_MS);
  });
  fireEvent.focus(window);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });

  // Assert
  expect(refreshCounts.get("series-history")).toBe(EXPECTED_HISTORY_REFRESH_CALLS);
  expect(refreshCounts.get("series-observations")).toBe(EXPECTED_OBSERVATIONS_REFRESH_CALLS);
});

test("transient refresh failures keep the rendered headline, comparison, charts, forecast band, upstream reading, map, and Prefectura intact", async () => {
  // Arrange
  let failOnRefresh = false;
  const failingOnRefresh = new Set<BoardEndpointKind>([
    "series-observations",
    "series-history",
    "prefectura-stations",
    "prefectura-history",
    "forecast",
    "upstream",
    "ina-stations",
  ]);
  const failedRefreshCounts = new Map<BoardEndpointKind, number>();
  let pendingFailures: Array<() => void> = [];
  const comparison1983Body = rawSeries([
    rawObservation({
      timestart: `${COMPARISON_TEST_YEAR}-12-16T03:00:00.000Z`,
      valorText: "5.10",
      seriesId: PASO_SERIES_ID,
    }),
  ]);
  const fetch: FetchLike = async (url) => {
    const kind = classifyBoardEndpoint(url);
    if (failOnRefresh && failingOnRefresh.has(kind)) {
      failedRefreshCounts.set(kind, (failedRefreshCounts.get(kind) ?? 0) + 1);
      const gate = deferredResponse();
      pendingFailures.push(() => gate.resolve(new Response("error", { status: 500 })));
      return await gate.promise;
    }
    if (kind === "comparison-day" && url.includes(`${COMPARISON_TEST_YEAR}-12-16`)) {
      return new Response(comparison1983Body, { status: 200 });
    }
    return buildBoardResponse(kind, DAY_ONE_BOARD);
  };

  render(
    <RiverBoard
      city={requireCity(PASO_SLUG)}
      fetch={fetch}
      now={() => DAY_ONE_BOARD.now}
      warn={warn}
    />,
  );

  expect((await screen.findByTestId("river-height")).textContent).toContain("7,21");
  expect((await screen.findByTestId("history-summary")).textContent).toContain("7,21");
  expect((await screen.findByTestId("prefectura-line")).textContent).toContain("7,36");
  expect(await screen.findByTestId("series-trend-band")).toBeTruthy();
  expect(await screen.findByTestId("prefectura-history-chart")).toBeTruthy();
  expect((await screen.findByTestId("upstream-reading")).textContent).toContain("7,80");
  expect((await screen.findByTestId("comparison-today")).textContent).toContain("16/12/2026: 7,21");
  expect((await screen.findAllByTestId("station-map-item"))[0]?.textContent).toContain("7,21");

  // Act
  failOnRefresh = true;
  fireEvent.focus(window);

  // Assert: wait until every failing endpoint actually ran on refresh
  await waitFor(() => {
    for (const kind of failingOnRefresh) {
      expect(failedRefreshCounts.get(kind) ?? 0).toBeGreaterThanOrEqual(1);
    }
    expect(failedRefreshCounts.get("series-observations")).toBe(
      EXPECTED_OBSERVATIONS_REFRESH_CALLS,
    );
  });
  await act(async () => {
    const resolvers = pendingFailures;
    pendingFailures = [];
    for (const resolve of resolvers) {
      resolve();
    }
    await flushPendingWork();
  });

  // Assert: rendered data stays visible across all panels with no fallback/error takeover
  expect(screen.queryByTestId("ina-notice")).toBeNull();
  expect(screen.queryByTestId("ina-unavailable")).toBeNull();
  expect(screen.queryByTestId("history-error")).toBeNull();
  expect(screen.queryByTestId("forecast-error")).toBeNull();
  expect(screen.queryByTestId("upstream-unavailable")).toBeNull();
  expect(screen.queryByText(PREFECTURA_HISTORY_UNAVAILABLE_TEXT)).toBeNull();
  expect(screen.queryByText(STATIONS_MAP_UNAVAILABLE_TEXT)).toBeNull();
  expect(screen.getByTestId("river-height").textContent).toContain("7,21");
  expect(screen.getByTestId("comparison-today").textContent).toContain("16/12/2026: 7,21");
  expect(screen.getByTestId("river-comparison").textContent).toContain("16/12/1983: 5,10");
  expect(screen.getByTestId("history-summary").textContent).toContain("7,21");
  expect(screen.getByTestId("series-trend-band")).toBeTruthy();
  expect(screen.getByTestId("prefectura-line").textContent).toContain("7,36");
  expect(screen.getByTestId("prefectura-history-chart")).toBeTruthy();
  expect(screen.getByTestId("upstream-reading").textContent).toContain("7,80");
  expect(screen.getAllByTestId("station-map-item")[0]?.textContent).toContain("7,21");
});

test("background refresh preserves a selected past day without flashing back to today's headline", async () => {
  // Arrange
  let pastDayCalls = 0;
  let holdPastDayRefresh = false;
  const pastDayRefreshGate = deferredResponse();
  const fetch: FetchLike = async (url) => {
    const kind = classifyBoardEndpoint(url);
    if (kind === "series-past-day") {
      pastDayCalls += 1;
      if (holdPastDayRefresh) {
        return await pastDayRefreshGate.promise;
      }
    }
    return buildBoardResponse(kind, DAY_ONE_BOARD);
  };

  render(
    <RiverBoard
      city={requireCity(PASO_SLUG)}
      fetch={fetch}
      now={() => DAY_ONE_BOARD.now}
      warn={warn}
    />,
  );

  await screen.findByTestId("history-summary");
  fireEvent.click(screen.getByRole("button", { name: PAST_DAY_PREVIOUS_LABEL }));
  expect((await screen.findByTestId("past-day-chip")).textContent).toBe(PAST_DAY_CHIP_DEC_15);
  expect(screen.getByTestId("river-height").textContent).toContain("6,92");
  expect(pastDayCalls).toBe(2);

  // Act: focus fires a background refresh held open until resolved
  holdPastDayRefresh = true;
  fireEvent.focus(window);
  expect(screen.getByTestId("past-day-chip").textContent).toBe(PAST_DAY_CHIP_DEC_15);
  expect(screen.getByTestId("river-height").textContent).toContain("6,92");
  await waitFor(() => {
    expect(pastDayCalls).toBe(3);
  });
  expect(screen.getByTestId("past-day-chip").textContent).toBe(PAST_DAY_CHIP_DEC_15);
  expect(screen.getByTestId("river-height").textContent).toContain("6,92");

  await act(async () => {
    pastDayRefreshGate.resolve(buildBoardResponse("series-past-day", DAY_ONE_BOARD));
    await flushPendingWork();
  });

  // Assert: past-day selection stayed intact after settlement
  expect(pastDayCalls).toBe(3);
  expect(screen.getByTestId("past-day-chip").textContent).toBe(PAST_DAY_CHIP_DEC_15);
  expect(screen.getByTestId("river-height").textContent).toContain("6,92");
});

test("background refresh HTTP 500 keeps an active selected past day intact", async () => {
  // Arrange
  let failPastDay = false;
  let pastDayCalls = 0;
  const refreshFailure = deferredResponse();
  const fetch: FetchLike = async (url) => {
    const kind = classifyBoardEndpoint(url);
    if (kind === "series-past-day") {
      pastDayCalls += 1;
      if (failPastDay) {
        return await refreshFailure.promise;
      }
    }
    return buildBoardResponse(kind, DAY_ONE_BOARD);
  };

  render(
    <RiverBoard
      city={requireCity(PASO_SLUG)}
      fetch={fetch}
      now={() => DAY_ONE_BOARD.now}
      warn={warn}
    />,
  );

  await screen.findByTestId("history-summary");
  fireEvent.click(screen.getByRole("button", { name: PAST_DAY_PREVIOUS_LABEL }));
  expect((await screen.findByTestId("past-day-chip")).textContent).toBe(PAST_DAY_CHIP_DEC_15);
  expect(screen.getByTestId("river-height").textContent).toContain("6,92");
  expect(pastDayCalls).toBe(2);

  // Act
  failPastDay = true;
  fireEvent.focus(window);
  await waitFor(() => {
    expect(pastDayCalls).toBe(3);
  });
  await act(async () => {
    refreshFailure.resolve(new Response("error", { status: 500 }));
    await flushPendingWork();
  });

  // Assert
  expect(pastDayCalls).toBe(3);
  expect(screen.getByTestId("past-day-chip").textContent).toBe(PAST_DAY_CHIP_DEC_15);
  expect(screen.getByTestId("river-height").textContent).toContain("6,92");
});

test("unmounting RiverBoard stops interval, focus, and visibilitychange refreshes", async () => {
  // Arrange
  vi.useFakeTimers();
  setDocumentVisibility("visible");
  let totalCalls = 0;
  const fetch: FetchLike = async (url) => {
    totalCalls += 1;
    return buildBoardResponse(classifyBoardEndpoint(url), DAY_ONE_BOARD);
  };

  const { unmount } = render(
    <RiverBoard
      city={requireCity(PASO_SLUG)}
      fetch={fetch}
      now={() => DAY_ONE_BOARD.now}
      warn={warn}
    />,
  );

  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
  const settledCalls = totalCalls;
  expect(settledCalls).toBeGreaterThan(0);

  // Act
  unmount();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(RIVER_REFRESH_INTERVAL_MS);
  });
  fireEvent.focus(window);
  document.dispatchEvent(new Event("visibilitychange"));

  // Assert
  expect(totalCalls).toBe(settledCalls);
});

const PASO_SLUG = "paso-de-la-patria";
const PASO_NAME = "Paso de la Patria";
const PASO_RIVER = "PARANA";
const PASO_COORDINATES = { lon: -58.575, lat: -27.316 } as const;
const PASO_PREFECTURA_ID = "120";
const ITATI_SLUG = "itati";
const DEFAULT_VARIATION_M = 0.05;
const DEFAULT_ITATI_VARIATION_M = 0.08;
const DEFAULT_PERIOD_H = 3;
const DEFAULT_HISTORY_DAYS = 7;
const DEFAULT_HISTORY_ALERT_M = 6.5;
const DEFAULT_HISTORY_EVACUATION_M = 7.0;
const BASELINE_HISTORY_AT_ART = "2026-12-16T12:00:00-03:00";
const BASELINE_HISTORY_HEIGHT_M = 7.25;

function classifyBoardEndpoint(url: string): BoardEndpointKind {
  if (url.includes(PREFECTURA_API_PATH)) {
    return "prefectura-stations";
  }
  if (url.includes(PREFECTURA_HISTORY_API_PATH)) {
    return "prefectura-history";
  }
  if (url.includes(INA_STATIONS_API_PATH)) {
    return "ina-stations";
  }
  if (url.includes(INA_CALIBRADOS_PATH)) {
    return "forecast";
  }
  if (url.includes(ITATI_SERIES_PATH)) {
    return "upstream";
  }
  const params = new URL(url).searchParams;
  const start = params.get("timestart");
  const end = params.get("timeend");
  if (start !== null && start === end) {
    return "comparison-day";
  }
  if (start !== null && HISTORY_START_DATES.has(start)) {
    return "series-history";
  }
  if (start !== null && PAST_DAY_START_DATES.has(start)) {
    return "series-past-day";
  }
  return "series-observations";
}

function recordEndpointRequest(
  map: Map<BoardEndpointKind, string[]>,
  kind: BoardEndpointKind,
  url: string,
): void {
  const existing = map.get(kind);
  if (existing === undefined) {
    map.set(kind, [url]);
    return;
  }
  existing.push(url);
}

function buildBoardResponse(kind: BoardEndpointKind, data: BoardDayData): Response {
  switch (kind) {
    case "prefectura-stations":
      return jsonOkResponse(buildPrefecturaStationsBody(data));
    case "prefectura-history":
      return jsonOkResponse(buildPrefecturaHistoryBody(data));
    case "ina-stations":
      return jsonOkResponse(buildInaStationsBody(data));
    case "forecast":
      return jsonOkResponse(buildForecastBody(data));
    case "upstream":
      return jsonOkResponse(buildUpstreamSeriesBody(data));
    case "comparison-day":
      return new Response("[]", { status: 200 });
    case "series-history":
    case "series-observations":
    case "series-past-day":
      return new Response(buildPasoSeriesBody(data), { status: 200 });
    default: {
      const exhaustive: never = kind;
      return exhaustive;
    }
  }
}

function jsonOkResponse(body: string): Response {
  return new Response(body, {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

function buildPasoSeriesBody(data: BoardDayData): string {
  const points = [
    rawObservation({
      timestart: "2026-12-15T03:00:00.000Z",
      valorText: "6.92",
      seriesId: PASO_SERIES_ID,
    }),
    rawObservation({
      timestart: "2026-12-16T03:00:00.000Z",
      valorText: DAY_ONE_BOARD.inaMeters,
      seriesId: PASO_SERIES_ID,
    }),
  ];
  if (data.now.getTime() >= DAY_TWO_BOARD.now.getTime()) {
    points.push(
      rawObservation({
        timestart: "2026-12-17T03:00:00.000Z",
        valorText: data.inaMeters,
        seriesId: PASO_SERIES_ID,
      }),
    );
  }
  return rawSeries(points);
}

function buildUpstreamSeriesBody(data: BoardDayData): string {
  const points = [
    rawObservation({
      timestart: "2026-12-15T03:00:00.000Z",
      valorText: "7.50",
      seriesId: ITATI_SERIES_ID,
    }),
    rawObservation({
      timestart: "2026-12-16T03:00:00.000Z",
      valorText: DAY_ONE_BOARD.itatiMeters,
      seriesId: ITATI_SERIES_ID,
    }),
  ];
  if (data.now.getTime() >= DAY_TWO_BOARD.now.getTime()) {
    points.push(
      rawObservation({
        timestart: "2026-12-17T03:00:00.000Z",
        valorText: data.itatiMeters,
        seriesId: ITATI_SERIES_ID,
      }),
    );
  }
  return rawSeries(points);
}

function buildPrefecturaStationsBody(data: BoardDayData): string {
  return JSON.stringify({
    stations: {
      [PASO_SLUG]: {
        height_m: data.prefecturaMeters,
        observed_at_art: data.prefecturaObservedAtArt,
        prefectura_id: PASO_PREFECTURA_ID,
        variation_m: DEFAULT_VARIATION_M,
        period_h: DEFAULT_PERIOD_H,
      },
    },
    gauges: {
      [ITATI_SLUG]: {
        height_m: data.itatiGaugeMeters,
        estado: "CRECE",
        variation_m: DEFAULT_ITATI_VARIATION_M,
        observed_at_art: data.prefecturaObservedAtArt,
      },
    },
    source: PREFECTURA_SOURCE,
  });
}

function prefecturaHistoryEntry(observedAtArt: string, heightMeters: number) {
  return {
    observed_at_art: observedAtArt,
    height_m: heightMeters,
    alert_level_m: DEFAULT_HISTORY_ALERT_M,
    evacuation_level_m: DEFAULT_HISTORY_EVACUATION_M,
  };
}

function buildPrefecturaHistoryBody(data: BoardDayData): string {
  return JSON.stringify({
    station: PASO_SLUG,
    prefectura_id: PASO_PREFECTURA_ID,
    days: DEFAULT_HISTORY_DAYS,
    source: PREFECTURA_SOURCE,
    readings: [
      prefecturaHistoryEntry(BASELINE_HISTORY_AT_ART, BASELINE_HISTORY_HEIGHT_M),
      prefecturaHistoryEntry(data.prefecturaObservedAtArt, data.prefecturaHistoryHeight),
    ],
  });
}

function buildForecastBody(data: BoardDayData): string {
  return forecastPayload([
    forecastCorrida(
      data.forecastIssuedAt,
      forecastBands([
        { timestart: "2026-12-16T03:00:00.000Z", lower: 6.8, mean: 7.2, upper: 7.5 },
        { timestart: "2026-12-22T03:00:00.000Z", lower: 7.3, mean: 7.9, upper: 8.1 },
        { timestart: "2026-12-29T03:00:00.000Z", lower: 7.5, mean: 8.1, upper: 8.3 },
      ]),
    ),
  ]);
}

function buildInaStationsBody(data: BoardDayData): string {
  return JSON.stringify({
    source: "INA",
    stations: [
      {
        slug: PASO_SLUG,
        name: PASO_NAME,
        river: PASO_RIVER,
        lon: PASO_COORDINATES.lon,
        lat: PASO_COORDINATES.lat,
        levels: {
          alertMeters: DEFAULT_HISTORY_ALERT_M,
          evacuationMeters: DEFAULT_HISTORY_EVACUATION_M,
        },
        latest: {
          meters: Number(data.inaMeters),
          observedAt: data.forecastIssuedAt,
        },
      },
    ],
  });
}
