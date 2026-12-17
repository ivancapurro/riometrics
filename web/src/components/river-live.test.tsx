// @vitest-environment happy-dom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { LAST_KNOWN_NOTICE_TEXT, RETRY_LABEL, RIVER_REFRESH_INTERVAL_MS } from "../lib/constants";
import { type LastReadingStore, lastReadingStore, rememberLastReading } from "../lib/last-reading";
import { buildRiverPageView } from "../lib/river-page-view";
import type { FetchLike } from "../lib/types";
import {
  cityFactory,
  memoryCityStore,
  pageInput,
  rawObservation,
  rawSeries,
  requireCity,
} from "../test/builders";
import { deferredResponse, flushPendingWork } from "../test/fetch-stubs";
import { RiverLive } from "./river-live";

const NOW = new Date("2026-10-22T18:00:00.000Z");
const FAILED_ATTEMPTS = 2;
const PASO_SLUG = "paso-de-la-patria";
const CORRIENTES_SLUG = "corrientes";
const PASO_SERIES_PATH = "/series/18/";
const now = () => NOW;
const warn = () => undefined;

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
});

test("a slow reading of the previous city is dropped after the city changes", async () => {
  const paso = deferredResponse();
  const fetch: FetchLike = async (url) => {
    if (url.includes(PASO_SERIES_PATH)) {
      return paso.promise;
    }
    return new Response(
      rawSeries([
        rawObservation({ seriesId: requireCity(CORRIENTES_SLUG).seriesId, valorText: "6.50" }),
      ]),
      { status: 200 },
    );
  };
  const { rerender } = render(
    <RiverLive city={requireCity(PASO_SLUG)} fetch={fetch} now={now} warn={warn} />,
  );

  rerender(<RiverLive city={requireCity(CORRIENTES_SLUG)} fetch={fetch} now={now} warn={warn} />);
  expect((await screen.findByTestId("river-height")).textContent).toContain("6,50");
  await act(async () => {
    paso.resolve(new Response(rawSeries([rawObservation({ valorText: "9.99" })]), { status: 200 }));
    await flushPendingWork();
  });

  expect(screen.getByTestId("river-height").textContent).toContain("6,50");
  expect(document.body.textContent).not.toContain("9,99");
});

test("a city change drops the previous city's reading until the new city's reading arrives", async () => {
  const corrientes = deferredResponse();
  const fetch: FetchLike = async (url) => {
    if (url.includes(PASO_SERIES_PATH)) {
      return new Response(rawSeries([rawObservation({ valorText: "7.77" })]), { status: 200 });
    }
    return corrientes.promise;
  };
  const { rerender } = render(
    <RiverLive city={requireCity(PASO_SLUG)} fetch={fetch} now={now} warn={warn} />,
  );
  expect((await screen.findByTestId("river-height")).textContent).toContain("7,77");

  rerender(<RiverLive city={requireCity(CORRIENTES_SLUG)} fetch={fetch} now={now} warn={warn} />);

  expect(screen.queryByTestId("river-height")).toBeNull();
  expect(screen.getByTestId("river-loading")).toBeTruthy();
  await act(async () => {
    corrientes.resolve(
      new Response(
        rawSeries([
          rawObservation({ seriesId: requireCity(CORRIENTES_SLUG).seriesId, valorText: "6.50" }),
        ]),
        { status: 200 },
      ),
    );
    await flushPendingWork();
  });
  expect((await screen.findByTestId("river-height")).textContent).toContain("6,50");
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

test("when INA does not respond, the last height this device saw shows with the notice", async () => {
  const store = memoryCityStore();
  rememberLastReading(store, PASO_SLUG, {
    centimeters: 777,
    calendarDate: "2026-10-22",
    levels: requireCity(PASO_SLUG).levels,
  });
  const offline: FetchLike = async () => {
    throw new TypeError("offline");
  };

  render(
    <RiverLive
      city={cityFactory()}
      fetch={offline}
      now={now}
      warn={warn}
      lastReadings={lastReadingStore(() => store)}
    />,
  );

  expect((await screen.findByTestId("ina-notice")).textContent).toBe(LAST_KNOWN_NOTICE_TEXT);
  expect(screen.getByTestId("river-height").textContent).toContain("7,77");
  expect(screen.getByRole("button", { name: RETRY_LABEL })).toBeTruthy();
});

test("it refreshes on the interval and on tab focus without parallel requests", async () => {
  vi.useFakeTimers();
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    value: "visible",
  });
  const first = deferredResponse();
  const second = deferredResponse();
  let calls = 0;
  const fetch: FetchLike = async () => {
    calls += 1;
    if (calls === 1) {
      return first.promise;
    }
    return second.promise;
  };

  try {
    render(<RiverLive city={cityFactory()} fetch={fetch} now={now} warn={warn} />);
    expect(screen.getByTestId("river-loading")).toBeTruthy();
    expect(calls).toBe(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(RIVER_REFRESH_INTERVAL_MS);
    });
    fireEvent.focus(window);
    document.dispatchEvent(new Event("visibilitychange"));

    expect(calls).toBe(1);

    await act(async () => {
      first.resolve(
        new Response(rawSeries([rawObservation({ valorText: "7.77" })]), { status: 200 }),
      );
    });

    expect(calls).toBe(2);
    await act(async () => {
      second.resolve(
        new Response(rawSeries([rawObservation({ valorText: "7.77" })]), { status: 200 }),
      );
    });
    expect(screen.getByTestId("river-height").textContent).toContain("7,77");
  } finally {
    vi.useRealTimers();
  }
});

