// @vitest-environment happy-dom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import {
  FORECAST_ERROR_TEXT,
  FORECAST_LOADING_TEXT,
  FORECAST_NOT_PUBLISHED_TEXT,
  FORECAST_REPORT_URL,
  FORECAST_TITLE,
  RETRY_LABEL,
} from "../lib/constants";
import { calibradosUrl } from "../lib/ina-urls";
import type { FetchLike, ForecastRun } from "../lib/types";
import {
  cityFactory,
  readForecastFixture,
  readParaguayForecastFixture,
  requireCity,
} from "../test/builders";
import { deferredResponse, flushPendingWork, hang } from "../test/fetch-stubs";
import { RiverForecast } from "./river-forecast";

const NOW = new Date("2026-11-02T15:00:00.000Z");
const now = () => NOW;
const SHORT_TIMEOUT_MS = 20;
const EMITTED_LINE = "Emitido por el INA el 30/10.";
const CORRIENTES_FORECAST_URL = calibradosUrl(19);
const PASO_SCOPE_TEXT =
  "Tendencia a 14\u00A0días. Paso de la Patria no tiene pronóstico propio, así que se usa el de Corrientes.";
const FIRST_POINT_LINE = "03/11: entre 6,40\u00A0m y 7,30\u00A0m (valor medio 6,84\u00A0m)";
const PASO_SCALE_NOTE_TEXT =
  "Ojo: la tendencia es de la escala de Corrientes, no de Paso de la Patria. Las dos escalas no miden lo mismo, así que puede haber un salto de algunos centímetros entre una y otra.";

afterEach(() => {
  cleanup();
});

test("the Corrientes label sits right under the h2 and is shown", async () => {
  render(<RiverForecast city={cityFactory()} fetch={okFetch(readForecastFixture())} now={now} />);

  const heading = screen.getByRole("heading", { name: FORECAST_TITLE });
  expect(heading.nextElementSibling?.textContent).toBe(PASO_SCOPE_TEXT);
  expect((await screen.findByTestId("forecast-emitted")).textContent).toBe(EMITTED_LINE);
});

test("the Corrientes label stays visible while the forecast is loading", () => {
  const pending: FetchLike = async (_url, init) => hang(init.signal);
  render(<RiverForecast city={cityFactory()} fetch={pending} now={now} timeoutMs={5_000} />);

  expect(screen.getByTestId("forecast-scope").textContent).toBe(PASO_SCOPE_TEXT);
  expect(screen.getByTestId("forecast-loading").textContent).toBe(FORECAST_LOADING_TEXT);
});

test("the current forecast shows the emission and the points still to come", async () => {
  render(<RiverForecast city={cityFactory()} fetch={okFetch(readForecastFixture())} now={now} />);

  await screen.findByTestId("forecast-emitted");
  const lines = screen.getAllByRole("listitem").map((item) => item.textContent);
  expect(lines[0]).toBe(FIRST_POINT_LINE);
  expect(lines).toHaveLength(2);
  expect(screen.queryByTestId("forecast-stale")).toBeNull();
});

test("the section asks INA for the Corrientes calibrados URL", async () => {
  const seen: string[] = [];
  const fetch: FetchLike = async (url) => {
    seen.push(url);
    return new Response(readForecastFixture(), { status: 200 });
  };
  render(<RiverForecast city={cityFactory()} fetch={fetch} now={now} />);

  await screen.findByTestId("forecast-emitted");
  expect(seen).toEqual([CORRIENTES_FORECAST_URL]);
});

test.each([
  ["INA responds HTTP 500", http500Fetch()],
  ["INA times out", timeoutFetch()],
  ["INA changes the JSON shape", changedJsonFetch()],
])("when %s the forecast error offers Reintentar", async (_label, fetch) => {
  render(
    <RiverForecast city={cityFactory()} fetch={fetch} now={now} timeoutMs={SHORT_TIMEOUT_MS} />,
  );

  expect((await screen.findByTestId("forecast-error")).textContent).toBe(FORECAST_ERROR_TEXT);
  expect(screen.getByTestId("retry-forecast").textContent).toBe(RETRY_LABEL);
  expect(screen.getByTestId("forecast-scope").textContent).toBe(PASO_SCOPE_TEXT);
});

