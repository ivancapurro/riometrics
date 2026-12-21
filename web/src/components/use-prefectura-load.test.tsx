// @vitest-environment happy-dom

import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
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
import type { PrefecturaLoadResult } from "../lib/load-prefectura";
import type { City, FetchLike } from "../lib/types";
import { cityFactory, requireCity } from "../test/builders";
import { deferredResponse, flushPendingWork } from "../test/fetch-stubs";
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
  initial,
  refreshTick,
}: {
  city: City;
  fetch: FetchLike;
  initial?: PrefecturaLoadResult;
  refreshTick?: number;
}) {
  const panel = usePrefecturaLoad({ city, fetch, now, initial, refreshTick });
  return (
    <div>
      <span data-testid="panel-kind">{panel.kind}</span>
      {"line" in panel ? <span data-testid="panel-line">{panel.line}</span> : null}
      {"gauges" in panel && panel.gauges !== undefined ? (
        <span data-testid="panel-gauges">{Object.keys(panel.gauges).join(",")}</span>
      ) : null}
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

  test("seeds ready panel immediately without blanking on mount and updates when fetch completes", async () => {
    // Arrange
    const deferred = deferredResponse();
    const fetch: FetchLike = async () => await deferred.promise;
    const seeded: PrefecturaLoadResult = {
      kind: "ready",
      line: "Prefectura: 6,50 m (22/10 12:00)",
      reading: {
        centimeters: 650,
        observedAt: new Date("2026-10-22T15:00:00.000Z"),
        source: PREFECTURA_SOURCE,
        trend: null,
      },
    };

    // Act
    render(<HookHarness city={requireCity("paso-de-la-patria")} fetch={fetch} initial={seeded} />);

    // Assert
    expect(screen.getByTestId("panel-kind").textContent).toBe("ready");
    expect(screen.getByTestId("panel-line").textContent).toBe(seeded.line);

    deferred.resolve(jsonResponse(PREFECTURA_VALID_JSON));
    expect((await screen.findByTestId("panel-line")).textContent).toContain("6,98");
    expect(screen.getByTestId("panel-kind").textContent).toBe("ready");
  });

  test("keeps seeded ready panel when client fetch fails with unavailable", async () => {
    // Arrange
    const fetch: FetchLike = async () => new Response("error", { status: 500 });
    const seeded: PrefecturaLoadResult = {
      kind: "ready",
      line: "Prefectura: 6,50 m (22/10 12:00)",
      reading: {
        centimeters: 650,
        observedAt: new Date("2026-10-22T15:00:00.000Z"),
        source: PREFECTURA_SOURCE,
        trend: null,
      },
    };

    // Act
    render(<HookHarness city={requireCity("paso-de-la-patria")} fetch={fetch} initial={seeded} />);
    await Promise.resolve();
    await Promise.resolve();

    // Assert
    expect(screen.getByTestId("panel-kind").textContent).toBe("ready");
    expect(screen.getByTestId("panel-line").textContent).toBe(seeded.line);
  });

  test("keeps seeded upstream gauges when the client refresh fails", async () => {
    // Arrange
    const fetch: FetchLike = async () => new Response("error", { status: 500 });
    const seeded: PrefecturaLoadResult = {
      kind: "unavailable",
      line: "Prefectura: sin dato",
      gauges: {
        iguazu: {
          heightM: 25.1,
          estado: "CRECE",
          variationM: 0.2,
          observedAt: new Date("2026-11-11T15:00:00.000Z"),
        },
      },
    };

    // Act
    render(<HookHarness city={requireCity("corrientes")} fetch={fetch} initial={seeded} />);
    await Promise.resolve();
    await Promise.resolve();

    // Assert
    expect(screen.getByTestId("panel-kind").textContent).toBe("unavailable");
    expect(screen.getByTestId("panel-gauges").textContent).toBe("iguazu");
  });

  test("replaces seeded gauges when a later payload brings new ones", async () => {
    // Arrange
    const fetch: FetchLike = async () =>
      new Response(
        JSON.stringify({
          stations: {
            "paso-de-la-patria": {
              height_m: 6.98,
              observed_at_art: "2026-11-11T18:00:00-03:00",
              prefectura_id: "120",
            },
          },
          gauges: {
            itati: {
              height_m: 7.21,
              estado: "BAJA",
              variation_m: -0.01,
              observed_at_art: "2026-11-11T18:00:00-03:00",
            },
          },
          source: PREFECTURA_SOURCE,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    const seeded: PrefecturaLoadResult = {
      kind: "unavailable",
      line: "Prefectura: sin dato",
      gauges: {
        iguazu: {
          heightM: 25.1,
          estado: "CRECE",
          variationM: 0.2,
          observedAt: new Date("2026-11-11T15:00:00.000Z"),
        },
      },
    };

    // Act
    render(<HookHarness city={requireCity("corrientes")} fetch={fetch} initial={seeded} />);

    // Assert
    expect((await screen.findByTestId("panel-gauges")).textContent).toBe("itati");
  });

  test("non-allowlisted city stays none without calling fetch even when initial is provided", () => {
    // Arrange
    const fetch = vi.fn();
    const nonAllowlistedCity = cityFactory({ slug: "ciudad-sin-prefectura" });
    const seeded: PrefecturaLoadResult = {
      kind: "ready",
      line: "Prefectura: 6,50 m (22/10 12:00)",
      reading: {
        centimeters: 650,
        observedAt: new Date("2026-10-22T15:00:00.000Z"),
        source: PREFECTURA_SOURCE,
        trend: null,
      },
    };

    // Act
    render(<HookHarness city={nonAllowlistedCity} fetch={fetch} initial={seeded} />);

    // Assert
    expect(screen.getByTestId("panel-kind").textContent).toBe("none");
    expect(fetch).not.toHaveBeenCalled();
  });

  test("allowlisted city with initial kind none still runs client load", async () => {
    // Arrange
    const fetch: FetchLike = async () => jsonResponse(PREFECTURA_VALID_JSON);

    // Act
    render(
      <HookHarness
        city={requireCity("paso-de-la-patria")}
        fetch={fetch}
        initial={{ kind: "none" }}
      />,
    );

    // Assert
    expect((await screen.findByTestId("panel-line")).textContent).toContain("6,98");
    expect(screen.getByTestId("panel-kind").textContent).toBe("ready");
  });

  test("is idempotent under StrictMode when seeded with ready", async () => {
    // Arrange
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const fetch: FetchLike = async () => {
      await gate;
      return jsonResponse(PREFECTURA_VALID_JSON);
    };
    const seeded = seededPrefecturaReady();

    // Act
    render(
      <StrictMode>
        <HookHarness city={requireCity("paso-de-la-patria")} fetch={fetch} initial={seeded} />
      </StrictMode>,
    );

    // Assert
    expect(screen.getByTestId("panel-kind").textContent).toBe("ready");
    expect(screen.getByTestId("panel-line").textContent).toBe(seeded.line);

    release();
    expect((await screen.findByTestId("panel-line")).textContent).toContain("6,98");
    expect(screen.getByTestId("panel-kind").textContent).toBe("ready");
  });

  test("incrementing refreshTick updates reading and gauges without flashing loading or reverting to SSR seed", async () => {
    // Arrange
    const city = requireCity("paso-de-la-patria");
    const seeded = seededPrefecturaReady();
    const initialPayload = prefecturaStationsPayload({
      pasoHeightMeters: 6.98,
      observedAtArt: "2026-10-22T12:00:00-03:00",
      gauges: {
        itati: { heightMeters: 7.21, observedAtArt: "2026-10-22T12:00:00-03:00" },
      },
    });
    const updatedPayload = prefecturaStationsPayload({
      pasoHeightMeters: 7.45,
      observedAtArt: "2026-10-22T15:00:00-03:00",
      gauges: {
        itati: {
          heightMeters: 8.1,
          observedAtArt: "2026-10-22T15:00:00-03:00",
          variationMeters: 0.1,
        },
        corrientes: {
          heightMeters: 7.0,
          observedAtArt: "2026-10-22T15:00:00-03:00",
          variationMeters: 0.04,
        },
      },
    });
    const deferred = deferredResponse();
    let calls = 0;
    const fetch: FetchLike = async () => {
      calls += 1;
      return calls === 1 ? jsonResponse(initialPayload) : await deferred.promise;
    };
    const { rerender } = render(
      <HookHarness city={city} fetch={fetch} initial={seeded} refreshTick={0} />,
    );
    await waitFor(() => {
      expect(screen.getByTestId("panel-line").textContent).toContain("6,98");
    });

    // Act: trigger refresh while keeping response pending
    rerender(<HookHarness city={city} fetch={fetch} initial={seeded} refreshTick={1} />);

    // Assert: neither loading nor SSR seed 6,50 flashes
    expect(screen.getByTestId("panel-kind").textContent).toBe("ready");
    expect(screen.getByTestId("panel-line").textContent).toContain("6,98");

    // Act: resolve refresh
    await act(async () => {
      deferred.resolve(jsonResponse(updatedPayload));
      await flushPendingWork();
    });

    // Assert: updated reading and gauges appear
    expect(calls).toBe(2);
    expect(screen.getByTestId("panel-line").textContent).toContain("7,45");
    expect(screen.getByTestId("panel-gauges").textContent).toBe("itati,corrientes");
  });

  test("keeps the latest client ready reading when a refresh fails even with an SSR seed", async () => {
    // Arrange
    const city = requireCity("paso-de-la-patria");
    const seeded = seededPrefecturaReady();
    const refreshFailure = deferredResponse();
    let calls = 0;
    const fetch: FetchLike = async () => {
      calls += 1;
      return calls === 1 ? jsonResponse(PREFECTURA_VALID_JSON) : await refreshFailure.promise;
    };
    const { rerender } = render(
      <HookHarness city={city} fetch={fetch} initial={seeded} refreshTick={0} />,
    );
    await waitFor(() => {
      expect(screen.getByTestId("panel-line").textContent).toContain("6,98");
    });

    // Act
    rerender(<HookHarness city={city} fetch={fetch} initial={seeded} refreshTick={1} />);
    expect(calls).toBe(2);
    await act(async () => {
      refreshFailure.resolve(new Response("error", { status: 500 }));
      await flushPendingWork();
    });

    // Assert: client 6,98 beats both unavailable and SSR seed 6,50
    expect(calls).toBe(2);
    expect(screen.getByTestId("panel-kind").textContent).toBe("ready");
    expect(screen.getByTestId("panel-line").textContent).toContain("6,98");
  });

  test("keeps upstream gauges when a refresh fails while current panel is unavailable with gauges", async () => {
    // Arrange
    const city = requireCity("paso-de-la-patria");
    const gaugesOnlyPayload = JSON.stringify({
      stations: {},
      gauges: {
        itati: {
          height_m: 7.4,
          estado: "CRECE",
          variation_m: 0.05,
          observed_at_art: "2026-10-22T15:00:00-03:00",
        },
      },
      source: PREFECTURA_SOURCE,
    });
    const refreshFailure = deferredResponse();
    let calls = 0;
    const fetch: FetchLike = async () => {
      calls += 1;
      return calls === 1 ? jsonResponse(gaugesOnlyPayload) : await refreshFailure.promise;
    };
    const { rerender } = render(<HookHarness city={city} fetch={fetch} refreshTick={0} />);
    expect((await screen.findByTestId("panel-gauges")).textContent).toBe("itati");
    expect(screen.getByTestId("panel-kind").textContent).toBe("unavailable");

    // Act
    rerender(<HookHarness city={city} fetch={fetch} refreshTick={1} />);
    expect(calls).toBe(2);
    await act(async () => {
      refreshFailure.resolve(new Response("error", { status: 500 }));
      await flushPendingWork();
    });

    // Assert
    expect(calls).toBe(2);
    expect(screen.getByTestId("panel-kind").textContent).toBe("unavailable");
    expect(screen.getByTestId("panel-gauges").textContent).toBe("itati");
  });

  test("skips fetches on a non-allowlisted city across refreshTick bumps and loads once on an allowlisted city", async () => {
    // Arrange
    const allowlistedCity = requireCity("paso-de-la-patria");
    const nonAllowlistedCity: City = { ...allowlistedCity, slug: "ciudad-sin-prefectura" };
    let calls = 0;
    const fetch: FetchLike = async () => {
      calls += 1;
      return jsonResponse(PREFECTURA_VALID_JSON);
    };
    const { rerender } = render(
      <HookHarness city={nonAllowlistedCity} fetch={fetch} refreshTick={0} />,
    );
    expect(screen.getByTestId("panel-kind").textContent).toBe("none");

    // Act: bump refreshTick while non-allowlisted
    rerender(<HookHarness city={nonAllowlistedCity} fetch={fetch} refreshTick={1} />);
    rerender(<HookHarness city={nonAllowlistedCity} fetch={fetch} refreshTick={2} />);
    await act(async () => {
      await flushPendingWork();
    });
    expect(calls).toBe(0);

    // Act: switch to allowlisted city
    rerender(<HookHarness city={allowlistedCity} fetch={fetch} refreshTick={3} />);

    // Assert
    expect((await screen.findByTestId("panel-line")).textContent).toContain("6,98");
    expect(calls).toBe(1);
  });
});

type PrefecturaTestGauge = {
  heightMeters: number;
  observedAtArt: string;
  variationMeters?: number;
};

type PrefecturaTestPayloadInput = {
  pasoHeightMeters: number;
  observedAtArt: string;
  gauges?: Record<string, PrefecturaTestGauge>;
};

const DEFAULT_VARIATION_METERS = 0.05;

function seededPrefecturaReady(): Extract<PrefecturaLoadResult, { kind: "ready" }> {
  return {
    kind: "ready",
    line: "Prefectura: 6,50 m (22/10 12:00)",
    reading: {
      centimeters: 650,
      observedAt: new Date("2026-10-22T15:00:00.000Z"),
      source: PREFECTURA_SOURCE,
      trend: null,
    },
  };
}

function prefecturaGaugeEntry(gauge: PrefecturaTestGauge) {
  return {
    height_m: gauge.heightMeters,
    estado: "CRECE",
    variation_m: gauge.variationMeters ?? DEFAULT_VARIATION_METERS,
    observed_at_art: gauge.observedAtArt,
  };
}

function prefecturaStationsPayload(input: PrefecturaTestPayloadInput): string {
  const gauges: Record<string, ReturnType<typeof prefecturaGaugeEntry>> = {};
  for (const [slug, gauge] of Object.entries(input.gauges ?? {})) {
    gauges[slug] = prefecturaGaugeEntry(gauge);
  }
  return JSON.stringify({
    stations: {
      "paso-de-la-patria": {
        height_m: input.pasoHeightMeters,
        observed_at_art: input.observedAtArt,
        prefectura_id: PREFECTURA_STATION_IDS["paso-de-la-patria"],
      },
    },
    gauges,
    source: PREFECTURA_SOURCE,
  });
}
