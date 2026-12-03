import { describe, expect, test, vi } from "vitest";
import { hang } from "../test/fetch-stubs";
import { INA_STATIONS_TIMEOUT_MS, STATIONS_MAP_UNAVAILABLE_TEXT } from "./constants";
import { loadInaStations, runInaStationsLoad } from "./load-ina-stations";
import type { FetchLike } from "./types";

const SHORT_TIMEOUT_MS = 25;

function validStationsJson(): string {
  return JSON.stringify({
    source: "INA",
    stations: [
      {
        slug: "posadas",
        name: "Posadas",
        river: "PARANA",
        lon: -55.896,
        lat: -27.367,
        levels: { alertMeters: 5.4, evacuationMeters: 6.1 },
        latest: { meters: 2.25, observedAt: "2026-11-28T11:00:00.000Z" },
      },
    ],
  });
}

describe("loadInaStations", () => {
  test("returns ready on 200 OK with GET and credentials omit", async () => {
    // Arrange
    let capturedInit: RequestInit | undefined;
    const fetch: FetchLike = async (_url, init) => {
      capturedInit = init;
      return new Response(validStationsJson(), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    };

    // Act
    const result = await loadInaStations({ fetch });

    // Assert
    expect(capturedInit?.method).toBe("GET");
    expect(capturedInit?.credentials).toBe("omit");
    expect(result.kind).toBe("ready");
    if (result.kind === "ready") {
      expect(result.stations).toHaveLength(1);
      expect(result.stations[0]?.slug).toBe("posadas");
    }
  });

  test("returns unavailable on HTTP 502, network error, invalid JSON, or malformed payload", async () => {
    // Arrange
    const cases: FetchLike[] = [
      async () => new Response("bad gateway", { status: 502 }),
      async () => {
        throw new Error("network error");
      },
      async () => new Response("{bad json", { status: 200 }),
      async () => new Response(JSON.stringify({ source: "INA", stations: "bad" }), { status: 200 }),
    ];

    for (const fetch of cases) {
      // Act
      const result = await loadInaStations({ fetch });

      // Assert
      expect(result).toEqual({
        kind: "unavailable",
        message: STATIONS_MAP_UNAVAILABLE_TEXT,
      });
    }
  });

  test("returns unavailable when request exceeds timeoutMs", async () => {
    // Arrange
    vi.useFakeTimers();
    try {
      const pending = loadInaStations({
        fetch: (_url, init) => hang(init?.signal),
        timeoutMs: SHORT_TIMEOUT_MS,
      });

      // Act
      await vi.advanceTimersByTimeAsync(SHORT_TIMEOUT_MS + 5);
      const result = await pending;

      // Assert
      expect(result).toEqual({
        kind: "unavailable",
        message: STATIONS_MAP_UNAVAILABLE_TEXT,
      });
    } finally {
      vi.useRealTimers();
    }
  });

  test("runInaStationsLoad does not call onView when caller AbortSignal aborts", async () => {
    // Arrange
    const controller = new AbortController();
    const onView = vi.fn();
    const fetch: FetchLike = (_url, init) => hang(init?.signal);

    // Act
    const pending = runInaStationsLoad({
      fetch,
      signal: controller.signal,
      timeoutMs: INA_STATIONS_TIMEOUT_MS,
      onView,
    });
    controller.abort();
    await pending;

    // Assert
    expect(onView).not.toHaveBeenCalled();
  });
});
