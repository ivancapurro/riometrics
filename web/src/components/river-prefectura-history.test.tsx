// @vitest-environment happy-dom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { findCity } from "../lib/cities";
import {
  PREFECTURA_HISTORY_PARTIAL_LEAD,
  PREFECTURA_HISTORY_TITLE,
  PREFECTURA_HISTORY_TOO_FEW_TEXT,
  PREFECTURA_HISTORY_UNAVAILABLE_TEXT,
  PREFECTURA_SOURCE,
  PREFECTURA_STALE_LEAD,
} from "../lib/constants";
import type { City, FetchLike } from "../lib/types";
import { deferredResponse, flushPendingWork, hang } from "../test/fetch-stubs";
import { RiverPrefecturaHistory } from "./river-prefectura-history";

const NOW = new Date("2026-11-11T15:00:00.000Z"); // 12:00 ART
const now = () => NOW;

afterEach(() => {
  cleanup();
});

function requireCatalogCity(slug: string): City {
  const city = findCity(slug);
  if (city === null) {
    throw new Error(`Expected city ${slug} in catalog`);
  }
  return city;
}

function historyPayload(
  readings: Array<{
    observed_at_art: string;
    height_m: number;
    alert_level_m: number | null;
    evacuation_level_m: number | null;
  }>,
  days: 7 | 30 = 7,
): string {
  return JSON.stringify({
    station: "corrientes",
    prefectura_id: "130",
    days,
    source: PREFECTURA_SOURCE,
    readings,
  });
}

test("renders nothing without calling fetch for non-allowlisted city", () => {
  // Arrange
  const nonAllowlisted: City = {
    ...requireCatalogCity("corrientes"),
    slug: "ciudad-sin-prefectura",
  };
  let called = false;
  const fetch: FetchLike = async () => {
    called = true;
    return new Response("{}", { status: 200 });
  };

  // Act
  const { container } = render(
    <RiverPrefecturaHistory city={nonAllowlisted} fetch={fetch} now={now} />,
  );

  // Assert
  expect(container.innerHTML).toBe("");
  expect(called).toBe(false);
});

test("defaults to 7 días, switches to 30 días, aborts prior request, and refetches with days=30", async () => {
  // Arrange
  const requests: Array<{ url: string; signal: AbortSignal | null | undefined }> = [];
  const fetch: FetchLike = async (url, init) => {
    const urlStr = String(url);
    requests.push({ url: urlStr, signal: init.signal });
    if (urlStr.includes("days=7") && requests.length === 1) {
      return hang(init.signal);
    }
    return new Response(
      historyPayload(
        [
          {
            observed_at_art: "2026-11-11T06:00:00-03:00",
            height_m: 3.1,
            alert_level_m: 6.5,
            evacuation_level_m: 7.0,
          },
          {
            observed_at_art: "2026-11-11T12:00:00-03:00",
            height_m: 3.25,
            alert_level_m: 6.5,
            evacuation_level_m: 7.0,
          },
        ],
        30,
      ),
      { status: 200 },
    );
  };

  render(
    <RiverPrefecturaHistory city={requireCatalogCity("corrientes")} fetch={fetch} now={now} />,
  );

  // Assert default
  const btn7 = screen.getByRole("button", { name: "7 días" });
  const btn30 = screen.getByRole("button", { name: "30 días" });
  expect(btn7.getAttribute("aria-pressed")).toBe("true");
  expect(btn30.getAttribute("aria-pressed")).toBe("false");

  // Act switch to 30 días
  fireEvent.click(btn30);

  // Assert abort + refetch
  expect(requests[0]?.signal?.aborted).toBe(true);
  expect(btn30.getAttribute("aria-pressed")).toBe("true");
  expect(btn7.getAttribute("aria-pressed")).toBe("false");
  expect(await screen.findByTestId("prefectura-history-chart")).toBeTruthy();
  expect(requests[1]?.url).toContain("days=30");
});

