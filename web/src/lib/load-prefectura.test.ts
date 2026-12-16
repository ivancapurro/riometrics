import { describe, expect, test, vi } from "vitest";

import { cityFactory } from "../test/builders";
import { hang } from "../test/fetch-stubs";
import { findCity } from "./cities";
import { PREFECTURA_TIMEOUT_MS, PREFECTURA_UNAVAILABLE_TEXT } from "./constants";
import { loadPrefectura, runPrefecturaLoad } from "./load-prefectura";
import type { City, FetchLike } from "./types";

const FIXED_NOW = () => new Date("2026-11-11T21:30:00.000Z");
const SHORT_TIMEOUT_MS = 25;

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

function validJsonBody(): string {
  return JSON.stringify({
    stations: {
      "paso-de-la-patria": {
        height_m: 6.98,
        observed_at_art: "2026-11-11T18:00:00-03:00",
        prefectura_id: "120",
      },
      corrientes: {
        height_m: 6.82,
        observed_at_art: "2026-11-11T18:00:00-03:00",
        prefectura_id: "130",
      },
      gualeguaychu: {
        height_m: 1.92,
        observed_at_art: "2026-11-11T00:00:00-03:00",
        prefectura_id: "740",
      },
    },
    source: "Prefectura Naval Argentina",
  });
}

