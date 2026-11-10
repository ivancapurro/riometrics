// @vitest-environment happy-dom

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";

import {
  OPEN_METEO_HOME_URL,
  OPEN_METEO_LICENSE_NAME,
  OPEN_METEO_LICENSE_URL,
  OPEN_METEO_NAME,
  RAIN_ERROR_TEXT,
  RAIN_TITLE,
} from "../lib/constants";
import { rainForecastUrl } from "../lib/rain-forecast";
import type { FetchLike } from "../lib/types";
import { hang } from "../test/fetch-stubs";
import { RainForecast } from "./rain-forecast";

const NBSP = "\u00A0";
const NOW = new Date("2026-10-22T18:17:00.000Z");
const now = () => NOW;
const WEEK = [
  "2026-10-22",
  "2026-10-23",
  "2026-10-24",
  "2026-10-25",
  "2026-10-26",
  "2026-10-27",
  "2026-10-28",
] as const;
const AMOUNTS = [0, 12, null, 1.5, 0.2, 2, 0] as const;
const WEEK_LINES = [
  `Paso de la Patria · 22/10: 0${NBSP}mm`,
  `Paso de la Patria · 23/10: 12${NBSP}mm`,
  "Paso de la Patria · 24/10: sin dato",
  `Paso de la Patria · 25/10: 1,5${NBSP}mm`,
  `Paso de la Patria · 26/10: 0,2${NBSP}mm`,
  `Paso de la Patria · 27/10: 2${NBSP}mm`,
  `Paso de la Patria · 28/10: 0${NBSP}mm`,
];
const OPEN_METEO_GET = {
  method: "GET",
  credentials: "omit",
  referrerPolicy: "no-referrer",
  accept: "application/json",
};
const RIVER_HEIGHT_WORDS = /altura|\bcm\b|sube|subir|crecida/i;

afterEach(() => {
  cleanup();
});

test("shows the 7 days, the consult time in ART, and the Open-Meteo links", async () => {
  const seen: string[] = [];
  let initSeen: RequestInit | undefined;
  const fetch = okFetch(seen, (init) => {
    initSeen = init;
  });
  render(<RainForecast fetch={fetch} now={now} />);

  const items = within(await screen.findByTestId("rain-days")).getAllByRole("listitem");

  expect(screen.getByRole("heading", { name: RAIN_TITLE }).textContent).toBe(
    "Lluvia prevista (7 días)",
  );
  expect(items.map((item) => item.textContent)).toEqual(WEEK_LINES);
  expect(items[2]?.textContent).not.toContain("mm");
  expect(screen.getByTestId("rain-consulted").textContent).toBe("Consultado el 22/10 15:17 (ART).");
  expect(seen).toEqual([rainForecastUrl()]);
  expect(requestOf(initSeen)).toEqual(OPEN_METEO_GET);
  expect(initSeen?.signal).toBeInstanceOf(AbortSignal);
  expect(attributionHrefs()).toEqual([OPEN_METEO_HOME_URL, OPEN_METEO_LICENSE_URL]);
  expect(attributionNames()).toEqual([OPEN_METEO_NAME, OPEN_METEO_LICENSE_NAME]);
  expect(attributionRels()).toEqual(["noopener noreferrer", "noopener noreferrer"]);
  expect(screen.getByTestId("rain-forecast").textContent).not.toMatch(RIVER_HEIGHT_WORDS);
});

test.each([
  [
    "the network fails",
    async () => {
      throw new TypeError("offline");
    },
  ],
  ["Open-Meteo responds 429", async () => new Response("no", { status: 429 })],
  ["Open-Meteo responds 500", async () => new Response("no", { status: 500 })],
  ["Open-Meteo changes the JSON shape", async () => new Response("{}", { status: 200 })],
])("when %s the section says Sin pronóstico de lluvia", async (_label, fetch) => {
  render(<RainForecast fetch={fetch} now={now} />);

  expect((await screen.findByTestId("rain-error")).textContent).toBe("Sin pronóstico de lluvia");
  expect(RAIN_ERROR_TEXT).toBe("Sin pronóstico de lluvia");
  expect(screen.queryByTestId("rain-days")).toBeNull();
  expect(screen.queryByText("Reintentar")).toBeNull();
});

test("unmount aborts the Open-Meteo request", async () => {
  let signal: AbortSignal | undefined;
  const fetch: FetchLike = (_url, init) => {
    signal = init.signal ?? undefined;
    return hang(init.signal);
  };
  const { unmount } = render(<RainForecast fetch={fetch} now={now} />);

  await waitFor(() => {
    expect(signal).toBeInstanceOf(AbortSignal);
  });
  unmount();

  expect(signal?.aborted).toBe(true);
});

function requestOf(init: RequestInit | undefined): {
  method: string | undefined;
  credentials: RequestCredentials | undefined;
  referrerPolicy: ReferrerPolicy | undefined;
  accept: string | null;
} {
  return {
    method: init?.method,
    credentials: init?.credentials,
    referrerPolicy: init?.referrerPolicy,
    accept: new Headers(init?.headers).get("accept"),
  };
}

function okFetch(seen: string[], capture: (init: RequestInit) => void): FetchLike {
  return async (url, init) => {
    seen.push(url);
    capture(init);
    return new Response(JSON.stringify({ daily: { time: WEEK, precipitation_sum: AMOUNTS } }), {
      status: 200,
    });
  };
}

function attributionHrefs(): (string | null)[] {
  return attributionLinks().map((link) => link.getAttribute("href"));
}

function attributionNames(): (string | null)[] {
  return attributionLinks().map((link) => link.textContent);
}

function attributionRels(): (string | null)[] {
  return attributionLinks().map((link) => link.getAttribute("rel"));
}

function attributionLinks(): HTMLElement[] {
  return within(screen.getByTestId("rain-attribution")).getAllByRole("link");
}
