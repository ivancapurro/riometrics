// @vitest-environment happy-dom

import { cleanup, render, waitFor } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { CityPage } from "./city-page";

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

test("the first HTML shows the default city heading and the loading text, with no board yet", () => {
  const html = renderToStaticMarkup(<CityPage />);

  expect(html).toContain('<h1 class="city-title">Paso de la Patria</h1>');
  expect(html).toContain("Cargando la lectura del INA");
  expect(html).not.toContain('data-testid="river-history"');
});
