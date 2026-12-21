// @vitest-environment happy-dom

import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { PREFECTURA_HISTORY_API_PATH, UPSTREAM_NOTE_TEXT } from "../lib/constants";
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

test("a gauge without levels shows its height with the no-reference-levels note and no status", async () => {
  const city = cityFactory({ upstream: { seriesId: 17, name: "Itatí", levels: null } });
  render(<RiverUpstream city={city} fetch={okFetch(itatiTwoDays())} now={now} />);

  const line = await screen.findByTestId("upstream-reading");
  expect(line.textContent).toBe(
    `6,50${NBSP}m · Medido el 22/10 · Subió 30${NBSP}cm desde el 21/10 · sin niveles de referencia`,
  );
  expect(screen.getByTestId("river-upstream").textContent).not.toContain("nivel de alerta");
});

test("a gauge reading older than 40 hours shows the stale-data warning with the reading's day", async () => {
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

test("Itatí shows the rise arrow and does not ask Prefectura for a history", async () => {
  const seen: string[] = [];
  const fetch: FetchLike = async (url) => {
    seen.push(String(url));
    return new Response(itatiTwoDays(), { status: 200 });
  };
  render(<RiverUpstream city={requireCity(PASO_SLUG)} fetch={fetch} now={now} />);

  const trend = await screen.findByTestId("upstream-trend");
  expect(trend.textContent).toContain("sube");
  expect(trend.querySelector(".upstream-arrow-up")?.getAttribute("aria-hidden")).toBe("true");
  expect(seen.some((url) => url.includes(PREFECTURA_HISTORY_API_PATH))).toBe(false);
});

test("the upstream card renders no Prefectura chart", async () => {
  const seen: string[] = [];
  const fetch: FetchLike = async (url) => {
    seen.push(String(url));
    return new Response(goyaSeries(), { status: 200 });
  };
  render(<RiverUpstream city={requireCity("santa-fe")} fetch={fetch} now={now} />);

  const card = await screen.findByTestId("river-upstream");
  expect(screen.getByRole("heading", { name: "Río arriba: Goya" })).toBeTruthy();
  expect((await screen.findByTestId("upstream-reading")).textContent).toContain(`5,48${NBSP}m`);
  expect(card.textContent).toContain(UPSTREAM_NOTE_TEXT);
  expect(screen.getByTestId("upstream-trend").textContent).toContain("sube");
  expect(card.querySelector(".upstream-chart")).toBeNull();
  expect(screen.queryByTestId("upstream-station-chart")).toBeNull();
  expect(screen.queryByTestId("upstream-chart-empty")).toBeNull();
  expect(seen.some((url) => url.includes(PREFECTURA_HISTORY_API_PATH))).toBe(false);
});

test("the upstream strip is outside the upstream card, and each chip shows height, trend, and time toward the city", async () => {
  const stations = upstreamStationsFor("paso-de-la-patria", {
    andresito: {
      heightM: 3.3,
      estado: "CRECE",
      variationM: 0.2,
      observedAt: new Date("2026-11-11T15:00:00.000Z"),
    },
    iguazu: {
      heightM: 25.1,
      estado: "ESTACIONARIO",
      variationM: 0,
      observedAt: new Date("2026-11-11T21:00:00.000Z"),
    },
    ituzaingo: {
      heightM: 3.42,
      estado: "ESTACIONARIO",
      variationM: null,
      observedAt: new Date("2026-11-11T15:00:00.000Z"),
    },
    itati: {
      heightM: null,
      estado: "BAJA",
      variationM: null,
      observedAt: null,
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
  expect(screen.getByTestId("upstream-andresito").textContent).toContain(`3,30${NBSP}m`);
  expect(screen.getByTestId("upstream-andresito").textContent).toContain(`sube +0,20${NBSP}m`);
  expect(screen.getByTestId("upstream-iguazu").textContent).toContain(`25,10${NBSP}m`);
  expect(
    screen.getByTestId("upstream-ituzaingo").querySelector(".upstream-state")?.textContent,
  ).toBe("quieto");
  expect(screen.getByTestId("upstream-ituzaingo").querySelector(".upstream-sep")?.textContent).toBe(
    "·",
  );
  expect(screen.getByTestId("upstream-ituzaingo").querySelector("time")?.textContent).toBe(
    "11/11 12:00",
  );
  expect(screen.getByTestId("upstream-itati").querySelector(".upstream-height")).toBeNull();
  expect(screen.getByTestId("upstream-itati").querySelector(".upstream-state")?.textContent).toBe(
    "baja",
  );
  expect(screen.getByTestId("upstream-itati").querySelector(".upstream-sep")).toBeNull();
  expect(
    screen.getByTestId("upstream-andresito").querySelector("time")?.getAttribute("datetime"),
  ).toBe("2026-11-11T15:00:00.000Z");
  expect(text).toContain("sube");
  expect(text).toContain("quieto");
  expect(text).toContain("baja");
  expect(text).not.toContain("Posadas");
  expect(text).toContain("Fuente: Prefectura Naval Argentina");
  expect(strip.querySelector(".upstream-arrow-up")?.getAttribute("aria-hidden")).toBe("true");
});

function goyaSeries(): string {
  return rawSeries([
    rawObservation({ seriesId: 23, timestart: "2026-10-21T03:00:00.000Z", valorText: "5.40" }),
    rawObservation({ seriesId: 23, timestart: "2026-10-22T03:00:00.000Z", valorText: "5.48" }),
  ]);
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

test("incrementing refreshTick updates the upstream reading without loading flash and keeps valid data on HTTP 500", async () => {
  // Arrange
  const city = requireCity(PASO_SLUG);
  const refreshGate = deferredResponse();
  const failureGate = deferredResponse();
  let calls = 0;
  const fetch: FetchLike = async () => {
    calls += 1;
    if (calls === 1) {
      return new Response(itatiTwoDays("6.50"), { status: 200 });
    }
    if (calls === 2) {
      return await refreshGate.promise;
    }
    return await failureGate.promise;
  };
  const { rerender } = render(
    <RiverUpstream city={city} fetch={fetch} now={now} refreshTick={0} />,
  );
  expect((await screen.findByTestId("upstream-reading")).textContent).toContain(`6,50${NBSP}m`);

  // Act: start happy-path refresh while held open
  rerender(<RiverUpstream city={city} fetch={fetch} now={now} refreshTick={1} />);

  // Assert: no loading flash
  expect(calls).toBe(2);
  expect(screen.queryByTestId("upstream-loading")).toBeNull();
  expect(screen.getByTestId("upstream-reading").textContent).toContain(`6,50${NBSP}m`);

  // Act: resolve updated reading
  await act(async () => {
    refreshGate.resolve(new Response(itatiTwoDays("7.10"), { status: 200 }));
    await flushPendingWork();
  });
  expect(screen.getByTestId("upstream-reading").textContent).toContain(`7,10${NBSP}m`);

  // Act: trigger failing refresh
  rerender(<RiverUpstream city={city} fetch={fetch} now={now} refreshTick={2} />);
  expect(calls).toBe(3);
  await act(async () => {
    failureGate.resolve(new Response("error", { status: 500 }));
    await flushPendingWork();
  });

  // Assert: updated reading preserved without unavailable state
  expect(calls).toBe(3);
  expect(screen.getByTestId("upstream-reading").textContent).toContain(`7,10${NBSP}m`);
  expect(screen.queryByTestId("upstream-unavailable")).toBeNull();
});

test("skips fetches on a city without an upstream gauge across refreshTick bumps and loads once on Paso de la Patria", async () => {
  // Arrange
  const formosa = requireCity("formosa");
  const paso = requireCity(PASO_SLUG);
  let calls = 0;
  const fetch: FetchLike = async () => {
    calls += 1;
    return new Response(itatiTwoDays("6.50"), { status: 200 });
  };
  const { rerender } = render(
    <RiverUpstream city={formosa} fetch={fetch} now={now} refreshTick={0} />,
  );
  expect(screen.queryByTestId("river-upstream")).toBeNull();

  // Act: bump refreshTick while on Formosa
  rerender(<RiverUpstream city={formosa} fetch={fetch} now={now} refreshTick={1} />);
  rerender(<RiverUpstream city={formosa} fetch={fetch} now={now} refreshTick={2} />);
  await act(async () => {
    await flushPendingWork();
  });
  expect(calls).toBe(0);

  // Act: switch to Paso de la Patria
  rerender(<RiverUpstream city={paso} fetch={fetch} now={now} refreshTick={3} />);

  // Assert
  expect((await screen.findByTestId("upstream-reading")).textContent).toContain(`6,50${NBSP}m`);
  expect(calls).toBe(1);
});
