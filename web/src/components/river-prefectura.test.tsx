// @vitest-environment happy-dom

import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { artCalendarDate } from "../lib/art-time";
import { formatDayMonth } from "../lib/calendar-date";
import { findCity } from "../lib/cities";
import {
  ART_OFFSET_MINUTES,
  INA_UNAVAILABLE_TEXT,
  MS_PER_HOUR,
  MS_PER_MINUTE,
  PREFECTURA_SOURCE,
  PREFECTURA_STALE_AFTER_HOURS,
  PREFECTURA_STALE_LEAD,
  PREFECTURA_STATION_IDS,
  PREFECTURA_UNAVAILABLE_TEXT,
  STATUS_BELOW_TEXT,
  STATUS_EVACUATION_TEXT,
} from "../lib/constants";
import type { City, FetchLike } from "../lib/types";
import { cityFactory, rawObservation, rawSeries } from "../test/builders";
import { hang } from "../test/fetch-stubs";
import { RiverBoard } from "./river-board";
import { RiverPrefectura } from "./river-prefectura";

const NOW = new Date("2026-10-22T18:00:00.000Z");
const now = () => NOW;
const warn = () => undefined;
const SHORT_TIMEOUT_MS = 25;
const STALE_OVERSHOOT_MS = MS_PER_MINUTE;
const ART_OFFSET_SUFFIX = "-03:00";
const ISO_SECOND_LENGTH = 19;

const MAIN_INA_BODY = rawSeries([
  rawObservation({ timestart: "2026-10-22T09:00:00.000Z", valorText: "7.77" }),
]);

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
  source: "Prefectura Naval Argentina",
});

function pasoDeLaPatria(): City {
  const city = findCity("paso-de-la-patria");
  if (city === null) {
    throw new Error("Paso de la Patria must exist in catalog");
  }
  return city;
}

function corrientes(): City {
  const city = findCity("corrientes");
  if (city === null) {
    throw new Error("Corrientes must exist in catalog");
  }
  return city;
}