describe("loadPrefectura", () => {
  test("returns ready on 200 OK and sends credentials omit, method GET", async () => {
    // Arrange
    let capturedUrl: string | URL | Request | undefined;
    let capturedInit: RequestInit | undefined;
    const fetch: FetchLike = async (url, init) => {
      capturedUrl = url;
      capturedInit = init;
      return new Response(validJsonBody(), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    };

    // Act
    const result = await loadPrefectura({
      city: pasoDeLaPatria(),
      fetch,
      now: FIXED_NOW,
    });

    // Assert
    expect(result).toEqual({
      kind: "ready",
      line: "Prefectura: 6,98\u00A0m · 11/11 18:00 (ART) · Fuente: Prefectura Naval Argentina",
      reading: {
        centimeters: 698,
        observedAt: new Date("2026-11-11T21:00:00.000Z"),
        source: "Prefectura Naval Argentina",
        trend: null,
      },
    });
    expect(capturedUrl).toBe("https://riometrics-server.vercel.app/api/prefectura/stations");
    expect(capturedInit?.credentials).toBe("omit");
    expect(capturedInit?.method).toBe("GET");
    expect(capturedInit?.headers).toEqual({ accept: "application/json" });
  });

  test("makes exactly one request to /api/prefectura/stations and none to the single-station path", async () => {
    // Arrange
    const requestedUrls: string[] = [];
    const fetch: FetchLike = async (url) => {
      requestedUrls.push(String(url));
      return new Response(validJsonBody(), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    };

    // Act
    await loadPrefectura({
      city: pasoDeLaPatria(),
      fetch,
      now: FIXED_NOW,
    });

    // Assert
    expect(requestedUrls).toEqual(["https://riometrics-server.vercel.app/api/prefectura/stations"]);
  });

  test("returns unavailable on HTTP 502 Bad Gateway", async () => {
    // Arrange
    const fetch: FetchLike = async () =>
      new Response(JSON.stringify({ error: "Prefectura no responde." }), {
        status: 502,
        headers: { "content-type": "application/json" },
      });

    // Act
    const result = await loadPrefectura({
      city: pasoDeLaPatria(),
      fetch,
      now: FIXED_NOW,
    });

    // Assert
    expect(result).toEqual({
      kind: "unavailable",
      line: PREFECTURA_UNAVAILABLE_TEXT,
    });
  });

  test("returns unavailable on network error or CORS block (TypeError)", async () => {
    // Arrange
    const fetch: FetchLike = async () => {
      throw new TypeError("Failed to fetch");
    };

    // Act
    const result = await loadPrefectura({
      city: pasoDeLaPatria(),
      fetch,
      now: FIXED_NOW,
    });

    // Assert
    expect(result).toEqual({
      kind: "unavailable",
      line: PREFECTURA_UNAVAILABLE_TEXT,
    });
  });

  test("returns unavailable on timeout", async () => {
    // Arrange
    const fetch: FetchLike = async (_url, init) => await hang(init?.signal);

    // Act
    const result = await loadPrefectura({
      city: pasoDeLaPatria(),
      fetch,
      now: FIXED_NOW,
      timeoutMs: SHORT_TIMEOUT_MS,
    });

    // Assert
    expect(result).toEqual({
      kind: "unavailable",
      line: PREFECTURA_UNAVAILABLE_TEXT,
    });
  });

  test("times out at 8 seconds and not 1 millisecond earlier, using fake timers", async () => {
    // Arrange
    vi.useFakeTimers();
    const fetch: FetchLike = async (_url, init) => await hang(init?.signal);
    let settled: unknown;
    const pending = (async () => {
      const value = await loadPrefectura({
        city: pasoDeLaPatria(),
        fetch,
        now: FIXED_NOW,
      });
      settled = value;
      return value;
    })();

    try {
      // Act
      await vi.advanceTimersByTimeAsync(PREFECTURA_TIMEOUT_MS - 1);

      // Assert
      expect(settled).toBeUndefined();

      // Act
      await vi.advanceTimersByTimeAsync(1);
      const result = await pending;

      // Assert
      expect(result).toEqual({
        kind: "unavailable",
        line: PREFECTURA_UNAVAILABLE_TEXT,
      });
    } finally {
      vi.useRealTimers();
    }
  });

  test("propagates abort when caller AbortSignal is already aborted", async () => {
    // Arrange
    const controller = new AbortController();
    controller.abort();
    const fetch = vi.fn();

    // Act & Assert
    await expect(
      loadPrefectura({
        city: pasoDeLaPatria(),
        fetch,
        now: FIXED_NOW,
        signal: controller.signal,
      }),
    ).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
  });

  test("returns unavailable on invalid JSON", async () => {
    // Arrange
    const fetch: FetchLike = async () =>
      new Response("<html>Bad Gateway</html>", {
        status: 200,
        headers: { "content-type": "text/html" },
      });

    // Act
    const result = await loadPrefectura({
      city: pasoDeLaPatria(),
      fetch,
      now: FIXED_NOW,
    });

    // Assert
    expect(result).toEqual({
      kind: "unavailable",
      line: PREFECTURA_UNAVAILABLE_TEXT,
    });
  });

  test("returns unavailable on invalid shape", async () => {
    // Arrange
    const fetch: FetchLike = async () =>
      new Response(JSON.stringify({ height_m: "invalid" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });

    // Act
    const result = await loadPrefectura({
      city: pasoDeLaPatria(),
      fetch,
      now: FIXED_NOW,
    });

    // Assert
    expect(result).toEqual({
      kind: "unavailable",
      line: PREFECTURA_UNAVAILABLE_TEXT,
    });
  });

  test("returns unavailable when response exceeds max bytes limit", async () => {
    // Arrange
    const fetch: FetchLike = async () =>
      new Response("x".repeat(200), {
        status: 200,
        headers: { "content-length": "200" },
      });

    // Act
    const result = await loadPrefectura({
      city: pasoDeLaPatria(),
      fetch,
      now: FIXED_NOW,
      maxBytes: 100,
    });

    // Assert
    expect(result).toEqual({
      kind: "unavailable",
      line: PREFECTURA_UNAVAILABLE_TEXT,
    });
  });

  test("returns ready for non-Paso allowlisted cities like Corrientes", async () => {
    // Arrange
    const fetch: FetchLike = async () =>
      new Response(validJsonBody(), {
        status: 200,
        headers: { "content-type": "application/json" },
      });

    // Act
    const result = await loadPrefectura({
      city: corrientes(),
      fetch,
      now: FIXED_NOW,
    });

    // Assert
    expect(result).toEqual({
      kind: "ready",
      line: "Prefectura: 6,82\u00A0m · 11/11 18:00 (ART) · Fuente: Prefectura Naval Argentina",
      reading: {
        centimeters: 682,
        observedAt: new Date("2026-11-11T21:00:00.000Z"),
        source: "Prefectura Naval Argentina",
        trend: null,
      },
    });
  });

  test("returns unavailable when allowlisted city is missing from stations object", async () => {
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
          source: "Prefectura Naval Argentina",
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );

    // Act
    const result = await loadPrefectura({
      city: corrientes(),
      fetch,
      now: FIXED_NOW,
    });

    // Assert
    expect(result).toEqual({
      kind: "unavailable",
      line: PREFECTURA_UNAVAILABLE_TEXT,
    });
  });

  test("keeps upstream gauges when the selected city is missing from stations", async () => {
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
            iguazu: {
              height_m: 25.1,
              estado: "CRECE",
              variation_m: 0.2,
              observed_at_art: "2026-11-11T12:00:00-03:00",
            },
          },
          source: "Prefectura Naval Argentina",
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );

    // Act
    const result = await loadPrefectura({
      city: corrientes(),
      fetch,
      now: FIXED_NOW,
    });

    // Assert
    expect(result).toMatchObject({
      kind: "unavailable",
      line: PREFECTURA_UNAVAILABLE_TEXT,
      gauges: {
        iguazu: {
          heightM: 25.1,
          estado: "CRECE",
          variationM: 0.2,
          observedAt: new Date("2026-11-11T15:00:00.000Z"),
        },
      },
    });
  });

  test("returns none for cities outside the allowlist without calling fetch", async () => {
    // Arrange
    const fetch = vi.fn();
    const cityOutsideAllowlist = cityFactory({ slug: "ciudad-sin-prefectura" });

    // Act
    const result = await loadPrefectura({
      city: cityOutsideAllowlist,
      fetch,
      now: FIXED_NOW,
    });

    // Assert
    expect(result).toEqual({ kind: "none" });
    expect(fetch).not.toHaveBeenCalled();
  });

  test("returns the stale-data line when reading is older than 34 hours", async () => {
    // Arrange
    const staleBody = JSON.stringify({
      stations: {
        corrientes: {
          height_m: 6.82,
          observed_at_art: "2026-11-09T18:00:00-03:00",
          prefectura_id: "130",
        },
      },
      source: "Prefectura Naval Argentina",
    });
    const fetch: FetchLike = async () =>
      new Response(staleBody, {
        status: 200,
        headers: { "content-type": "application/json" },
      });

    // Act
    const result = await loadPrefectura({
      city: corrientes(),
      fetch,
      now: FIXED_NOW,
    });

    // Assert
    expect(result).toEqual({
      kind: "ready",
      line: "Prefectura: dato viejo (09/11)",
      reading: {
        centimeters: 682,
        observedAt: new Date("2026-11-09T21:00:00.000Z"),
        source: "Prefectura Naval Argentina",
        trend: null,
      },
    });
  });
});

