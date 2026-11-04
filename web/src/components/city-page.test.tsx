// @vitest-environment happy-dom

import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { rawObservation, rawSeries } from "../test/builders";
import { deferredResponse, flushPendingWork } from "../test/fetch-stubs";
import { CityPage } from "./city-page";

const PASO_SERIES_ID = 18;
const CORRIENTES_SERIES_ID = 19;
const PASO_SERIES_PATH = `/series/${PASO_SERIES_ID}/`;
const CORRIENTES_SERIES_PATH = `/series/${CORRIENTES_SERIES_ID}/`;

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("the page asks INA only for the city in the URL, never for the default city first", async () => {
  window.history.replaceState(null, "", "/?ciudad=goya");
  const requested: string[] = [];
  vi.stubGlobal("fetch", async (url: string) => {
    requested.push(url);
    return new Response("[]", { status: 200 });
  });

  render(<CityPage />);

  await waitFor(() => {
    expect(requested.length).toBeGreaterThan(0);
  });
  expect(requested.join("\n")).toContain("/a5/obs/puntual/series/23/observaciones");
  expect(requested.join("\n")).not.toContain("/series/18/");
  expect(requested.join("\n")).not.toContain("estacion_id=19");
});

test("a slow reading of the city left behind never paints under the city chosen next", async () => {
  window.history.replaceState(null, "", "/?ciudad=paso-de-la-patria");
  const slowPaso = deferredResponse();
  vi.stubGlobal("fetch", async (url: string) => {
    if (url.includes(PASO_SERIES_PATH)) {
      return slowPaso.promise;
    }
    if (url.includes(CORRIENTES_SERIES_PATH)) {
      return new Response(
        rawSeries([rawObservation({ seriesId: CORRIENTES_SERIES_ID, valorText: "6.50" })]),
        { status: 200 },
      );
    }
    return new Response("[]", { status: 200 });
  });
  render(<CityPage />);

  fireEvent.change(await screen.findByTestId("city-select"), {
    target: { value: "corrientes" },
  });
  expect((await screen.findByTestId("river-height")).textContent).toContain("6,50");
  await act(async () => {
    slowPaso.resolve(
      new Response(rawSeries([rawObservation({ seriesId: PASO_SERIES_ID, valorText: "9.99" })]), {
        status: 200,
      }),
    );
    await flushPendingWork();
  });

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "Altura del río en Corrientes",
  );
  expect(screen.getByTestId("river-height").textContent).toContain("6,50");
  expect(document.body.textContent).not.toContain("9,99");
});

test("the document title names the city the page opens on", async () => {
  window.history.replaceState(null, "", "/?ciudad=goya");
  vi.stubGlobal("fetch", async () => new Response("[]", { status: 200 }));

  render(<CityPage />);

  await waitFor(() => {
    expect(document.title).toBe("Altura del río en Goya | Riometrics");
  });
});

test("the first HTML shows the default city heading and the loading text, with no board yet", () => {
  const html = renderToStaticMarkup(<CityPage />);

  expect(html).toContain('<h1 class="city-title">Altura del río en Paso de la Patria</h1>');
  expect(html).toContain("Cargando la lectura del INA");
  expect(html).not.toContain('data-testid="river-history"');
});
