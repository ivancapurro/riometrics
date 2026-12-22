import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test, vi } from "vitest";
import { createInaStationsHandler } from "../api/ina/stations.js";
import {
  ALLOWED_ORIGINS,
  ERROR_MESSAGE_BAD_REQUEST,
  ERROR_MESSAGE_METHOD_NOT_ALLOWED,
  EXPECTED_REGION,
} from "./constants.js";
import { INA_MAX_BYTES, INA_USER_AGENT } from "./ina/constants.js";
import {
  INA_STATIONS_CACHE_MAX_AGE_SECONDS,
  INA_STATIONS_ERROR_BAD_GATEWAY,
} from "./ina-stations-constants.js";
import type { InaStationsResponse } from "./ina-stations-types.js";
import { buildOversizedStream } from "./test/builders.js";
import type { ErrorPayload, FetchLike } from "./types.js";

const FIXTURE_DIR = fileURLToPath(new URL("./fixtures", import.meta.url));
const GEOJSON_FIXTURE = readFileSync(join(FIXTURE_DIR, "ina-estaciones.geojson"), "utf-8");
const OBSERVATIONS_FIXTURE = readFileSync(join(FIXTURE_DIR, "ina-observaciones.json"), "utf-8");
const FIXED_NOW = () => new Date("2026-11-28T15:00:00.000Z");

type RequestOptions = {
  method?: string;
  origin?: string;
  signal?: AbortSignal;
  url?: string;
};

function buildInaStationsRequest(options: RequestOptions = {}): Request {
  const headers = new Headers();
  if (options.origin) {
    headers.set("origin", options.origin);
  }
  return new Request(options.url ?? "https://server.local/api/ina/stations", {
    method: options.method ?? "GET",
    headers,
    signal: options.signal,
  });
}