describe("runPrefecturaLoad", () => {
  test("does not publish state if caller aborts during load", async () => {
    // Arrange
    const onView = vi.fn();
    const controller = new AbortController();
    const fetch: FetchLike = async (_url, init) => await hang(init?.signal);

    // Act
    const run = runPrefecturaLoad({
      city: pasoDeLaPatria(),
      fetch,
      now: FIXED_NOW,
      signal: controller.signal,
      onView,
    });
    controller.abort();
    await run;

    // Assert
    expect(onView).not.toHaveBeenCalled();
  });

  test("attaches parsed upstream gauges without changing the city reading", async () => {
    // Arrange
    const body = JSON.parse(validJsonBody()) as {
      gauges?: Record<string, unknown>;
    };
    body.gauges = {
      iguazu: {
        estado: "ESTACIONARIO",
        variation_m: 0,
        observed_at_art: "2026-11-11T18:00:00-03:00",
      },
      bouvier: { estado: "S/E.", variation_m: null, observed_at_art: null },
    };
    const fetch: FetchLike = async () =>
      new Response(JSON.stringify(body), {
        status: 200,
        headers: { "content-type": "application/json" },
      });

    // Act
    const result = await loadPrefectura({
      city: pasoDeLaPatria(),
      fetch,
      now: FIXED_NOW,
    });

    // Assert
    expect(result).toMatchObject({
      kind: "ready",
      reading: { centimeters: 698 },
      gauges: {
        iguazu: {
          heightM: null,
          estado: "ESTACIONARIO",
          variationM: 0,
          observedAt: new Date("2026-11-11T21:00:00.000Z"),
        },
      },
    });
    if (result.kind === "ready") {
      expect(result.gauges?.bouvier).toBeUndefined();
    }
  });

  test("publishes ready result when fetch succeeds", async () => {
    // Arrange
    const onView = vi.fn();
    const controller = new AbortController();
    const fetch: FetchLike = async () => new Response(validJsonBody(), { status: 200 });

    // Act
    await runPrefecturaLoad({
      city: pasoDeLaPatria(),
      fetch,
      now: FIXED_NOW,
      signal: controller.signal,
      onView,
    });

    // Assert
    expect(onView).toHaveBeenCalledWith({
      kind: "ready",
      line: "Prefectura: 6,98\u00A0m · 11/11 18:00 (ART) · Fuente: Prefectura Naval Argentina",
      reading: {
        centimeters: 698,
        observedAt: new Date("2026-11-11T21:00:00.000Z"),
        source: "Prefectura Naval Argentina",
        trend: null,
      },
    });
  });
});