test("renders title, SVG circles with <title> ART time, broken segments on >6h gap, and Prefectura alert/evacuation lines", async () => {
  // Arrange
  const fetch: FetchLike = async () =>
    new Response(
      historyPayload([
        {
          observed_at_art: "2026-11-10T06:00:00-03:00",
          height_m: 3.0,
          alert_level_m: 6.5,
          evacuation_level_m: 7.0,
        },
        {
          observed_at_art: "2026-11-10T12:00:00-03:00",
          height_m: 3.15,
          alert_level_m: 6.5,
          evacuation_level_m: 7.0,
        },
        {
          observed_at_art: "2026-11-11T06:00:00-03:00",
          height_m: 3.45,
          alert_level_m: 6.5,
          evacuation_level_m: 7.0,
        },
      ]),
      { status: 200 },
    );

  // Act
  render(
    <RiverPrefecturaHistory city={requireCatalogCity("corrientes")} fetch={fetch} now={now} />,
  );

  // Assert
  const chart = await screen.findByTestId("prefectura-history-chart");
  expect(screen.getByText(PREFECTURA_HISTORY_TITLE)).toBeTruthy();

  const circles = chart.querySelectorAll("circle");
  expect(circles).toHaveLength(3);
  const titles = Array.from(circles).map((c) => c.querySelector("title")?.textContent ?? "");
  expect(titles[1]).toContain("3,15");
  expect(titles[1]).toContain("10/11 12:00");

  const polylines = chart.querySelectorAll("polyline");
  expect(polylines).toHaveLength(2);

  expect(chart.textContent).toContain("Alerta");
  expect(chart.textContent).toContain("Evacuación");
});

test("omits alert and evacuation lines when levels are null", async () => {
  // Arrange
  const fetch: FetchLike = async () =>
    new Response(
      historyPayload([
        {
          observed_at_art: "2026-11-11T06:00:00-03:00",
          height_m: 3.1,
          alert_level_m: null,
          evacuation_level_m: null,
        },
        {
          observed_at_art: "2026-11-11T12:00:00-03:00",
          height_m: 3.2,
          alert_level_m: null,
          evacuation_level_m: null,
        },
      ]),
      { status: 200 },
    );

  // Act
  render(
    <RiverPrefecturaHistory city={requireCatalogCity("corrientes")} fetch={fetch} now={now} />,
  );

  // Assert
  const chart = await screen.findByTestId("prefectura-history-chart");
  expect(chart.textContent).not.toContain("Alerta");
  expect(chart.textContent).not.toContain("Evacuación");
});

test.each([0, 1])("shows few-readings notice when window has %i reading(s)", async (count) => {
  // Arrange
  const readings =
    count === 0
      ? []
      : [
          {
            observed_at_art: "2026-11-11T12:00:00-03:00",
            height_m: 3.2,
            alert_level_m: null,
            evacuation_level_m: null,
          },
        ];
  const fetch: FetchLike = async () => new Response(historyPayload(readings), { status: 200 });

  // Act
  render(
    <RiverPrefecturaHistory city={requireCatalogCity("corrientes")} fetch={fetch} now={now} />,
  );

  // Assert
  expect(await screen.findByText(PREFECTURA_HISTORY_TOO_FEW_TEXT)).toBeTruthy();
  expect(screen.queryByTestId("prefectura-history-chart")).toBeNull();
});

test("shows stale notice reusing PREFECTURA_STALE_LEAD when last reading is > 34 h old", async () => {
  // Arrange: NOW is 2026-11-11 12:00 ART; >34h ago is 2026-11-10 01:00 ART or earlier
  const fetch: FetchLike = async () =>
    new Response(
      historyPayload([
        {
          observed_at_art: "2026-11-09T12:00:00-03:00",
          height_m: 3.1,
          alert_level_m: null,
          evacuation_level_m: null,
        },
        {
          observed_at_art: "2026-11-10T00:00:00-03:00",
          height_m: 3.2,
          alert_level_m: null,
          evacuation_level_m: null,
        },
      ]),
      { status: 200 },
    );

  // Act
  render(
    <RiverPrefecturaHistory city={requireCatalogCity("corrientes")} fetch={fetch} now={now} />,
  );

  // Assert
  expect(await screen.findByTestId("prefectura-history-chart")).toBeTruthy();
  expect(screen.getByText(`${PREFECTURA_STALE_LEAD} (10/11)`)).toBeTruthy();
});

