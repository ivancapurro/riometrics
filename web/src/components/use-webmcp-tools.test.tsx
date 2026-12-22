// @vitest-environment happy-dom

import { cleanup, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, test } from "vitest";

import { PREFECTURA_API_PATH } from "../lib/constants";
import { RIVER_QUERIES } from "../lib/river-queries";
import type { City, FetchLike } from "../lib/types";
import { cityFactory, rawObservation, rawSeries, requireCity } from "../test/builders";
import { flushPendingWork } from "../test/fetch-stubs";
import { fakeModelContext, installModelContext, removeModelContext } from "../test/model-context";
import { RiverBoard } from "./river-board";

const NOW = new Date("2026-10-22T18:00:00.000Z");
const CURRENT_HEIGHT = "consultar_altura_actual";
const INA_BODY = rawSeries([
  rawObservation({ timestart: "2026-10-22T09:00:00.000Z", valorText: "7.77" }),
]);

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  removeModelContext();
});

test("an agent reads the same height the page shows, without another request", async () => {
  const context = fakeModelContext();
  installModelContext(context);
  const requested = await renderedBoardRequests();
  const beforeCall = requested.length;

  const answer = await context.call(CURRENT_HEIGHT);

  expect(screen.getByTestId("river-height").textContent).toContain("7,77");
  expect(answer).toMatchObject({ ciudad: "Paso de la Patria", altura_m: 7.77 });
  expect(requested).toHaveLength(beforeCall);
});

test("offering the tools adds no request to the page load", async () => {
  const without = await renderedBoardRequests();
  cleanup();
  window.localStorage.clear();
  installModelContext(fakeModelContext());

  const withTools = await renderedBoardRequests();

  expect([...withTools].sort()).toEqual([...without].sort());
});

test("the tools follow the city and leave with the board", async () => {
  const context = fakeModelContext();
  installModelContext(context);
  const { fetch } = recordedFetch();
  const { rerender, unmount } = render(<StrictMode>{board(cityFactory(), fetch)}</StrictMode>);
  await flushPendingWork();
  expect(context.tools.size).toBe(RIVER_QUERIES.length);

  rerender(<StrictMode>{board(requireCity("concordia"), fetch)}</StrictMode>);
  await flushPendingWork();

  expect(context.tools.size).toBe(RIVER_QUERIES.length);
  expect(await context.call("consultar_tendencia_ina")).toMatchObject({
    pagina: "https://riometrics.vercel.app/ciudad/concordia",
  });
  unmount();
  expect(context.tools.size).toBe(0);
});

async function renderedBoardRequests(): Promise<string[]> {
  const { fetch, requested } = recordedFetch();
  render(board(cityFactory(), fetch));
  await screen.findByTestId("river-height");
  await flushPendingWork();
  return requested;
}

function board(city: City, fetch: FetchLike) {
  return (
    <RiverBoard key={city.slug} city={city} fetch={fetch} now={() => NOW} warn={() => undefined} />
  );
}

function recordedFetch(): { fetch: FetchLike; requested: string[] } {
  const requested: string[] = [];
  return {
    requested,
    fetch: async (url) => {
      requested.push(url);
      return url.includes(PREFECTURA_API_PATH)
        ? new Response(null, { status: 503 })
        : new Response(INA_BODY);
    },
  };
}
