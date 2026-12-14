// @vitest-environment happy-dom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import {
  PREFECTURA_HISTORY_API_PATH,
  PREFECTURA_SOURCE,
  UPSTREAM_CHART_EMPTY_TEXT,
  UPSTREAM_NOTE_TEXT,
} from "../lib/constants";
import type { FetchLike } from "../lib/types";
import { upstreamStationsFor } from "../lib/upstream-stations";
import {
  cityFactory,
  rawObservation,
  rawSeries,
  readForecastFixture,
  requireCity,
} from "../test/builders";
import { deferredResponse, flushPendingWork } from "../test/fetch-stubs";
import { RiverBoard } from "./river-board";
import { RiverUpstream } from "./river-upstream";
import { UpstreamStrip } from "./upstream-strip";

const NBSP = "\u00A0";
const NOW = new Date("2026-10-22T18:00:00.000Z");
const now = () => NOW;
const ITATI_SERIES_PATH = "/series/17/";
const PASO_SERIES_PATH = "/series/18/";
const PASO_SLUG = "paso-de-la-patria";
const CORRIENTES_SLUG = "corrientes";
const ITATI_HEADING = "Río arriba: Itatí";
const ITATI_SOURCE = "Fuente: INA (Inst. Nacional del Agua), escala Itatí.";
const ITATI_FAILURE = "Sin dato del INA para Itatí";
const ITATI_READING_LINE = `6,50${NBSP}m · Medido el 22/10 · Subió 30${NBSP}cm desde el 21/10 · Debajo del nivel de alerta`;

afterEach(() => {
  cleanup();
});

test("the card names Itatí and shows its height, reading date, 24 h trend and status", async () => {
  render(<RiverUpstream city={requireCity(PASO_SLUG)} fetch={okFetch(itatiTwoDays())} now={now} />);

  expect((await screen.findByTestId("upstream-reading")).textContent).toBe(ITATI_READING_LINE);
  expect(screen.getByRole("heading", { name: ITATI_HEADING })).toBeTruthy();
  expect(screen.getByTestId("river-upstream").textContent).toContain(UPSTREAM_NOTE_TEXT);
  expect(screen.getByTestId("river-upstream").textContent).toContain(ITATI_SOURCE);
});

test("a gauge without levels shows its height with sin niveles de referencia and no status", async () => {
  const city = cityFactory({ upstream: { seriesId: 17, name: "Itatí", levels: null } });
  render(<RiverUpstream city={city} fetch={okFetch(itatiTwoDays())} now={now} />);

  const line = await screen.findByTestId("upstream-reading");
  expect(line.textContent).toBe(
    `6,50${NBSP}m · Medido el 22/10 · Subió 30${NBSP}cm desde el 21/10 · sin niveles de referencia`,
  );
  expect(screen.getByTestId("river-upstream").textContent).not.toContain("nivel de alerta");
});

test("a gauge reading older than 40 hours says Dato viejo with the reading's day", async () => {
  const body = rawSeries([
    rawObservation({ seriesId: 17, timestart: "2026-10-20T03:00:00.000Z", valorText: "6.50" }),
  ]);
  render(<RiverUpstream city={requireCity(PASO_SLUG)} fetch={okFetch(body)} now={now} />);

  expect((await screen.findByTestId("upstream-stale")).textContent).toBe("Dato viejo (20/10)");
});

test("a slow answer for the previous city's gauge never paints under the card of the city chosen next", async () => {
  const slowItati = deferredResponse();
  let itatiSignal: AbortSignal | null | undefined;
  const fetch: FetchLike = async (url, init) => {
    if (url.includes(ITATI_SERIES_PATH)) {
      itatiSignal = init.signal;
      return slowItati.promise;
    }
    return new Response(rawSeries([rawObservation({ seriesId: 18, valorText: "4.10" })]), {
      status: 200,
    });
  };
  const { rerender } = render(
    <RiverUpstream city={requireCity(PASO_SLUG)} fetch={fetch} now={now} />,
  );

  rerender(<RiverUpstream city={requireCity(CORRIENTES_SLUG)} fetch={fetch} now={now} />);
  expect((await screen.findByTestId("upstream-reading")).textContent).toContain(`4,10${NBSP}m`);
  await act(async () => {
    slowItati.resolve(new Response(itatiTwoDays("9.99"), { status: 200 }));
    await flushPendingWork();
  });

  expect(screen.getByRole("heading", { name: "Río arriba: Paso de la Patria" })).toBeTruthy();
  expect(document.body.textContent).not.toContain("9,99");
  expect(document.body.textContent).not.toContain("Itatí");
  expect(itatiSignal?.aborted).toBe(true);
});