test("Reintentar asks INA again and shows the forecast when it answers", async () => {
  let calls = 0;
  const fetch: FetchLike = async () => {
    calls += 1;
    if (calls === 1) {
      return new Response("no", { status: 500 });
    }
    return new Response(readForecastFixture(), { status: 200 });
  };
  render(<RiverForecast city={cityFactory()} fetch={fetch} now={now} />);
  await screen.findByTestId("forecast-error");

  fireEvent.click(screen.getByTestId("retry-forecast"));

  expect((await screen.findByTestId("forecast-emitted")).textContent).toBe(EMITTED_LINE);
  expect(calls).toBe(2);
  expect(screen.queryByTestId("forecast-error")).toBeNull();
});

test("Paso's card says the points are Corrientes's scale, after the points", async () => {
  render(<RiverForecast city={cityFactory()} fetch={okFetch(readForecastFixture())} now={now} />);

  const note = await screen.findByTestId("forecast-scale-note");
  expect(note.textContent).toBe(PASO_SCALE_NOTE_TEXT);
  expect(note.previousElementSibling).toBe(screen.getByTestId("forecast-points"));
});

test("Corrientes's card has no scale note", async () => {
  render(
    <RiverForecast
      city={requireCity("corrientes")}
      fetch={okFetch(readForecastFixture())}
      now={now}
    />,
  );

  await screen.findByTestId("forecast-emitted");
  expect(screen.queryByTestId("forecast-scale-note")).toBeNull();
});

test("the report link opens the INA daily report in a new tab", async () => {
  render(<RiverForecast city={cityFactory()} fetch={okFetch(readForecastFixture())} now={now} />);

  const link = screen.getByTestId("forecast-report-link");
  expect(link.getAttribute("href")).toBe(FORECAST_REPORT_URL);
  expect(link.getAttribute("target")).toBe("_blank");
  expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  await screen.findByTestId("forecast-emitted");
});

test("the forecast reports its run to the board", async () => {
  const reported: (ForecastRun | null)[] = [];
  render(
    <RiverForecast
      city={cityFactory()}
      fetch={okFetch(readForecastFixture())}
      now={now}
      onRun={(run) => reported.push(run)}
    />,
  );

  await screen.findByTestId("forecast-emitted");
  expect(reported[reported.length - 1]?.issuedDate).toBe("2026-10-30");
});

test("a failed forecast reports no run to the board", async () => {
  const reported: (ForecastRun | null)[] = [];
  render(
    <RiverForecast
      city={cityFactory()}
      fetch={http500Fetch()}
      now={now}
      timeoutMs={SHORT_TIMEOUT_MS}
      onRun={(run) => reported.push(run)}
    />,
  );

  await screen.findByTestId("forecast-error");
  expect(reported[reported.length - 1]).toBeNull();
});

test("a city the INA publishes no trend for says so and asks INA for nothing", async () => {
  const calls: string[] = [];
  const fetch: FetchLike = async (url) => {
    calls.push(url);
    return new Response(readForecastFixture(), { status: 200 });
  };
  render(<RiverForecast city={requireCity("concordia")} fetch={fetch} now={now} />);

  expect((await screen.findByTestId("forecast-none")).textContent).toBe(
    FORECAST_NOT_PUBLISHED_TEXT,
  );
  expect(screen.queryByTestId("forecast-scope")).toBeNull();
  expect(screen.queryByTestId("forecast-loading")).toBeNull();
  expect(calls).toEqual([]);
});

test("Formosa asks INA for its own 8-day forecast and shows its days", async () => {
  const seen: string[] = [];
  const fetch: FetchLike = async (url) => {
    seen.push(url);
    return new Response(readParaguayForecastFixture(), { status: 200 });
  };
  render(<RiverForecast city={requireCity("formosa")} fetch={fetch} now={now} />);

  expect((await screen.findByTestId("forecast-emitted")).textContent).toBe(
    "Emitido por el INA el 03/11.",
  );
  const lines = screen.getAllByRole("listitem").map((item) => item.textContent);
  expect(lines).toHaveLength(8);
  expect(lines[0]).toBe("04/11: entre 5,50\u00A0m y 5,65\u00A0m (valor medio 5,57\u00A0m)");
  expect(seen).toEqual([calibradosUrl(57)]);
  expect(screen.getByTestId("forecast-scope").textContent).toBe("Tendencia a 8\u00A0días.");
});

function okFetch(body: string): FetchLike {
  return async () => new Response(body, { status: 200 });
}

function http500Fetch(): FetchLike {
  return async () => new Response("no", { status: 500 });
}