test("names the first reading when Prefectura covers fewer days than selected, and stays quiet when it reaches that day", async () => {
  const partial: FetchLike = async () =>
    new Response(
      historyPayload([
        {
          observed_at_art: "2026-11-10T09:00:00-03:00",
          height_m: 3.1,
          alert_level_m: null,
          evacuation_level_m: null,
        },
        {
          observed_at_art: "2026-11-11T12:00:00-03:00",
          height_m: 3.2,
          alert_level_m: null,
          evacuation_level_m: null,
        },
      ]),
    );

  render(
    <RiverPrefecturaHistory city={requireCatalogCity("corrientes")} fetch={partial} now={now} />,
  );

  expect(await screen.findByTestId("prefectura-history-partial")).toHaveProperty(
    "textContent",
    `${PREFECTURA_HISTORY_PARTIAL_LEAD} 10/11`,
  );

  cleanup();

  const covered: FetchLike = async () =>
    new Response(
      historyPayload([
        {
          observed_at_art: "2026-11-04T08:00:00-03:00",
          height_m: 3.0,
          alert_level_m: null,
          evacuation_level_m: null,
        },
        {
          observed_at_art: "2026-11-11T12:00:00-03:00",
          height_m: 3.2,
          alert_level_m: null,
          evacuation_level_m: null,
        },
      ]),
    );

  render(
    <RiverPrefecturaHistory city={requireCatalogCity("corrientes")} fetch={covered} now={now} />,
  );

  await screen.findByTestId("prefectura-history-chart");
  expect(screen.queryByTestId("prefectura-history-partial")).toBeNull();
});

test("degrades to 'Sin historial de Prefectura por ahora.' on fetch, HTTP, or shape error", async () => {
  // Arrange
  const fetch: FetchLike = async () => new Response("error", { status: 500 });

  // Act
  render(
    <RiverPrefecturaHistory city={requireCatalogCity("corrientes")} fetch={fetch} now={now} />,
  );

  // Assert
  expect(await screen.findByText(PREFECTURA_HISTORY_UNAVAILABLE_TEXT)).toBeTruthy();
  expect(screen.queryByTestId("prefectura-history-chart")).toBeNull();
});

function corrientesHistoryBody(
  heights: readonly [number, number] = [3.1, 3.25],
  days: 7 | 30 = 7,
): string {
  return historyPayload(
    [
      {
        observed_at_art: "2026-11-11T06:00:00-03:00",
        height_m: heights[0],
        alert_level_m: 6.5,
        evacuation_level_m: 7.0,
      },
      {
        observed_at_art: "2026-11-11T12:00:00-03:00",
        height_m: heights[1],
        alert_level_m: 6.5,
        evacuation_level_m: 7.0,
      },
    ],
    days,
  );
}

test("incrementing refreshTick updates the Prefectura history chart without flashing loading", async () => {
  // Arrange
  const city = requireCatalogCity("corrientes");
  const refreshGate = deferredResponse();
  let calls = 0;
  const fetch: FetchLike = async () => {
    calls += 1;
    if (calls === 1) {
      return new Response(corrientesHistoryBody([3.1, 3.25]), { status: 200 });
    }
    return await refreshGate.promise;
  };
  const { rerender } = render(
    <RiverPrefecturaHistory city={city} fetch={fetch} now={now} refreshTick={0} />,
  );
  const chartBefore = await screen.findByTestId("prefectura-history-chart");
  expect(chartBefore.textContent).toContain("3,25");

  // Act: trigger refresh while keeping response pending
  rerender(<RiverPrefecturaHistory city={city} fetch={fetch} now={now} refreshTick={1} />);

  // Assert: chart stays visible with no loading flash
  expect(calls).toBe(2);
  expect(screen.queryByText("Cargando historial de Prefectura…")).toBeNull();
  expect(screen.getByTestId("prefectura-history-chart").textContent).toContain("3,25");

  // Act: resolve refresh with updated height
  await act(async () => {
    refreshGate.resolve(new Response(corrientesHistoryBody([3.1, 4.15]), { status: 200 }));
    await flushPendingWork();
  });

  // Assert: updated height rendered in chart
  expect(calls).toBe(2);
  expect(screen.getByTestId("prefectura-history-chart").textContent).toContain("4,15");
});