test("when the Itatí request fails the card says so and the rest of the page stays", async () => {
  render(<RiverBoard city={requireCity(PASO_SLUG)} fetch={splitFetch()} now={now} />);

  expect((await screen.findByTestId("upstream-unavailable")).textContent).toBe(ITATI_FAILURE);
  expect((await screen.findByTestId("river-height")).textContent).toContain(`7,77${NBSP}m`);
  expect(screen.getByTestId("river-history")).toBeTruthy();
  expect(await screen.findByTestId("forecast-emitted")).toBeTruthy();
  expect(screen.queryByTestId("ina-unavailable")).toBeNull();
});

test.each([
  ["formosa", "Formosa"],
  ["santo-tome", "Santo Tomé"],
])("%s has no upstream gauge, so there is no card and no Itatí request", async (slug) => {
  const seen: string[] = [];
  const city = requireCity(slug);
  const fetch: FetchLike = async (url) => {
    seen.push(url);
    return new Response(
      rawSeries([rawObservation({ seriesId: city.seriesId, valorText: "7.77" })]),
      {
        status: 200,
      },
    );
  };
  render(<RiverBoard city={city} fetch={fetch} now={now} />);

  await screen.findByTestId("river-height");
  expect(screen.queryByTestId("river-upstream")).toBeNull();
  expect(document.body.textContent).not.toContain("Río arriba");
  expect(seen.some((url) => url.includes(ITATI_SERIES_PATH))).toBe(false);
});

test("Itatí shows the rise arrow and Sin datos, without asking Prefectura for a history", async () => {
  const seen: string[] = [];
  const fetch: FetchLike = async (url) => {
    seen.push(String(url));
    return new Response(itatiTwoDays(), { status: 200 });
  };
  render(<RiverUpstream city={requireCity(PASO_SLUG)} fetch={fetch} now={now} />);

  const trend = await screen.findByTestId("upstream-trend");
  expect(trend.textContent).toContain("sube");
  expect(trend.querySelector(".upstream-arrow-up")?.getAttribute("aria-hidden")).toBe("true");
  expect(screen.getByTestId("upstream-chart-empty").textContent).toBe(UPSTREAM_CHART_EMPTY_TEXT);
  expect(screen.queryByRole("button", { name: "7 días" })).toBeNull();
  expect(seen.some((url) => url.includes(PREFECTURA_HISTORY_API_PATH))).toBe(false);
});

test("Santa Fe charts Goya's Prefectura readings, with alert and evacuation lines", async () => {
  const requests: string[] = [];
  render(<RiverUpstream city={requireCity("santa-fe")} fetch={goyaFetch(requests)} now={now} />);

  const chart = await screen.findByTestId("upstream-station-chart");
  expect(chart.textContent).toContain("Alerta");
  expect(chart.textContent).toContain("Evacuación");
  expect(screen.getByRole("img").getAttribute("aria-label")).toContain("Goya");
  expect(screen.getByTestId("upstream-trend").textContent).toContain("sube");
  expect(requests.some((url) => url.includes("station=goya") && url.includes("days=7"))).toBe(true);

  fireEvent.click(screen.getByRole("button", { name: "30 días" }));

  expect(await screen.findByTestId("upstream-station-chart")).toBeTruthy();
  expect(requests.some((url) => url.includes("station=goya") && url.includes("days=30"))).toBe(
    true,
  );
});

test("a Prefectura series without alert or evacuation levels draws neither line", async () => {
  const fetch: FetchLike = async (url) => {
    if (String(url).includes(PREFECTURA_HISTORY_API_PATH)) {
      return new Response(goyaHistory(7, { alert: null, evacuation: null }), { status: 200 });
    }
    return new Response(goyaSeries(), { status: 200 });
  };
  render(<RiverUpstream city={requireCity("santa-fe")} fetch={fetch} now={now} />);

  const chart = await screen.findByTestId("upstream-station-chart");
  expect(chart.textContent).not.toContain("Alerta");
  expect(chart.textContent).not.toContain("Evacuación");
});

test("when Goya's history fails the reading stays and the chart says Sin datos", async () => {
  const fetch: FetchLike = async (url) => {
    if (String(url).includes(PREFECTURA_HISTORY_API_PATH)) {
      return new Response("no", { status: 500 });
    }
    return new Response(goyaSeries(), { status: 200 });
  };
  render(<RiverUpstream city={requireCity("santa-fe")} fetch={fetch} now={now} />);

  expect(await screen.findByRole("heading", { name: "Río arriba: Goya" })).toBeTruthy();
  expect((await screen.findByTestId("upstream-reading")).textContent).toContain(`5,48${NBSP}m`);
  expect(screen.getByTestId("upstream-chart-empty").textContent).toBe(UPSTREAM_CHART_EMPTY_TEXT);
  expect(screen.queryByTestId("upstream-station-chart")).toBeNull();
});

