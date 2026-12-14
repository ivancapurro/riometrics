// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  FORECAST_ERROR_TEXT,
  HISTORY_ERROR_TEXT,
  INA_UNAVAILABLE_TEXT,
  PAST_DAY_APPLY_LABEL,
  PAST_DAY_PREVIOUS_LABEL,
  PAST_DAY_RETURN_LABEL,
  PREFECTURA_API_PATH,
  PREFECTURA_HISTORY_UNAVAILABLE_TEXT,
  PREFECTURA_PRIMARY_SOURCE_LABEL,
  PREFECTURA_SOURCE,
  RETRY_LABEL,
} from "../lib/constants";
import { calibradosUrl } from "../lib/ina-urls";
import type { CitySnapshot } from "../lib/load-city-snapshot";
import { buildPrefecturaPageView, buildRiverPageView } from "../lib/river-page-view";
import type { FetchLike } from "../lib/types";
import type { UpstreamGaugeReading } from "../lib/upstream-stations";
import { cityFactory, pageInput, rawObservation, rawSeries, requireCity } from "../test/builders";
import { deferredResponse, hang } from "../test/fetch-stubs";
import { RiverBoard } from "./river-board";

const NOW = new Date("2026-10-22T18:00:00.000Z");
const now = () => NOW;
const warn = () => undefined;
const CORRIENTES_FORECAST_URL = calibradosUrl(19);
const SHORT_TIMEOUT_MS = 20;
const HISTORY_START = "2025-10-22";
const MAIN_BODY = rawSeries([
  rawObservation({ timestart: "2026-10-22T09:00:00.000Z", valorText: "7.77" }),
]);
beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
});

test.each([
  ["the network is down", networkFetch()],
  ["INA times out", timeoutFetch()],
  ["INA responds HTTP 500", http500Fetch()],
  ["INA changes the JSON shape", changedJsonFetch()],
])(
  "when %s the history error offers Reintentar and the height stays",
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

test("the day picker sits under the height and before the trend, with no Río arriba card", async () => {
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
  const past = screen.getByTestId("past-day");
  const forecast = screen.getByTestId("river-forecast");

  if (flow === null) {
    throw new Error("missing trend block");
  }
  expect(screen.queryByTestId("river-upstream")).toBeNull();
  expect(document.body.textContent).not.toContain("Río arriba");
  expect(document.body.textContent).not.toContain("Lo que pasa río arriba");
  expect(comesBefore(height, past)).toBe(true);
  expect(comesBefore(past, history)).toBe(true);
  expect(flow.contains(history)).toBe(true);
  expect(flow.contains(past)).toBe(false);
  expect(height.closest(".river")?.contains(past)).toBe(false);
  expect(comesBefore(past, forecast)).toBe(true);
});

test("when the main reading also fails the page says INA no responde and draws no axes", async () => {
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

test("selecting a past day marks it on the history chart and Volver a hoy clears it", async () => {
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

test("RiverBoard reports the selected past day and null after Volver a hoy", async () => {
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

test("when /api/prefectura/history fails, the Prefectura history block shows 'Sin historial de Prefectura por ahora.' while INA height and chart remain intact", async () => {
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
])("%s shows Aguas arriba once, above the height and off the chart", (slug, gaugeSlug, name) => {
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
  expect(strip.textContent).toContain(name);
});

test("Paso de la Patria shows Aguas arriba once, above the height", () => {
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
  expect(strip.closest("[data-testid='river-history']")).toBeNull();
  expect(screen.queryByTestId("river-upstream")).toBeNull();
});

function snapshotWithGauge(city: CitySnapshot["city"], gaugeSlug: string): CitySnapshot {
  const gauge: UpstreamGaugeReading = {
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
