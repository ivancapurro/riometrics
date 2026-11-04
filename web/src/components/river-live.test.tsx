// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { RETRY_LABEL } from "../lib/constants";
import type { FetchLike } from "../lib/types";
import { cityFactory, rawObservation, rawSeries } from "../test/builders";
import { RiverLive } from "./river-live";

const NOW = new Date("2026-10-22T18:00:00.000Z");
const FAILED_ATTEMPTS = 2;
const now = () => NOW;
const warn = () => undefined;

afterEach(() => {
  cleanup();
});

test("two failed fetches then Reintentar reads INA again and shows the reading", async () => {
  let calls = 0;
  const body = rawSeries([rawObservation({ valorText: "7.77" })]);
  const fetch = failingThenReading(body, () => {
    calls += 1;
    return calls;
  });

  render(<RiverLive city={cityFactory()} fetch={fetch} now={now} warn={warn} />);
  const retry = await screen.findByRole("button", { name: RETRY_LABEL });

  expect(calls).toBe(FAILED_ATTEMPTS);
  fireEvent.click(retry);
  const height = await screen.findByTestId("river-height");
  expect(height.textContent).toContain("7,77");
  expect(calls).toBe(FAILED_ATTEMPTS + 1);
});

function failingThenReading(body: string, nextCall: () => number): FetchLike {
  return async () => {
    if (nextCall() <= FAILED_ATTEMPTS) {
      throw new TypeError("offline");
    }
    return new Response(body, { status: 200 });
  };
}
