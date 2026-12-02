import { describe, expect, test } from "vitest";
import { hang } from "../test/fetch-stubs";
import { findCity } from "./cities";
import { PREFECTURA_SOURCE } from "./constants";
import { loadPrefecturaHistory } from "./load-prefectura-history";
import type { City, FetchLike } from "./types";

const SHORT_TIMEOUT_MS = 25;

function requireCatalogCity(slug: string): City {
  const city = findCity(slug);
  if (city === null) {
    throw new Error(`Expected city ${slug} in catalog`);
  }
  return city;
}

function validHistoryBody(): string {
  return JSON.stringify({
    station: "corrientes",
    prefectura_id: "130",
    days: 7,
    source: PREFECTURA_SOURCE,
    readings: [
      {
        observed_at_art: "2026-11-10T12:00:00-03:00",
        height_m: 3.2,
        alert_level_m: 6.5,
        evacuation_level_m: 7.0,
      },
      {
        observed_at_art: "2026-11-11T12:00:00-03:00",
        height_m: 3.45,
        alert_level_m: 6.5,
        evacuation_level_m: 7.0,
      },
    ],
  });
}

describe("loadPrefecturaHistory", () => {
  test("returns none without calling fetch for non-allowlisted city", async () => {
    // Arrange
    const nonAllowlistedCity: City = {
      ...requireCatalogCity("corrientes"),
      slug: "ciudad-sin-prefectura",
    };
    let called = false;
    const fetch: FetchLike = async () => {
      called = true;
      return new Response(validHistoryBody(), { status: 200 });
    };

    // Act
    const result = await loadPrefecturaHistory({
      city: nonAllowlistedCity,
      days: 7,
      fetch,
    });

    // Assert
    expect(result).toEqual({ kind: "none" });
    expect(called).toBe(false);
  });

  test("returns ready on valid 200 response", async () => {
    // Arrange
    let capturedUrl = "";
    const fetch: FetchLike = async (url) => {
      capturedUrl = String(url);
      return new Response(validHistoryBody(), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    };

    // Act
    const result = await loadPrefecturaHistory({
      city: requireCatalogCity("corrientes"),
      days: 7,
      fetch,
    });

    // Assert
    expect(capturedUrl).toBe(
      "https://riometrics-server.vercel.app/api/prefectura/history?station=corrientes&days=7",
    );
    expect(result.kind).toBe("ready");
    if (result.kind === "ready") {
      expect(result.series.points).toHaveLength(2);
    }
  });

  test("returns unavailable on HTTP 500, network error, timeout, >2 MiB body, or invalid JSON", async () => {
    // Arrange
    const city = requireCatalogCity("corrientes");
    const oversizedChunk = new Uint8Array(1024 * 1024);
    const oversizedStream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(oversizedChunk);
        controller.enqueue(oversizedChunk);
        controller.enqueue(oversizedChunk);
        controller.close();
      },
    });
    const cases: Array<{ label: string; fetch: FetchLike }> = [
      {
        label: "HTTP 500",
        fetch: async () => new Response("error", { status: 500 }),
      },
      {
        label: "network error",
        fetch: async () => {
          throw new TypeError("offline");
        },
      },
      {
        label: "timeout",
        fetch: async (_url, init) => hang(init.signal),
      },
      {
        label: ">2 MiB body",
        fetch: async () => new Response(oversizedStream, { status: 200 }),
      },
      {
        label: "invalid JSON",
        fetch: async () => new Response("{not json", { status: 200 }),
      },
    ];

    for (const item of cases) {
      // Act
      const result = await loadPrefecturaHistory({
        city,
        days: 7,
        fetch: item.fetch,
        timeoutMs: SHORT_TIMEOUT_MS,
      });

      // Assert
      expect(result, item.label).toEqual({ kind: "unavailable" });
    }
  });

  test("rethrows caller abort", async () => {
    // Arrange
    const controller = new AbortController();
    const fetch: FetchLike = async (_url, init) => hang(init.signal);
    const pending = loadPrefecturaHistory({
      city: requireCatalogCity("corrientes"),
      days: 7,
      fetch,
      signal: controller.signal,
    });

    // Act
    controller.abort();

    // Assert
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });
});