function timeoutFetch(): FetchLike {
  return async (_url, init) => hang(init.signal);
}

function changedJsonFetch(): FetchLike {
  return async () => new Response('{"valor":7.77}', { status: 200 });
}

test("incrementing refreshTick updates the forecast without loading flash or resetting onRun to null, and keeps data on HTTP 500", async () => {
  // Arrange
  const city = cityFactory();
  const updatedForecast = readForecastFixture().replace("2026-10-30", "2026-10-31");
  const refreshGate = deferredResponse();
  const failureGate = deferredResponse();
  const reported: (ForecastRun | null)[] = [];
  let calls = 0;
  const fetch: FetchLike = async () => {
    calls += 1;
    if (calls === 1) {
      return new Response(readForecastFixture(), { status: 200 });
    }
    if (calls === 2) {
      return await refreshGate.promise;
    }
    return await failureGate.promise;
  };
  const { rerender } = render(
    <RiverForecast
      city={city}
      fetch={fetch}
      now={now}
      refreshTick={0}
      onRun={(run) => reported.push(run)}
    />,
  );
  expect((await screen.findByTestId("forecast-emitted")).textContent).toBe(EMITTED_LINE);
  reported.length = 0;

  // Act: start refresh while pending
  rerender(
    <RiverForecast
      city={city}
      fetch={fetch}
      now={now}
      refreshTick={1}
      onRun={(run) => reported.push(run)}
    />,
  );

  // Assert: no loading flash and onRun did not emit null while in-flight
  expect(calls).toBe(2);
  expect(screen.queryByTestId("forecast-loading")).toBeNull();
  expect(reported).not.toContain(null);

  // Act: resolve updated forecast
  await act(async () => {
    refreshGate.resolve(new Response(updatedForecast, { status: 200 }));
    await flushPendingWork();
  });
  expect(screen.getByTestId("forecast-emitted").textContent).toBe("Emitido por el INA el 31/10.");

  // Act: trigger failing refresh
  rerender(
    <RiverForecast
      city={city}
      fetch={fetch}
      now={now}
      refreshTick={2}
      onRun={(run) => reported.push(run)}
    />,
  );
  expect(calls).toBe(3);
  await act(async () => {
    failureGate.resolve(new Response("error", { status: 500 }));
    await flushPendingWork();
  });

  // Assert: updated forecast stays rendered without error takeover or null run report
  expect(calls).toBe(3);
  expect(screen.getByTestId("forecast-emitted").textContent).toBe("Emitido por el INA el 31/10.");
  expect(screen.queryByTestId("forecast-error")).toBeNull();
  expect(reported).not.toContain(null);
});

test("a city without a forecast ignores refreshTick bumps without extra fetches or onRun calls, and loads once on Paso de la Patria", async () => {
  // Arrange
  const concordia = requireCity("concordia");
  const paso = requireCity("paso-de-la-patria");
  const reported: (ForecastRun | null)[] = [];
  let calls = 0;
  const fetch: FetchLike = async () => {
    calls += 1;
    return new Response(readForecastFixture(), { status: 200 });
  };
  const onRun = (run: ForecastRun | null) => {
    reported.push(run);
  };
  const { rerender } = render(
    <RiverForecast city={concordia} fetch={fetch} now={now} refreshTick={0} onRun={onRun} />,
  );
  expect((await screen.findByTestId("forecast-none")).textContent).toBe(
    FORECAST_NOT_PUBLISHED_TEXT,
  );
  const initialReports = reported.length;
  expect(calls).toBe(0);

  // Act: bump refreshTick while on Concordia
  rerender(
    <RiverForecast city={concordia} fetch={fetch} now={now} refreshTick={1} onRun={onRun} />,
  );
  rerender(
    <RiverForecast city={concordia} fetch={fetch} now={now} refreshTick={2} onRun={onRun} />,
  );
  await act(async () => {
    await flushPendingWork();
  });

  // Assert: no fetches and no redundant onRun churn
  expect(calls).toBe(0);
  expect(reported).toHaveLength(initialReports);

  // Act: switch to Paso de la Patria
  rerender(<RiverForecast city={paso} fetch={fetch} now={now} refreshTick={3} onRun={onRun} />);

  // Assert: loads once
  expect((await screen.findByTestId("forecast-emitted")).textContent).toBe(EMITTED_LINE);
  expect(calls).toBe(1);
});