test("keeps the rendered Prefectura history chart when a background refresh returns HTTP 500", async () => {
  // Arrange
  const city = requireCatalogCity("corrientes");
  const refreshFailure = deferredResponse();
  let calls = 0;
  const fetch: FetchLike = async () => {
    calls += 1;
    if (calls === 1) {
      return new Response(corrientesHistoryBody(), { status: 200 });
    }
    return await refreshFailure.promise;
  };
  const { rerender } = render(
    <RiverPrefecturaHistory city={city} fetch={fetch} now={now} refreshTick={0} />,
  );
  await screen.findByTestId("prefectura-history-chart");

  // Act
  rerender(<RiverPrefecturaHistory city={city} fetch={fetch} now={now} refreshTick={1} />);
  expect(calls).toBe(2);
  await act(async () => {
    refreshFailure.resolve(new Response("error", { status: 500 }));
    await flushPendingWork();
  });

  // Assert
  expect(calls).toBe(2);
  expect(screen.getByTestId("prefectura-history-chart")).toBeTruthy();
  expect(screen.queryByText(PREFECTURA_HISTORY_UNAVAILABLE_TEXT)).toBeNull();
});

test("changing the period during an in-flight Prefectura history refresh aborts the refresh and loads the new period", async () => {
  // Arrange
  const city = requireCatalogCity("corrientes");
  const refreshGate = deferredResponse();
  const thirtyDayGate = deferredResponse();
  let refreshSignal: AbortSignal | null | undefined;
  let sevenDayCalls = 0;
  const fetch: FetchLike = async (url, init) => {
    if (url.includes("days=30")) {
      return await thirtyDayGate.promise;
    }
    sevenDayCalls += 1;
    if (sevenDayCalls === 1) {
      return new Response(corrientesHistoryBody([3.1, 3.25]), { status: 200 });
    }
    refreshSignal = init.signal;
    return await refreshGate.promise;
  };
  const { rerender } = render(
    <RiverPrefecturaHistory city={city} fetch={fetch} now={now} refreshTick={0} />,
  );
  await screen.findByTestId("prefectura-history-chart");
  rerender(<RiverPrefecturaHistory city={city} fetch={fetch} now={now} refreshTick={1} />);
  expect(sevenDayCalls).toBe(2);

  // Act: switch from 7 to 30 days while refresh is pending
  fireEvent.click(screen.getByRole("button", { name: "30 días" }));

  // Assert: previous refresh aborted and loading status shown
  expect(refreshSignal?.aborted).toBe(true);
  expect(screen.getByText("Cargando historial de Prefectura…")).toBeTruthy();

  // Act: resolve 30-day response and stale 7-day refresh
  await act(async () => {
    thirtyDayGate.resolve(new Response(corrientesHistoryBody([2.9, 5.4], 30), { status: 200 }));
    refreshGate.resolve(new Response(corrientesHistoryBody([3.1, 9.9]), { status: 200 }));
    await flushPendingWork();
  });

  // Assert: 30-day chart is displayed without stale 7-day data
  const chart = screen.getByTestId("prefectura-history-chart");
  expect(chart.textContent).toContain("5,40");
  expect(chart.textContent).not.toContain("9,90");
});

test("skips fetches while on a non-allowlisted city and reloads once when returning to an allowlisted city", async () => {
  // Arrange
  const allowlistedCity = requireCatalogCity("corrientes");
  const nonAllowlistedCity: City = { ...allowlistedCity, slug: "ciudad-sin-prefectura" };
  let calls = 0;
  const fetch: FetchLike = async () => {
    calls += 1;
    return new Response(corrientesHistoryBody(), { status: 200 });
  };
  const { rerender, container } = render(
    <RiverPrefecturaHistory city={allowlistedCity} fetch={fetch} now={now} refreshTick={0} />,
  );
  await screen.findByTestId("prefectura-history-chart");
  expect(calls).toBe(1);

  // Act: leave allowlisted city and bump refreshTick while non-allowlisted
  rerender(
    <RiverPrefecturaHistory city={nonAllowlistedCity} fetch={fetch} now={now} refreshTick={1} />,
  );
  expect(container.innerHTML).toBe("");
  rerender(
    <RiverPrefecturaHistory city={nonAllowlistedCity} fetch={fetch} now={now} refreshTick={2} />,
  );
  await act(async () => {
    await flushPendingWork();
  });
  expect(calls).toBe(1);

  // Act: return to allowlisted city
  rerender(
    <RiverPrefecturaHistory city={allowlistedCity} fetch={fetch} now={now} refreshTick={3} />,
  );

  // Assert
  await screen.findByTestId("prefectura-history-chart");
  expect(calls).toBe(2);
});