function buildJsonResponse(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

describe("GET /api/ina/stations handler", () => {
  test("returns 200 with validated JSON, s-maxage=3600, nosniff, and sends Access-Control-Allow-Origin *", async () => {
    // Arrange
    for (const origin of ALLOWED_ORIGINS) {
      const fetchMock: FetchLike = async (url) => {
        if (String(url).includes("estaciones")) {
          return buildJsonResponse(GEOJSON_FIXTURE);
        }
        return buildJsonResponse(OBSERVATIONS_FIXTURE);
      };
      const handler = createInaStationsHandler({
        fetch: fetchMock,
        now: FIXED_NOW,
        region: EXPECTED_REGION,
      });

      // Act
      const response = await handler(buildInaStationsRequest({ origin }));
      const body = (await response.json()) as InaStationsResponse;

      // Assert
      expect(response.status).toBe(200);
      expect(response.headers.get("Cache-Control")).toBe(
        `public, s-maxage=${INA_STATIONS_CACHE_MAX_AGE_SECONDS}`,
      );
      expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
      expect(response.headers.get("Vary")).toBeNull();
      expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
      expect(body.source).toBe("INA");
      expect(body.stations).toHaveLength(10);
    }
  });

  test("starts the GeoJSON and observations requests concurrently so the total stays within one timeout", async () => {
    // Arrange
    const startedUrls: string[] = [];
    const releases: Array<() => void> = [];
    const fetchMock: FetchLike = (url) => {
      startedUrls.push(String(url));
      const body = String(url).includes("estaciones") ? GEOJSON_FIXTURE : OBSERVATIONS_FIXTURE;
      return new Promise((resolve) => {
        releases.push(() => resolve(buildJsonResponse(body)));
      });
    };
    const handler = createInaStationsHandler({
      fetch: fetchMock,
      now: FIXED_NOW,
      region: EXPECTED_REGION,
    });

    // Act
    const pending = handler(buildInaStationsRequest());
    await new Promise((resolve) => setTimeout(resolve, 0));
    const startedBeforeAnyResponse = startedUrls.length;
    for (const release of releases) {
      release();
    }
    const response = await pending;

    // Assert
    expect(startedBeforeAnyResponse).toBe(2);
    expect(response.status).toBe(200);
  });

  test("sends the same CORS headers when Origin is absent or not in ALLOWED_ORIGINS", async () => {
    // Arrange
    const fetchMock: FetchLike = async (url) =>
      String(url).includes("estaciones")
        ? buildJsonResponse(GEOJSON_FIXTURE)
        : buildJsonResponse(OBSERVATIONS_FIXTURE);
    const handler = createInaStationsHandler({
      fetch: fetchMock,
      now: FIXED_NOW,
      region: EXPECTED_REGION,
    });

    // Act
    const noOriginResponse = await handler(buildInaStationsRequest());
    const foreignOriginResponse = await handler(
      buildInaStationsRequest({ origin: "https://evil.example" }),
    );

    // Assert
    expect(noOriginResponse.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(foreignOriginResponse.headers.get("Access-Control-Allow-Origin")).toBe("*");
  });

  test("sends HTTPS upstream requests with INA_USER_AGENT and ART [today - 7d, today + 1d] window", async () => {
    // Arrange
    const capturedCalls: Array<{ url: string; userAgent: string | null }> = [];
    const fetchMock: FetchLike = async (url, init) => {
      const headers = new Headers(init?.headers);
      capturedCalls.push({ url: String(url), userAgent: headers.get("user-agent") });
      return String(url).includes("estaciones")
        ? buildJsonResponse(GEOJSON_FIXTURE)
        : buildJsonResponse(OBSERVATIONS_FIXTURE);
    };
    const handler = createInaStationsHandler({
      fetch: fetchMock,
      now: FIXED_NOW,
      region: EXPECTED_REGION,
    });

    // Act
    await handler(buildInaStationsRequest());

    // Assert
    expect(capturedCalls).toHaveLength(2);
    for (const call of capturedCalls) {
      expect(call.url.startsWith("https://")).toBe(true);
      expect(call.userAgent).toBe(INA_USER_AGENT);
    }
    const obsCall = capturedCalls.find((c) => c.url.includes("observaciones"));
    expect(obsCall?.url).toContain("series_id=14,15,17,18,19,20,22,23,55,57");
    expect(obsCall?.url).toContain("timestart=2026-11-21");
    expect(obsCall?.url).toContain("timeend=2026-11-29");
  });

  test("returns 200 with latest: null for all stations when only observations upstream fails", async () => {
    // Arrange
    const cases: Array<() => Promise<Response>> = [
      async () => buildJsonResponse("upstream error", 500),
      async () => {
        throw new Error("network down");
      },
      async () => buildJsonResponse("{bad json", 200),
    ];

    for (const obsBehavior of cases) {
      const fetchMock: FetchLike = async (url) => {
        if (String(url).includes("estaciones")) {
          return buildJsonResponse(GEOJSON_FIXTURE);
        }
        return await obsBehavior();
      };
      const handler = createInaStationsHandler({
        fetch: fetchMock,
        now: FIXED_NOW,
        region: EXPECTED_REGION,
      });

      // Act
      const response = await handler(buildInaStationsRequest());
      const body = (await response.json()) as InaStationsResponse;

      // Assert
      expect(response.status).toBe(200);
      expect(body.stations).toHaveLength(10);
      expect(body.stations.every((s) => s.latest === null)).toBe(true);
    }
  });

  test("returns 502 with no-store when GeoJSON upstream fails, returns invalid payload, or exceeds size cap", async () => {
    // Arrange
    const { stream } = buildOversizedStream(INA_MAX_BYTES + 1);
    const cases: FetchLike[] = [
      async () => buildJsonResponse("bad gateway", 502),
      async () => {
        throw new Error("ECONNREFUSED");
      },
      async () => buildJsonResponse(JSON.stringify({ type: "Feature" }), 200),
      async () => new Response(stream, { status: 200 }),
    ];

    for (const fetchMock of cases) {
      const handler = createInaStationsHandler({
        fetch: fetchMock,
        now: FIXED_NOW,
        region: EXPECTED_REGION,
      });

      // Act
      const response = await handler(buildInaStationsRequest());
      const body = (await response.json()) as ErrorPayload;

      // Assert
      expect(response.status).toBe(502);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(body).toEqual({ error: INA_STATIONS_ERROR_BAD_GATEWAY });
    }
  });

  test("returns 502 with no-store when GeoJSON upstream times out", async () => {
    // Arrange
    vi.useFakeTimers();
    try {
      const fetchMock: FetchLike = async (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("The operation was aborted", "AbortError"));
          });
        });
      const handler = createInaStationsHandler({
        fetch: fetchMock,
        now: FIXED_NOW,
        region: EXPECTED_REGION,
        timeoutMs: 25,
      });

      // Act
      const pending = handler(buildInaStationsRequest());
      await vi.advanceTimersByTimeAsync(30);
      const response = await pending;

      // Assert
      expect(response.status).toBe(502);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
    } finally {
      vi.useRealTimers();
    }
  });

  test("returns 502 when GeoJSON URL is not HTTPS", async () => {
    // Arrange
    const fetchMock: FetchLike = async () => buildJsonResponse(GEOJSON_FIXTURE);
    const handler = createInaStationsHandler({
      fetch: fetchMock,
      now: FIXED_NOW,
      region: EXPECTED_REGION,
      geojsonUrl: "http://alerta.ina.gob.ar/a5/obs/puntual/estaciones",
    });

    // Act
    const response = await handler(buildInaStationsRequest());

    // Assert
    expect(response.status).toBe(502);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  test("returns 405 with Allow: GET and no-store for non-GET methods", async () => {
    // Arrange
    const handler = createInaStationsHandler({
      fetch: async () => buildJsonResponse(GEOJSON_FIXTURE),
      now: FIXED_NOW,
      region: EXPECTED_REGION,
    });

    for (const method of ["POST", "PUT", "DELETE", "OPTIONS"]) {
      // Act
      const response = await handler(buildInaStationsRequest({ method }));
      const body = (await response.json()) as ErrorPayload;

      // Assert
      expect(response.status).toBe(405);
      expect(response.headers.get("Allow")).toBe("GET");
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(body).toEqual({ error: ERROR_MESSAGE_METHOD_NOT_ALLOWED });
    }
  });

  test("returns 400 with no-store when any query string is present", async () => {
    // Arrange
    const handler = createInaStationsHandler({
      fetch: async () => buildJsonResponse(GEOJSON_FIXTURE),
      now: FIXED_NOW,
      region: EXPECTED_REGION,
    });

    for (const url of [
      "https://server.local/api/ina/stations?foo=1",
      "https://server.local/api/ina/stations?",
    ]) {
      // Act
      const response = await handler(buildInaStationsRequest({ url }));
      const body = (await response.json()) as ErrorPayload;

      // Assert
      expect(response.status).toBe(400);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(body).toEqual({ error: ERROR_MESSAGE_BAD_REQUEST });
    }
  });

  test("returns 502 with no-store when VERCEL_REGION is not gru1", async () => {
    // Arrange
    const handler = createInaStationsHandler({
      fetch: async () => buildJsonResponse(GEOJSON_FIXTURE),
      now: FIXED_NOW,
      region: "iad1",
    });

    // Act
    const response = await handler(buildInaStationsRequest());

    // Assert
    expect(response.status).toBe(502);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  test("computes trend per station from multi-day observations and returns null when observations fail", async () => {
    // Arrange
    const multiDayObs = JSON.stringify([
      { series_id: 14, timestart: "2026-11-27T11:00:00.000Z", valor: 2.0 },
      { series_id: 14, timestart: "2026-11-28T11:00:00.000Z", valor: 2.25 },
      { series_id: 15, timestart: "2026-11-27T11:00:00.000Z", valor: 2.0 },
      { series_id: 15, timestart: "2026-11-28T11:00:00.000Z", valor: 1.85 },
      { series_id: 17, timestart: "2026-11-27T11:00:00.000Z", valor: 6.8 },
      { series_id: 17, timestart: "2026-11-28T11:00:00.000Z", valor: 6.8 },
      { series_id: 18, timestart: "2026-11-28T11:00:00.000Z", valor: 4.12 },
    ]);
    const handler = createInaStationsHandler({
      fetch: async (url) =>
        buildJsonResponse(String(url).includes("estaciones") ? GEOJSON_FIXTURE : multiDayObs),
      now: FIXED_NOW,
      region: EXPECTED_REGION,
    });

    // Act
    const response = await handler(buildInaStationsRequest());
    const body = (await response.json()) as InaStationsResponse;

    // Assert
    expect(response.status).toBe(200);
    expect(body.stations.find((s) => s.slug === "posadas")?.trend).toBe("up");
    expect(body.stations.find((s) => s.slug === "ituzaingo")?.trend).toBe("down");
    expect(body.stations.find((s) => s.slug === "itati")?.trend).toBe("steady");
    expect(body.stations.find((s) => s.slug === "paso-de-la-patria")?.trend).toBeNull();
    expect(body.stations.find((s) => s.slug === "corrientes")?.trend).toBeNull();
  });
});
