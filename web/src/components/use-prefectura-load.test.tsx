// @vitest-environment happy-dom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";

import { artCalendarDate } from "../lib/art-time";
import { formatDayMonth } from "../lib/calendar-date";
import {
  ART_OFFSET_MINUTES,
  MS_PER_HOUR,
  MS_PER_MINUTE,
  PREFECTURA_SOURCE,
  PREFECTURA_STALE_AFTER_HOURS,
  PREFECTURA_STALE_LEAD,
  PREFECTURA_STATION_IDS,
} from "../lib/constants";
import type { City, FetchLike } from "../lib/types";
import { cityFactory, requireCity } from "../test/builders";
import { deferredResponse } from "../test/fetch-stubs";
import { usePrefecturaLoad } from "./use-prefectura-load";

const NOW = new Date("2026-10-22T18:00:00.000Z");
const now = () => NOW;
const ART_OFFSET_SUFFIX = "-03:00";
const ISO_SECOND_LENGTH = 19;

const PREFECTURA_VALID_JSON = JSON.stringify({
  stations: {
    "paso-de-la-patria": {
      height_m: 6.98,
      observed_at_art: "2026-10-22T15:00:00-03:00",
      prefectura_id: "120",
    },
    corrientes: {
      height_m: 6.82,
      observed_at_art: "2026-10-22T15:00:00-03:00",
      prefectura_id: "130",
    },
  },
  source: PREFECTURA_SOURCE,
});

function observedAtArt(instant: Date): string {
  const shifted = new Date(instant.getTime() - ART_OFFSET_MINUTES * MS_PER_MINUTE);
  return `${shifted.toISOString().slice(0, ISO_SECOND_LENGTH)}${ART_OFFSET_SUFFIX}`;
}

function jsonResponse(body: string): Response {
  return new Response(body, {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

function HookHarness({
  city,
  fetch,
  initialLine,
}: {
  city: City;
  fetch: FetchLike;
  initialLine?: string | null;
}) {
  const panel = usePrefecturaLoad({ city, fetch, now, initialLine });
  return (
    <div>
      <span data-testid="panel-kind">{panel.kind}</span>
      {"line" in panel ? <span data-testid="panel-line">{panel.line}</span> : null}
    </div>
  );
}

afterEach(() => {
  cleanup();
});

describe("usePrefecturaLoad", () => {
  test("returns none for non-allowlisted city immediately without calling fetch", () => {
    // Arrange
    const fetch = vi.fn();
    const nonAllowlistedCity = cityFactory({ slug: "ciudad-sin-prefectura" });

    // Act
    render(<HookHarness city={nonAllowlistedCity} fetch={fetch} />);

    // Assert
    expect(screen.getByTestId("panel-kind").textContent).toBe("none");
    expect(fetch).not.toHaveBeenCalled();
  });

  test("formats a reading older than 34 hours with the stale Prefectura copy", async () => {
    // Arrange
    const observedAt = new Date(
      NOW.getTime() - (PREFECTURA_STALE_AFTER_HOURS * MS_PER_HOUR + MS_PER_MINUTE),
    );
    const payload = JSON.stringify({
      stations: {
        "paso-de-la-patria": {
          height_m: 6.98,
          observed_at_art: observedAtArt(observedAt),
          prefectura_id: PREFECTURA_STATION_IDS["paso-de-la-patria"],
        },
      },
      source: PREFECTURA_SOURCE,
    });
    const fetch: FetchLike = async () => jsonResponse(payload);

    // Act
    render(<HookHarness city={requireCity("paso-de-la-patria")} fetch={fetch} />);

    // Assert
    const line = await screen.findByTestId("panel-line");
    const dayMonth = formatDayMonth(artCalendarDate(observedAt));
    expect(line.textContent).toBe(`${PREFECTURA_STALE_LEAD} (${dayMonth})`);
  });

  test("clears state on frame 0 when switching from Paso de la Patria to a non-allowlisted city", async () => {
    // Arrange
    const fetch: FetchLike = async () => jsonResponse(PREFECTURA_VALID_JSON);
    const nonAllowlistedCity = cityFactory({ slug: "ciudad-sin-prefectura" });
    const { rerender } = render(
      <HookHarness city={requireCity("paso-de-la-patria")} fetch={fetch} />,
    );
    expect((await screen.findByTestId("panel-line")).textContent).toContain("6,98");

    // Act
    rerender(<HookHarness city={nonAllowlistedCity} fetch={fetch} />);

    // Assert
    expect(screen.getByTestId("panel-kind").textContent).toBe("none");
    expect(screen.queryByTestId("panel-line")).toBeNull();
  });

  test("clears state on frame 0 when switching from Paso de la Patria to Corrientes until Corrientes settles", async () => {
    // Arrange
    let fetchCount = 0;
    let resolveCorrientes!: (resp: Response) => void;
    const deferred = new Promise<Response>((resolve) => {
      resolveCorrientes = resolve;
    });
    const fetch: FetchLike = async () => {
      fetchCount += 1;
      if (fetchCount === 1) {
        return jsonResponse(PREFECTURA_VALID_JSON);
      }
      return await deferred;
    };

    const { rerender } = render(
      <HookHarness city={requireCity("paso-de-la-patria")} fetch={fetch} />,
    );
    expect((await screen.findByTestId("panel-line")).textContent).toContain("6,98");

    // Act
    rerender(<HookHarness city={requireCity("corrientes")} fetch={fetch} />);

    // Assert
    expect(screen.getByTestId("panel-kind").textContent).toBe("loading");
    expect(screen.queryByTestId("panel-line")).toBeNull();

    resolveCorrientes(jsonResponse(PREFECTURA_VALID_JSON));

    expect((await screen.findByTestId("panel-line")).textContent).toContain("6,82");
  });

  test("preserves initialLine before client fetch settles and updates when fetch completes", async () => {
    // Arrange
    const deferred = deferredResponse();
    const fetch: FetchLike = async () => await deferred.promise;
    const initialLine = "Prefectura: 6,50 m (22/10 12:00)";

    // Act
    render(
      <HookHarness
        city={requireCity("paso-de-la-patria")}
        fetch={fetch}
        initialLine={initialLine}
      />,
    );

    // Assert
    expect(screen.getByTestId("panel-kind").textContent).toBe("unavailable");
    expect(screen.getByTestId("panel-line").textContent).toBe(initialLine);

    deferred.resolve(jsonResponse(PREFECTURA_VALID_JSON));
    expect((await screen.findByTestId("panel-line")).textContent).toContain("6,98");
    expect(screen.getByTestId("panel-kind").textContent).toBe("ready");
  });
});
