// @vitest-environment happy-dom

import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import {
  EMPTY_READINGS_TEXT,
  INA_UNAVAILABLE_TEXT,
  PREFECTURA_SOURCE,
  PREFECTURA_UNAVAILABLE_TEXT,
  STATUS_ALERT_TEXT,
  STATUS_BELOW_TEXT,
  STATUS_EVACUATION_TEXT,
} from "../lib/constants";
import type { FetchLike } from "../lib/types";
import { cityFactory, rawObservation, rawSeries, requireCity } from "../test/builders";
import { hang } from "../test/fetch-stubs";
import { RiverBoard } from "./river-board";
import { RiverPrefectura } from "./river-prefectura";

const NOW = new Date("2026-10-22T18:00:00.000Z");
const now = () => NOW;
const warn = () => undefined;
const SHORT_TIMEOUT_MS = 25;

const MAIN_INA_BODY = rawSeries([
  rawObservation({ timestart: "2026-10-22T09:00:00.000Z", valorText: "7.77" }),
]);

const PREFECTURA_WITHIN_TIE_JSON = JSON.stringify({
  stations: {
    "paso-de-la-patria": {
      height_m: 6.98,
      observed_at_art: "2026-10-22T08:00:00-03:00",
      prefectura_id: "120",
    },
    corrientes: {
      height_m: 6.82,
      observed_at_art: "2026-10-22T08:00:00-03:00",
      prefectura_id: "130",
    },
  },
  source: PREFECTURA_SOURCE,
});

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