function comesBefore(first: Element, second: Element): boolean {
  return (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

function pasoBoard(fetch: FetchLike) {
  return (
    <RiverBoard
      city={pasoDeLaPatria()}
      fetch={fetch}
      now={now}
      warn={warn}
      timeoutMs={SHORT_TIMEOUT_MS}
    />
  );
}

function readingOlderThanStaleLimit(clock: Date): Date {
  const ageMs = PREFECTURA_STALE_AFTER_HOURS * MS_PER_HOUR + STALE_OVERSHOOT_MS;
  return new Date(clock.getTime() - ageMs);
}

function observedAtArt(instant: Date): string {
  const shifted = new Date(instant.getTime() - ART_OFFSET_MINUTES * MS_PER_MINUTE);
  return `${shifted.toISOString().slice(0, ISO_SECOND_LENGTH)}${ART_OFFSET_SUFFIX}`;
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("RiverPrefectura isolation with RiverBoard", () => {
  test("when both INA and Prefectura succeed, both lines render in order", async () => {
    const fetch: FetchLike = async (url) => {
      if (typeof url === "string" && url.includes("/api/prefectura")) {
        return new Response(PREFECTURA_VALID_JSON, {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response(MAIN_INA_BODY, { status: 200 });
    };

    render(
      <RiverBoard
        city={pasoDeLaPatria()}
        fetch={fetch}
        now={now}
        warn={warn}
        timeoutMs={SHORT_TIMEOUT_MS}
      />,
    );

    const height = await screen.findByTestId("river-height");
    expect(height.textContent).toContain("7,77");
    expect(screen.getByTestId("river-status")).toBeTruthy();

    const prefecturaLine = await screen.findByTestId("prefectura-line");
    expect(prefecturaLine.textContent).toBe(
      "Prefectura: 6,98\u00A0m · 22/10 15:00 (ART) · Fuente: Prefectura Naval Argentina",
    );
    expect(comesBefore(height, prefecturaLine)).toBe(true);
  });

  test.each<[string, (url: string, init?: RequestInit) => Response | Promise<Response>]>([
    ["Prefectura returns 502 Bad Gateway", () => new Response("502", { status: 502 })],
    [
      "Prefectura fails network/CORS (TypeError)",
      () => {
        throw new TypeError("Failed to fetch");
      },
    ],
    [
      "Prefectura sends invalid shape",
      () =>
        new Response(JSON.stringify({ height_m: "not-a-number" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    ],
    [
      "Prefectura sends invalid JSON",
      () =>
        new Response("<script>alert(1)</script>", {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    ],
  ])(
    "when %s, INA renders 7,77 m, status stays, and prefectura shows sin dato underneath",
    async (_description, prefecturaFetch) => {
      const fetch: FetchLike = async (url, init) => {
        if (typeof url === "string" && url.includes("/api/prefectura")) {
          return await prefecturaFetch(url, init);
        }
        return new Response(MAIN_INA_BODY, { status: 200 });
      };

      render(pasoBoard(fetch));

      const height = await screen.findByTestId("river-height");
      expect(height.textContent).toContain("7,77");
      expect(screen.getByTestId("river-status")).toBeTruthy();

      const prefecturaLine = await screen.findByTestId("prefectura-line");
      expect(PREFECTURA_UNAVAILABLE_TEXT).toBe("Prefectura: sin dato");
      expect(prefecturaLine.textContent).toBe(PREFECTURA_UNAVAILABLE_TEXT);
      expect(prefecturaLine.querySelector("script")).toBeNull();
      expect(comesBefore(height, prefecturaLine)).toBe(true);
    },
  );

  test("when Prefectura times out, INA renders 7,77 m, status stays, and prefectura shows sin dato underneath", async () => {
    // Arrange
    vi.useFakeTimers();
    const fetch: FetchLike = async (url, init) => {
      if (typeof url === "string" && url.includes("/api/prefectura")) {
        return await hang(init?.signal);
      }
      return new Response(MAIN_INA_BODY, { status: 200 });
    };

    try {
      // Act
      render(pasoBoard(fetch));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(SHORT_TIMEOUT_MS);
      });
    } finally {
      vi.useRealTimers();
    }

    // Assert
    const height = await screen.findByTestId("river-height");
    expect(height.textContent).toContain("7,77");
    expect(screen.getByTestId("river-status")).toBeTruthy();
    const prefecturaLine = await screen.findByTestId("prefectura-line");
    expect(prefecturaLine.textContent).toBe(PREFECTURA_UNAVAILABLE_TEXT);
    expect(prefecturaLine.querySelector("script")).toBeNull();
    expect(comesBefore(height, prefecturaLine)).toBe(true);
  });

  test("when Prefectura is still pending, INA height and status already render and prefectura-line is absent", async () => {
    // Arrange
    const fetch: FetchLike = async (url, init) => {
      if (typeof url === "string" && url.includes("/api/prefectura")) {
        return await hang(init?.signal);
      }
      return new Response(MAIN_INA_BODY, { status: 200 });
    };

    // Act
    render(<RiverBoard city={pasoDeLaPatria()} fetch={fetch} now={now} warn={warn} />);

    // Assert
    const height = await screen.findByTestId("river-height");
    expect(height.textContent).toContain("7,77");
    expect(screen.getByTestId("river-status")).toBeTruthy();
    expect(screen.queryByTestId("prefectura-line")).toBeNull();
  });

  test("when INA fails, INA unavailable is shown and prefectura reading is displayed separately (P-8.1 (a))", async () => {
    const fetch: FetchLike = async (url) => {
      if (typeof url === "string" && url.includes("/api/prefectura")) {
        return new Response(PREFECTURA_VALID_JSON, {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      throw new TypeError("INA offline");
    };

    render(
      <RiverBoard
        city={pasoDeLaPatria()}
        fetch={fetch}
        now={now}
        warn={warn}
        timeoutMs={SHORT_TIMEOUT_MS}
      />,
    );

    const inaUnavailable = await screen.findByTestId("ina-unavailable");
    expect(inaUnavailable.textContent).toBe(INA_UNAVAILABLE_TEXT);
    expect(screen.queryByTestId("river-height")).toBeNull();

    const prefecturaLine = await screen.findByTestId("prefectura-line");
    expect(prefecturaLine.textContent).toContain("6,98");
    expect(prefecturaLine.textContent).toBe(
      "Prefectura: 6,98\u00A0m · 22/10 15:00 (ART) · Fuente: Prefectura Naval Argentina",
    );
    expect(comesBefore(inaUnavailable, prefecturaLine)).toBe(true);
  });

  test("alert colour comes only from INA: a high Prefectura height does not change a below-alert INA status", async () => {
    // Arrange
    const belowAlertInaBody = rawSeries([
      rawObservation({ timestart: "2026-10-22T09:00:00.000Z", valorText: "6.00" }),
    ]);
    const highPrefecturaJson = JSON.stringify({
      stations: {
        "paso-de-la-patria": {
          height_m: 14,
          observed_at_art: "2026-10-22T15:00:00-03:00",
          prefectura_id: "120",
        },
      },
      source: "Prefectura Naval Argentina",
    });
    const fetch: FetchLike = async (url) => {
      if (typeof url === "string" && url.includes("/api/prefectura/stations")) {
        return new Response(highPrefecturaJson, {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response(belowAlertInaBody, { status: 200 });
    };

    // Act
    render(
      <RiverBoard
        city={pasoDeLaPatria()}
        fetch={fetch}
        now={now}
        warn={warn}
        timeoutMs={SHORT_TIMEOUT_MS}
      />,
    );

    // Assert
    const height = await screen.findByTestId("river-height");
    expect(height.textContent).toContain("6,00");
    const status = screen.getByTestId("river-status");
    expect(status.textContent).toBe(STATUS_BELOW_TEXT);
    expect(status.textContent).not.toBe(STATUS_EVACUATION_TEXT);
    const prefecturaLine = await screen.findByTestId("prefectura-line");
    expect(prefecturaLine.textContent).toContain("14,00");
    expect(prefecturaLine.className).toBe("river-prefectura");
    expect(prefecturaLine.className).not.toMatch(/alerta|evacuac/i);
  });

  test("for an allowlisted city like Corrientes, both INA and Prefectura lines render in order", async () => {
    const corrientesCity = corrientes();
    const corrientesInaBody = rawSeries([
      rawObservation({
        seriesId: corrientesCity.seriesId,
        timestart: "2026-10-22T09:00:00.000Z",
        valorText: "7.77",
      }),
    ]);
    const fetch: FetchLike = async (url) => {
      if (typeof url === "string" && url.includes("/api/prefectura")) {
        return new Response(PREFECTURA_VALID_JSON, {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response(corrientesInaBody, { status: 200 });
    };

    render(
      <RiverBoard
        city={corrientesCity}
        fetch={fetch}
        now={now}
        warn={warn}
        timeoutMs={SHORT_TIMEOUT_MS}
      />,
    );

    const height = await screen.findByTestId("river-height");
    expect(height.textContent).toContain("7,77");

    const prefecturaLine = await screen.findByTestId("prefectura-line");
    expect(prefecturaLine.textContent).toBe(
      "Prefectura: 6,82\u00A0m · 22/10 15:00 (ART) · Fuente: Prefectura Naval Argentina",
    );
    expect(comesBefore(height, prefecturaLine)).toBe(true);
  });

  test("for city outside allowlist, prefectura-line is not rendered and /api/prefectura is never fetched", async () => {
    const prefecturaCallSpy = vi.fn();
    const cityOutsideAllowlist = cityFactory({ slug: "ciudad-sin-prefectura" });
    const inaBody = rawSeries([
      rawObservation({
        seriesId: cityOutsideAllowlist.seriesId,
        timestart: "2026-10-22T09:00:00.000Z",
        valorText: "7.77",
      }),
    ]);
    const fetch: FetchLike = async (url) => {
      if (typeof url === "string" && url.includes("/api/prefectura")) {
        prefecturaCallSpy();
        return new Response(PREFECTURA_VALID_JSON, { status: 200 });
      }
      return new Response(inaBody, { status: 200 });
    };

    render(
      <RiverBoard
        city={cityOutsideAllowlist}
        fetch={fetch}
        now={now}
        warn={warn}
        timeoutMs={SHORT_TIMEOUT_MS}
      />,
    );

    const height = await screen.findByTestId("river-height");
    expect(height.textContent).toContain("7,77");
    expect(screen.queryByTestId("prefectura-line")).toBeNull();
    expect(prefecturaCallSpy).not.toHaveBeenCalled();
  });
});

describe("RiverPrefectura standalone component", () => {
  test("returns null for non-allowlisted city immediately without calling fetch", () => {
    const fetch = vi.fn();
    const nonAllowlistedCity = cityFactory({ slug: "ciudad-sin-prefectura" });
    const { container } = render(
      <RiverPrefectura city={nonAllowlistedCity} fetch={fetch} now={now} />,
    );

    expect(container.firstChild).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  test("a reading older than 34 hours renders the stale Prefectura copy", async () => {
    // Arrange
    const observedAt = readingOlderThanStaleLimit(NOW);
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
    const fetch: FetchLike = async () =>
      new Response(payload, {
        status: 200,
        headers: { "content-type": "application/json" },
      });

    // Act
    render(<RiverPrefectura city={pasoDeLaPatria()} fetch={fetch} now={now} />);

    // Assert
    const line = await screen.findByTestId("prefectura-line");
    const dayMonth = formatDayMonth(artCalendarDate(observedAt));
    expect(line.textContent).toBe(`${PREFECTURA_STALE_LEAD} (${dayMonth})`);
  });

  test("when city switches from Paso de la Patria to non-allowlisted city, line disappears immediately on first render", async () => {
    // Arrange
    const fetch: FetchLike = async () =>
      new Response(PREFECTURA_VALID_JSON, {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    const nonAllowlistedCity = cityFactory({ slug: "ciudad-sin-prefectura" });
    const { rerender } = render(
      <RiverPrefectura city={pasoDeLaPatria()} fetch={fetch} now={now} />,
    );
    const line = await screen.findByTestId("prefectura-line");
    expect(line.textContent).toContain("6,98");

    // Act
    rerender(<RiverPrefectura city={nonAllowlistedCity} fetch={fetch} now={now} />);

    // Assert
    expect(screen.queryByTestId("prefectura-line")).toBeNull();
  });

  test("when city switches from Paso de la Patria to Corrientes, Paso's line disappears immediately on first render until Corrientes settles", async () => {
    // Arrange
    let fetchCount = 0;
    let resolveCorrientes!: (resp: Response) => void;
    const deferredPromise = new Promise<Response>((resolve) => {
      resolveCorrientes = resolve;
    });

    const fetch: FetchLike = async (url) => {
      const urlString = String(url);
      if (urlString.includes("/api/prefectura")) {
        fetchCount += 1;
        if (fetchCount === 1) {
          return new Response(PREFECTURA_VALID_JSON, {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }
        return await deferredPromise;
      }
      return new Response(MAIN_INA_BODY, { status: 200 });
    };

    const { rerender } = render(
      <RiverPrefectura city={pasoDeLaPatria()} fetch={fetch} now={now} />,
    );
    const initialLine = await screen.findByTestId("prefectura-line");
    expect(initialLine.textContent).toContain("6,98");

    // Act: rerender with Corrientes
    rerender(<RiverPrefectura city={corrientes()} fetch={fetch} now={now} />);

    // Assert: immediately on first render of city switch, no line is shown (0 frame flash!)
    expect(screen.queryByTestId("prefectura-line")).toBeNull();

    // Settle Corrientes
    resolveCorrientes(
      new Response(PREFECTURA_VALID_JSON, {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );

    const corrientesLine = await screen.findByTestId("prefectura-line");
    expect(corrientesLine.textContent).toContain("6,82");
  });
});