test("one Prefectura reading is not enough to draw the chart", async () => {
  const fetch: FetchLike = async (url) => {
    if (String(url).includes(PREFECTURA_HISTORY_API_PATH)) {
      return new Response(goyaHistory(7, { alert: 5.2, evacuation: 5.7 }, 1), { status: 200 });
    }
    return new Response(goyaSeries(), { status: 200 });
  };
  render(<RiverUpstream city={requireCity("santa-fe")} fetch={fetch} now={now} />);

  expect((await screen.findByTestId("upstream-chart-empty")).textContent).toBe(
    UPSTREAM_CHART_EMPTY_TEXT,
  );
  expect(screen.queryByTestId("upstream-station-chart")).toBeNull();
});

test("Aguas arriba is not inside Río arriba, and the strip still lists stations toward the city", async () => {
  const stations = upstreamStationsFor("paso-de-la-patria", {
    andresito: {
      estado: "CRECE",
      variationM: 0.2,
      observedAt: new Date("2026-11-11T15:00:00.000Z"),
    },
    iguazu: {
      estado: "ESTACIONARIO",
      variationM: 0,
      observedAt: new Date("2026-11-11T21:00:00.000Z"),
    },
    itati: {
      estado: "BAJA",
      variationM: -0.01,
      observedAt: new Date("2026-11-11T21:00:00.000Z"),
    },
  });
  render(<RiverUpstream city={requireCity(PASO_SLUG)} fetch={okFetch(itatiTwoDays())} now={now} />);

  expect(screen.queryByTestId("upstream-strip")).toBeNull();
  cleanup();
  render(<UpstreamStrip stations={stations} />);
  const strip = screen.getByTestId("upstream-strip");
  const text = strip.textContent ?? "";
  expect(strip.closest("[data-testid='river-upstream']")).toBeNull();
  expect(text.indexOf("Andresito")).toBeLessThan(text.indexOf("Iguazú"));
  expect(text.indexOf("Iguazú")).toBeLessThan(text.indexOf("Itatí"));
  expect(text).toContain("sube");
  expect(text).toContain("quieto");
  expect(text).toContain("baja");
  expect(text).not.toContain("Posadas");
  expect(text).toContain("Fuente: Prefectura Naval Argentina");
  expect(strip.querySelector(".upstream-arrow-up")?.getAttribute("aria-hidden")).toBe("true");
});

const GOYA_PREFECTURA_ID = "170";

type HistoryLevels = {
  alert: number | null;
  evacuation: number | null;
};

function goyaFetch(requests: string[]): FetchLike {
  return async (url) => {
    const href = String(url);
    requests.push(href);
    if (href.includes(PREFECTURA_HISTORY_API_PATH)) {
      const days = href.includes("days=30") ? 30 : 7;
      return new Response(goyaHistory(days), { status: 200 });
    }
    return new Response(goyaSeries(), { status: 200 });
  };
}

function goyaSeries(): string {
  return rawSeries([
    rawObservation({ seriesId: 23, timestart: "2026-10-21T03:00:00.000Z", valorText: "5.40" }),
    rawObservation({ seriesId: 23, timestart: "2026-10-22T03:00:00.000Z", valorText: "5.48" }),
  ]);
}

function goyaHistory(
  days: 7 | 30,
  levels: HistoryLevels = { alert: 5.2, evacuation: 5.7 },
  points = 2,
): string {
  const readings = [
    {
      observed_at_art: "2026-10-21T09:00:00-03:00",
      height_m: 5.4,
      alert_level_m: levels.alert,
      evacuation_level_m: levels.evacuation,
    },
    {
      observed_at_art: "2026-10-22T09:00:00-03:00",
      height_m: 5.48,
      alert_level_m: levels.alert,
      evacuation_level_m: levels.evacuation,
    },
  ].slice(0, points);
  return JSON.stringify({
    station: "goya",
    prefectura_id: GOYA_PREFECTURA_ID,
    days,
    source: PREFECTURA_SOURCE,
    readings,
  });
}

function itatiTwoDays(valorText = "6.50"): string {
  return rawSeries([
    rawObservation({ seriesId: 17, timestart: "2026-10-21T03:00:00.000Z", valorText: "6.20" }),
    rawObservation({ seriesId: 17, timestart: "2026-10-22T03:00:00.000Z", valorText }),
  ]);
}

function okFetch(body: string): FetchLike {
  return async () => new Response(body, { status: 200 });
}

function splitFetch(): FetchLike {
  const pasoBody = rawSeries([rawObservation({ seriesId: 18, valorText: "7.77" })]);
  return async (url) => {
    if (url.includes(ITATI_SERIES_PATH)) {
      return new Response("no", { status: 500 });
    }
    if (url.includes(PASO_SERIES_PATH)) {
      return new Response(pasoBody, { status: 200 });
    }
    return new Response(readForecastFixture(), { status: 200 });
  };
}