function comesBefore(first: Element, second: Element): boolean {
  return (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

function pasoBoard(fetch: FetchLike) {
  return (
    <RiverBoard
      city={requireCity("paso-de-la-patria")}
      fetch={fetch}
      now={now}
      warn={warn}
      timeoutMs={SHORT_TIMEOUT_MS}
    />
  );
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("RiverPrefectura isolation with RiverBoard", () => {
  test("when both INA and Prefectura succeed within 3 h, INA wins and separate prefectura-line renders underneath", async () => {
    const fetch: FetchLike = async (url) => {
      if (url.includes("/api/prefectura")) {
        return new Response(PREFECTURA_WITHIN_TIE_JSON, {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response(MAIN_INA_BODY, { status: 200 });
    };

    render(pasoBoard(fetch));

    const height = await screen.findByTestId("river-height");
    expect(height.textContent).toContain("7,77");
    expect(screen.getByTestId("river-status")).toBeTruthy();

    const prefecturaLine = await screen.findByTestId("prefectura-line");
    expect(prefecturaLine.textContent).toBe(
      "Prefectura: 6,98\u00A0m · 22/10 08:00 (ART) · Fuente: Prefectura Naval Argentina",
    );
    expect(comesBefore(height, prefecturaLine)).toBe(true);
  });

  test("when Prefectura is >= 3 h newer than INA, Prefectura becomes primary with trend and hides prefectura-line", async () => {
    // Arrange
    const inaBody = rawSeries([
      rawObservation({ timestart: "2026-11-28T11:00:00.000Z", valorText: "6.45" }),
    ]);
    const prefecturaJson = JSON.stringify({
      stations: {
        "paso-de-la-patria": {
          height_m: 6.55,
          observed_at_art: "2026-11-28T12:00:00-03:00",
          prefectura_id: "120",
          variation_m: 0.11,
          period_h: 12,
        },
      },
      source: PREFECTURA_SOURCE,
    });
    const fetch: FetchLike = async (url) => {
      if (url.includes("/api/prefectura")) {
        return new Response(prefecturaJson, {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response(inaBody, { status: 200 });
    };

    // Act
    render(
      <RiverBoard
        city={requireCity("paso-de-la-patria")}
        fetch={fetch}
        now={() => new Date("2026-11-28T16:00:00.000Z")}
        warn={warn}
        timeoutMs={SHORT_TIMEOUT_MS}
      />,
    );

    // Assert
    const source = await screen.findByTestId("river-source");
    expect(source.textContent).toBe("Prefectura Naval · 28/11 12:00 (ART)");
    expect(screen.getByTestId("river-height").textContent).toBe("6,55\u00A0m");
    expect(screen.getByTestId("river-status").textContent).toBe(STATUS_ALERT_TEXT);
    expect(screen.getByTestId("prefectura-trend").textContent).toBe(
      "Crece 0,11\u00A0m en 12\u00A0h",
    );
    expect(screen.queryByTestId("prefectura-line")).toBeNull();
  });

  test("when Prefectura omits the city (S/E), INA wins silently and prefectura-line shows sin dato", async () => {
    // Arrange
    const sePrefecturaJson = JSON.stringify({
      stations: {
        corrientes: {
          height_m: 6.82,
          observed_at_art: "2026-10-22T15:00:00-03:00",
          prefectura_id: "130",
        },
      },
      source: PREFECTURA_SOURCE,
    });
    const fetch: FetchLike = async (url) => {
      if (url.includes("/api/prefectura")) {
        return new Response(sePrefecturaJson, {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response(MAIN_INA_BODY, { status: 200 });
    };

    // Act
    render(pasoBoard(fetch));

    // Assert
    const height = await screen.findByTestId("river-height");
    expect(height.textContent).toContain("7,77");
    expect(screen.queryByTestId("last-known-notice")).toBeNull();
    const prefecturaLine = await screen.findByTestId("prefectura-line");
    expect(prefecturaLine.textContent).toBe(PREFECTURA_UNAVAILABLE_TEXT);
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
        if (url.includes("/api/prefectura")) {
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
      if (url.includes("/api/prefectura")) {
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
      if (url.includes("/api/prefectura")) {
        return await hang(init?.signal);
      }
      return new Response(MAIN_INA_BODY, { status: 200 });
    };

    // Act
    render(
      <RiverBoard city={requireCity("paso-de-la-patria")} fetch={fetch} now={now} warn={warn} />,
    );

    // Assert
    const height = await screen.findByTestId("river-height");
    expect(height.textContent).toContain("7,77");
    expect(screen.getByTestId("river-status")).toBeTruthy();
    expect(screen.queryByTestId("prefectura-line")).toBeNull();
  });

  test("when INA fails with no last-known and Prefectura is valid, Prefectura renders as primary and hides ina-unavailable and prefectura-line", async () => {
    // Arrange
    const fetch: FetchLike = async (url) => {
      if (url.includes("/api/prefectura")) {
        return new Response(PREFECTURA_VALID_JSON, {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      throw new TypeError("INA offline");
    };

    // Act
    render(pasoBoard(fetch));

    // Assert
    const height = await screen.findByTestId("river-height");
    expect(height.textContent).toBe("6,98\u00A0m");
    expect(screen.getByTestId("river-source").textContent).toBe(
      "Prefectura Naval · 22/10 15:00 (ART)",
    );
    expect(screen.getByTestId("river-status").textContent).toBe(STATUS_ALERT_TEXT);
    expect(screen.queryByTestId("ina-unavailable")).toBeNull();
    expect(screen.queryByTestId("prefectura-line")).toBeNull();
  });

  test("when both INA and Prefectura fail, ina-unavailable and Prefectura sin dato render", async () => {
    // Arrange
    const fetch: FetchLike = async () => {
      throw new TypeError("offline");
    };

    // Act
    render(pasoBoard(fetch));

    // Assert
    const inaUnavailable = await screen.findByTestId("ina-unavailable");
    expect(inaUnavailable.textContent).toBe(INA_UNAVAILABLE_TEXT);
    const prefecturaLine = await screen.findByTestId("prefectura-line");
    expect(prefecturaLine.textContent).toBe(PREFECTURA_UNAVAILABLE_TEXT);
  });

  test("when both INA and Prefectura have no readings, empty-readings is shown", async () => {
    // Arrange
    const emptyPrefecturaJson = JSON.stringify({ stations: {}, source: PREFECTURA_SOURCE });
    const fetch: FetchLike = async (url) => {
      if (url.includes("/api/prefectura")) {
        return new Response(emptyPrefecturaJson, {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response("[]", { status: 200 });
    };

    // Act
    render(pasoBoard(fetch));

    // Assert
    const empty = await screen.findByTestId("empty-readings");
    expect(empty.textContent).toBe(EMPTY_READINGS_TEXT);
  });

  test("when Prefectura is < 3 h newer than INA, alert status comes from INA and prefectura-line is shown", async () => {
    // Arrange
    const belowAlertInaBody = rawSeries([
      rawObservation({ timestart: "2026-10-22T09:00:00.000Z", valorText: "6.00" }),
    ]);
    const highPrefecturaWithinTie = JSON.stringify({
      stations: {
        "paso-de-la-patria": {
          height_m: 14,
          observed_at_art: "2026-10-22T08:00:00-03:00",
          prefectura_id: "120",
        },
      },
      source: PREFECTURA_SOURCE,
    });
    const fetch: FetchLike = async (url) => {
      if (url.includes("/api/prefectura/stations")) {
        return new Response(highPrefecturaWithinTie, {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response(belowAlertInaBody, { status: 200 });
    };

    // Act
    render(pasoBoard(fetch));

    // Assert
    const height = await screen.findByTestId("river-height");
    expect(height.textContent).toContain("6,00");
    const status = screen.getByTestId("river-status");
    expect(status.textContent).toBe(STATUS_BELOW_TEXT);
    expect(status.textContent).not.toBe(STATUS_EVACUATION_TEXT);
    const prefecturaLine = await screen.findByTestId("prefectura-line");
    expect(prefecturaLine.textContent).toContain("14,00");
    expect(prefecturaLine.className).toBe("river-prefectura");
  });

  test("when Prefectura is >= 3 h newer than INA, alert status comes from Prefectura and prefectura-line is hidden", async () => {
    // Arrange
    const belowAlertInaBody = rawSeries([
      rawObservation({ timestart: "2026-10-22T09:00:00.000Z", valorText: "6.00" }),
    ]);
    const highPrefecturaNewer = JSON.stringify({
      stations: {
        "paso-de-la-patria": {
          height_m: 14,
          observed_at_art: "2026-10-22T15:00:00-03:00",
          prefectura_id: "120",
        },
      },
      source: PREFECTURA_SOURCE,
    });
    const fetch: FetchLike = async (url) => {
      if (url.includes("/api/prefectura/stations")) {
        return new Response(highPrefecturaNewer, {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response(belowAlertInaBody, { status: 200 });
    };

    // Act
    render(pasoBoard(fetch));

    // Assert
    const source = await screen.findByTestId("river-source");
    expect(source.textContent).toBe("Prefectura Naval · 22/10 15:00 (ART)");
    expect(screen.getByTestId("river-height").textContent).toBe("14,00\u00A0m");
    expect(screen.getByTestId("river-status").textContent).toBe(STATUS_EVACUATION_TEXT);
    expect(screen.queryByTestId("prefectura-line")).toBeNull();
  });

  test("for an allowlisted city like Corrientes within 3 h, both INA and Prefectura lines render in order", async () => {
    const corrientesCity = requireCity("corrientes");
    const corrientesInaBody = rawSeries([
      rawObservation({
        seriesId: corrientesCity.seriesId,
        timestart: "2026-10-22T09:00:00.000Z",
        valorText: "7.77",
      }),
    ]);
    const fetch: FetchLike = async (url) => {
      if (url.includes("/api/prefectura")) {
        return new Response(PREFECTURA_WITHIN_TIE_JSON, {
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
      "Prefectura: 6,82\u00A0m · 22/10 08:00 (ART) · Fuente: Prefectura Naval Argentina",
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
      if (url.includes("/api/prefectura")) {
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

describe("RiverPrefectura presentational component", () => {
  test("renders prefectura-line when panel is ready or unavailable", () => {
    // Arrange
    const readyPanel = {
      kind: "ready" as const,
      line: "Prefectura: 6,98\u00A0m · 22/10 08:00 (ART) · Fuente: Prefectura Naval Argentina",
      reading: {
        centimeters: 698,
        observedAt: new Date("2026-10-22T11:00:00.000Z"),
        source: PREFECTURA_SOURCE,
        trend: null,
      },
    };
    const unavailablePanel = {
      kind: "unavailable" as const,
      line: PREFECTURA_UNAVAILABLE_TEXT,
    };

    // Act
    const { rerender } = render(<RiverPrefectura panel={readyPanel} />);

    // Assert
    expect(screen.getByTestId("prefectura-line").textContent).toBe(readyPanel.line);

    rerender(<RiverPrefectura panel={unavailablePanel} />);
    expect(screen.getByTestId("prefectura-line").textContent).toBe(PREFECTURA_UNAVAILABLE_TEXT);
  });

  test("returns null when panel is loading or none", () => {
    // Arrange & Act
    const { container, rerender } = render(<RiverPrefectura panel={{ kind: "loading" }} />);

    // Assert
    expect(container.firstChild).toBeNull();

    rerender(<RiverPrefectura panel={{ kind: "none" }} />);
    expect(container.firstChild).toBeNull();
  });
});