test("it clears the refresh interval when unmounted", async () => {
  vi.useFakeTimers();
  let calls = 0;
  const fetch: FetchLike = async () => {
    calls += 1;
    return new Response(rawSeries([rawObservation({ valorText: "7.77" })]), { status: 200 });
  };

  try {
    const { unmount } = render(
      <RiverLive city={cityFactory()} fetch={fetch} now={now} warn={warn} />,
    );
    expect(screen.getByTestId("river-loading")).toBeTruthy();
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByTestId("river-height")).toBeTruthy();
    unmount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(RIVER_REFRESH_INTERVAL_MS);
    });
    expect(calls).toBe(1);
  } finally {
    vi.useRealTimers();
  }
});

function failingThenReading(body: string, nextCall: () => number): FetchLike {
  return async () => {
    if (nextCall() <= FAILED_ATTEMPTS) {
      throw new TypeError("offline");
    }
    return new Response(body, { status: 200 });
  };
}

test("with initialView, renders immediately without loading flash even under StrictMode and updates when client fetch settles", async () => {
  // Arrange
  const initialView = buildRiverPageView(pageInput({ verification: null }));
  const deferred = deferredResponse();
  const fetch: FetchLike = async () => await deferred.promise;

  // Act
  render(
    <StrictMode>
      <RiverLive
        city={requireCity(PASO_SLUG)}
        initialView={initialView}
        fetch={fetch}
        now={now}
        warn={warn}
      />
    </StrictMode>,
  );

  // Assert
  expect(screen.queryByTestId("river-loading")).toBeNull();
  expect(screen.getByTestId("river-height").textContent).toContain("7,77");

  await act(async () => {
    deferred.resolve(
      new Response(rawSeries([rawObservation({ valorText: "8.15" })]), { status: 200 }),
    );
    await flushPendingWork();
  });

  expect(screen.getByTestId("river-height").textContent).toContain("8,15");
});

test("keeps an active live reading when a background refresh returns HTTP 500 and lastReadings is empty", async () => {
  // Arrange
  let shouldFail = false;
  const emptyLastReadings: LastReadingStore = {
    read: () => null,
    remember: () => undefined,
  };
  const fetch: FetchLike = async () => {
    if (shouldFail) {
      return new Response("error", { status: 500 });
    }
    return new Response(rawSeries([rawObservation({ valorText: "7.77" })]), { status: 200 });
  };

  render(
    <RiverLive
      city={requireCity(PASO_SLUG)}
      fetch={fetch}
      now={now}
      warn={warn}
      lastReadings={emptyLastReadings}
    />,
  );
  expect((await screen.findByTestId("river-height")).textContent).toContain("7,77");

  // Act
  shouldFail = true;
  fireEvent.focus(window);
  await act(async () => {
    await flushPendingWork();
  });

  // Assert
  expect(screen.getByTestId("river-height").textContent).toContain("7,77");
  expect(screen.queryByTestId("ina-unavailable")).toBeNull();
});
