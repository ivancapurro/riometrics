import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test, vi } from "vitest";
import { createPrefecturaStationsHandler } from "../api/prefectura/stations.js";
import { createPrefecturaHandler } from "../api/prefectura.js";
import {
  ALLOWED_ORIGINS,
  CACHE_MAX_AGE_SECONDS,
  ERROR_MESSAGE_BAD_GATEWAY,
  ERROR_MESSAGE_BAD_REQUEST,
  ERROR_MESSAGE_METHOD_NOT_ALLOWED,
  PREFECTURA_MAX_BYTES,
  PREFECTURA_STATION_ALLOWLIST,
  PREFECTURA_STATIONS_MAX_ROWS,
  PREFECTURA_USER_AGENT,
  SOURCE_ATTRIBUTION,
} from "./constants.js";
import {
  buildHtmlDocument,
  buildStationRowHtml,
  loadPrefecturaAlturasFixture,
} from "./test/builders.js";
import type {
  ErrorPayload,
  FetchLike,
  PrefecturaReading,
  PrefecturaStationsResponse,
} from "./types.js";

const FIXTURE_DIR = fileURLToPath(new URL("./fixtures", import.meta.url));
const OK_HTML = readFileSync(join(FIXTURE_DIR, "paso-ok.html"), "utf-8");

type RequestOptions = {
  method?: string;
  origin?: string;
  signal?: AbortSignal;
  url?: string;
};

function buildPrefecturaRequest(options: RequestOptions = {}): Request {
  const headers = new Headers();
  if (options.origin) {
    headers.set("origin", options.origin);
  }
  return new Request(options.url ?? "https://server.local/api/prefectura", {
    method: options.method ?? "GET",
    headers,
    signal: options.signal,
  });
}

function buildPrefecturaStationsRequest(options: RequestOptions = {}): Request {
  return buildPrefecturaRequest({
    ...options,
    url: options.url ?? "https://server.local/api/prefectura/stations",
  });
}

function buildHtmlResponse(
  html: string,
  status = 200,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(html, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      ...extraHeaders,
    },
  });
}

describe("GET /api/prefectura handler", () => {
  test("returns 200 with validated JSON, s-maxage=600, nosniff, and echoes allowed Origin", async () => {
    // Arrange
    const allowedOrigins = ["https://riometrics.vercel.app", "https://riometrics.ar"];

    for (const origin of allowedOrigins) {
      const mockFetch: FetchLike = async () => buildHtmlResponse(OK_HTML);
      const handler = createPrefecturaHandler({ fetch: mockFetch });
      const request = buildPrefecturaRequest({ origin });

      // Act
      const response = await handler(request);
      const body = (await response.json()) as PrefecturaReading;

      // Assert
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe("application/json; charset=utf-8");
      expect(response.headers.get("cache-control")).toBe(
        `public, s-maxage=${CACHE_MAX_AGE_SECONDS}`,
      );
      expect(response.headers.get("x-content-type-options")).toBe("nosniff");
      expect(response.headers.get("access-control-allow-origin")).toBe(origin);
      expect(response.headers.get("access-control-allow-methods")).toBe("GET");
      expect(response.headers.get("vary")).toBe("Origin");
      expect(body).toEqual({
        height_m: 7.09,
        observed_at_art: "2026-11-09T14:00:00-03:00",
        source: SOURCE_ATTRIBUTION,
      });
    }
  });

  test("omits Access-Control-Allow-Origin when Origin is missing or disallowed", async () => {
    // Arrange
    const originsToTest = [undefined, "https://evil.com", "http://localhost:3000"];

    for (const origin of originsToTest) {
      const mockFetch: FetchLike = async () => buildHtmlResponse(OK_HTML);
      const handler = createPrefecturaHandler({ fetch: mockFetch });
      const request = buildPrefecturaRequest({ origin });

      // Act
      const response = await handler(request);

      // Assert
      expect(response.status).toBe(200);
      expect(response.headers.get("access-control-allow-origin")).toBeNull();
      expect(response.headers.get("access-control-allow-methods")).toBeNull();
    }
  });

  test("passes request headers and AbortSignal to fetch", async () => {
    // Arrange
    let capturedInit: RequestInit | undefined;
    const mockFetch: FetchLike = async (_input, init) => {
      capturedInit = init;
      return buildHtmlResponse(OK_HTML);
    };

    const handler = createPrefecturaHandler({ fetch: mockFetch });
    const callerController = new AbortController();
    const request = buildPrefecturaRequest({ signal: callerController.signal });

    // Act
    const response = await handler(request);

    // Assert
    expect(response.status).toBe(200);
    expect(capturedInit).toBeDefined();
    expect(capturedInit?.method).toBe("GET");
    expect(capturedInit?.credentials).toBe("omit");
    expect(capturedInit?.cache).toBe("no-store");
    expect(capturedInit?.referrerPolicy).toBe("no-referrer");
    expect(capturedInit?.headers).toEqual({
      accept: "text/html",
      "user-agent": PREFECTURA_USER_AGENT,
    });
    expect(capturedInit?.signal).toBeInstanceOf(AbortSignal);
  });

  test("returns 502 with Cache-Control: no-store and calls fetch once when upstream times out", async () => {
    // Arrange
    let fetchCount = 0;
    const mockFetch: FetchLike = async (_input, init) => {
      fetchCount += 1;
      return await new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new Error("aborted by timeout"));
        });
      });
    };

    const handler = createPrefecturaHandler({
      fetch: mockFetch,
      timeoutMs: 15,
    });
    const request = buildPrefecturaRequest();

    // Act
    const response = await handler(request);
    const body = (await response.json()) as ErrorPayload;

    // Assert
    expect(fetchCount).toBe(1);
    expect(response.status).toBe(502);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(body).toEqual({ error: ERROR_MESSAGE_BAD_GATEWAY });
  });

  test("returns 502 with Cache-Control: no-store when upstream returns non-200 status", async () => {
    // Arrange
    for (const errorStatus of [404, 500, 503]) {
      const mockFetch: FetchLike = async () => buildHtmlResponse("upstream error", errorStatus);
      const handler = createPrefecturaHandler({ fetch: mockFetch });
      const request = buildPrefecturaRequest();

      // Act
      const response = await handler(request);
      const body = (await response.json()) as ErrorPayload;

      // Assert
      expect(response.status).toBe(502);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(body).toEqual({ error: ERROR_MESSAGE_BAD_GATEWAY });
    }
  });

  test("returns 502 with Cache-Control: no-store when Content-Length exceeds 2 MiB and cancels body", async () => {
    // Arrange
    let bodyCancelled = false;
    const oversizedBytes = 3 * 1024 * 1024;
    const stream = new ReadableStream<Uint8Array>({
      cancel() {
        bodyCancelled = true;
      },
    });

    const mockFetch: FetchLike = async () =>
      new Response(stream, {
        status: 200,
        headers: {
          "content-length": String(oversizedBytes),
          "content-type": "text/html",
        },
      });

    const handler = createPrefecturaHandler({ fetch: mockFetch });
    const request = buildPrefecturaRequest();

    // Act
    const response = await handler(request);
    const body = (await response.json()) as ErrorPayload;

    // Assert
    expect(response.status).toBe(502);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(bodyCancelled).toBe(true);
    expect(body).toEqual({ error: ERROR_MESSAGE_BAD_GATEWAY });
  });

  test("returns 502 when streamed body exceeds 2 MiB and cancels reader before buffering remaining chunks", async () => {
    // Arrange
    let streamCancelled = false;
    let chunksSent = 0;
    const oneMegabyte = new Uint8Array(1024 * 1024);

    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        chunksSent += 1;
        controller.enqueue(oneMegabyte);
      },
      cancel() {
        streamCancelled = true;
      },
    });

    const mockFetch: FetchLike = async () =>
      new Response(stream, {
        status: 200,
        headers: { "content-type": "text/html" },
      });

    const handler = createPrefecturaHandler({ fetch: mockFetch });
    const request = buildPrefecturaRequest();

    // Act
    const response = await handler(request);
    const body = (await response.json()) as ErrorPayload;

    // Assert
    expect(response.status).toBe(502);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(streamCancelled).toBe(true);
    // Over cap (2 MiB) reached after 3rd chunk, cancelling without streaming forever
    expect(chunksSent).toBeLessThanOrEqual(4);
    expect(body).toEqual({ error: ERROR_MESSAGE_BAD_GATEWAY });
  });

  test("returns 502 without leaking upstream HTML when HTML is missing or invalid", async () => {
    // Arrange
    const malformedHtml = "<html><body><h1>Internal Server Info</h1></body></html>";
    const mockFetch: FetchLike = async () => buildHtmlResponse(malformedHtml);
    const handler = createPrefecturaHandler({ fetch: mockFetch });
    const request = buildPrefecturaRequest();

    // Act
    const response = await handler(request);
    const bodyText = await response.text();

    // Assert
    expect(response.status).toBe(502);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(bodyText).toBe(JSON.stringify({ error: ERROR_MESSAGE_BAD_GATEWAY }));
    expect(bodyText).not.toContain("Internal Server Info");
  });

  test("returns 405 with nosniff and CORS header for non-GET methods", async () => {
    // Arrange
    const allowedOrigin = "https://riometrics.vercel.app";
    const methods = ["POST", "PUT", "DELETE", "OPTIONS", "PATCH"];

    for (const method of methods) {
      const mockFetch = vi.fn();
      const handler = createPrefecturaHandler({ fetch: mockFetch });
      const request = buildPrefecturaRequest({
        method,
        origin: allowedOrigin,
      });

      // Act
      const response = await handler(request);
      const body = (await response.json()) as ErrorPayload;

      // Assert
      expect(response.status).toBe(405);
      expect(response.headers.get("allow")).toBe("GET");
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(response.headers.get("x-content-type-options")).toBe("nosniff");
      expect(response.headers.get("access-control-allow-origin")).toBe(allowedOrigin);
      expect(response.headers.get("access-control-allow-methods")).toBe("GET");
      expect(body).toEqual({ error: ERROR_MESSAGE_METHOD_NOT_ALLOWED });
      expect(mockFetch).not.toHaveBeenCalled();
    }
  });

  test("succeeds when VERCEL_REGION is unset or gru1, and returns 502 when region is iad1", async () => {
    // Arrange
    const mockFetch: FetchLike = async () => buildHtmlResponse(OK_HTML);

    const unsetHandler = createPrefecturaHandler({
      fetch: mockFetch,
      region: undefined,
    });
    const gru1Handler = createPrefecturaHandler({
      fetch: mockFetch,
      region: "gru1",
    });
    const iad1Handler = createPrefecturaHandler({
      fetch: mockFetch,
      region: "iad1",
    });

    // Act & Assert
    const unsetResponse = await unsetHandler(buildPrefecturaRequest());
    expect(unsetResponse.status).toBe(200);

    const gru1Response = await gru1Handler(buildPrefecturaRequest());
    expect(gru1Response.status).toBe(200);

    const iad1Response = await iad1Handler(buildPrefecturaRequest());
    expect(iad1Response.status).toBe(502);
    expect(iad1Response.headers.get("cache-control")).toBe("no-store");
  });

  test("rejects query parameters with 400 no-store and never calls fetch", async () => {
    // Arrange
    const mockFetch = vi.fn();
    const handler = createPrefecturaHandler({ fetch: mockFetch });
    const queryUrls = [
      "https://server.local/api/prefectura?x=1",
      "https://server.local/api/prefectura?",
      "https://server.local/api/prefectura?param=value&other=1",
    ];

    for (const url of queryUrls) {
      const request = buildPrefecturaRequest({
        url,
        origin: "https://riometrics.vercel.app",
      });

      // Act
      const response = await handler(request);
      const body = (await response.json()) as ErrorPayload;

      // Assert
      expect(response.status).toBe(400);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(response.headers.get("x-content-type-options")).toBe("nosniff");
      expect(response.headers.get("access-control-allow-origin")).toBe(
        "https://riometrics.vercel.app",
      );
      expect(body).toEqual({ error: ERROR_MESSAGE_BAD_REQUEST });
      expect(mockFetch).not.toHaveBeenCalled();
    }
  });
});

describe("GET /api/prefectura/stations handler", () => {
  test("returns 200 with all 13 allowlisted stations, s-maxage=600, nosniff, and echoes allowed Origin", async () => {
    // Arrange
    const fixtureHtml = loadPrefecturaAlturasFixture();
    const mockFetch: FetchLike = async () => buildHtmlResponse(fixtureHtml);
    const handler = createPrefecturaStationsHandler({ fetch: mockFetch });
    const request = buildPrefecturaStationsRequest({
      origin: "https://riometrics.vercel.app",
    });

    // Act
    const response = await handler(request);
    const body = (await response.json()) as PrefecturaStationsResponse;

    // Assert
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/json; charset=utf-8");
    expect(response.headers.get("cache-control")).toBe(`public, s-maxage=${CACHE_MAX_AGE_SECONDS}`);
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("access-control-allow-origin")).toBe(
      "https://riometrics.vercel.app",
    );
    expect(response.headers.get("access-control-allow-methods")).toBe("GET");
    expect(response.headers.get("vary")).toBe("Origin");
    expect(body.source).toBe(SOURCE_ATTRIBUTION);
    expect(Object.keys(body.stations)).toHaveLength(13);
    expect(body.stations["paso-de-la-patria"]).toEqual({
      height_m: 6.98,
      observed_at_art: "2026-11-11T18:00:00-03:00",
      prefectura_id: "120",
    });
    expect(body.stations.gualeguaychu).toEqual({
      height_m: 1.92,
      observed_at_art: "2026-11-11T00:00:00-03:00",
      prefectura_id: "740",
    });
  });

  test("rejects query parameters with 400 no-store and never calls fetch", async () => {
    // Arrange
    const mockFetch = vi.fn();
    const handler = createPrefecturaStationsHandler({ fetch: mockFetch });
    const queryUrls = [
      "https://server.local/api/prefectura/stations?x=1",
      "https://server.local/api/prefectura/stations?",
    ];

    for (const url of queryUrls) {
      const request = buildPrefecturaStationsRequest({
        url,
        origin: "https://riometrics.vercel.app",
      });

      // Act
      const response = await handler(request);
      const body = (await response.json()) as ErrorPayload;

      // Assert
      expect(response.status).toBe(400);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(response.headers.get("x-content-type-options")).toBe("nosniff");
      expect(response.headers.get("access-control-allow-origin")).toBe(
        "https://riometrics.vercel.app",
      );
      expect(body).toEqual({ error: ERROR_MESSAGE_BAD_REQUEST });
      expect(mockFetch).not.toHaveBeenCalled();
    }
  });

  test("returns 405 for non-GET methods without calling fetch", async () => {
    // Arrange
    const mockFetch = vi.fn();
    const handler = createPrefecturaStationsHandler({ fetch: mockFetch });
    const request = buildPrefecturaStationsRequest({ method: "POST" });

    // Act
    const response = await handler(request);
    const body = (await response.json()) as ErrorPayload;

    // Assert
    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("GET");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body).toEqual({ error: ERROR_MESSAGE_METHOD_NOT_ALLOWED });
    expect(mockFetch).not.toHaveBeenCalled();
  });

  test("returns 502 with no-store when region is iad1 without calling fetch", async () => {
    // Arrange
    const mockFetch = vi.fn();
    const handler = createPrefecturaStationsHandler({ fetch: mockFetch, region: "iad1" });
    const request = buildPrefecturaStationsRequest();

    // Act
    const response = await handler(request);
    const body = (await response.json()) as ErrorPayload;

    // Assert
    expect(response.status).toBe(502);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body).toEqual({ error: ERROR_MESSAGE_BAD_GATEWAY });
    expect(mockFetch).not.toHaveBeenCalled();
  });

  test("returns 502 with no-store when upstream fetch fails", async () => {
    // Arrange
    const mockFetch: FetchLike = async () => {
      throw new Error("Network down");
    };
    const handler = createPrefecturaStationsHandler({ fetch: mockFetch });
    const request = buildPrefecturaStationsRequest();

    // Act
    const response = await handler(request);
    const body = (await response.json()) as ErrorPayload;

    // Assert
    expect(response.status).toBe(502);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body).toEqual({ error: ERROR_MESSAGE_BAD_GATEWAY });
  });

  test("passes signal and headers to upstream fetch", async () => {
    // Arrange
    let capturedInit: RequestInit | undefined;
    const fixtureHtml = loadPrefecturaAlturasFixture();
    const mockFetch: FetchLike = async (_input, init) => {
      capturedInit = init;
      return buildHtmlResponse(fixtureHtml);
    };
    const handler = createPrefecturaStationsHandler({ fetch: mockFetch });
    const controller = new AbortController();
    const request = buildPrefecturaStationsRequest({ signal: controller.signal });

    // Act
    const response = await handler(request);

    // Assert
    expect(response.status).toBe(200);
    expect(capturedInit?.signal).toBeInstanceOf(AbortSignal);
    expect(capturedInit?.headers).toEqual({
      accept: "text/html",
      "user-agent": PREFECTURA_USER_AGENT,
    });
  });

  test("returns 502 with no-store when upstream times out", async () => {
    // Arrange
    const mockFetch: FetchLike = async (_input, init) =>
      await new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new Error("aborted by timeout"));
        });
      });
    const handler = createPrefecturaStationsHandler({ fetch: mockFetch, timeoutMs: 15 });
    const request = buildPrefecturaStationsRequest();

    // Act
    const response = await handler(request);
    const body = (await response.json()) as ErrorPayload;

    // Assert
    expect(response.status).toBe(502);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(body).toEqual({ error: ERROR_MESSAGE_BAD_GATEWAY });
  });

  test("returns 502 with no-store when Content-Length exceeds the 2 MiB cap", async () => {
    // Arrange
    let bodyCancelled = false;
    const oversizedBytes = 3 * 1024 * 1024;
    const stream = new ReadableStream<Uint8Array>({
      cancel() {
        bodyCancelled = true;
      },
    });
    const mockFetch: FetchLike = async () =>
      new Response(stream, {
        status: 200,
        headers: {
          "content-length": String(oversizedBytes),
          "content-type": "text/html",
        },
      });
    const handler = createPrefecturaStationsHandler({ fetch: mockFetch });
    const request = buildPrefecturaStationsRequest();

    // Act
    const response = await handler(request);
    const body = (await response.json()) as ErrorPayload;

    // Assert
    expect(response.status).toBe(502);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(bodyCancelled).toBe(true);
    expect(body).toEqual({ error: ERROR_MESSAGE_BAD_GATEWAY });
  });

  test("returns 502 with no-store when zero valid allowlisted stations are present", async () => {
    // Arrange
    const emptyHtml = buildHtmlDocument(
      buildStationRowHtml({ port: "OTRO PUERTO", river: "OTRO", stationId: "999" }),
    );
    const mockFetch: FetchLike = async () => buildHtmlResponse(emptyHtml);
    const handler = createPrefecturaStationsHandler({ fetch: mockFetch });
    const request = buildPrefecturaStationsRequest();

    // Act
    const response = await handler(request);
    const body = (await response.json()) as ErrorPayload;

    // Assert
    expect(response.status).toBe(502);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body).toEqual({ error: ERROR_MESSAGE_BAD_GATEWAY });
  });

  test("when VERCEL_REGION is unset or empty, fetches and returns 200", async () => {
    // Arrange
    const previousRegion = process.env.VERCEL_REGION;
    delete process.env.VERCEL_REGION;
    const fixtureHtml = loadPrefecturaAlturasFixture();
    const mockFetch = vi.fn(async () => buildHtmlResponse(fixtureHtml));

    try {
      const unsetHandler = createPrefecturaStationsHandler({ fetch: mockFetch });
      const emptyHandler = createPrefecturaStationsHandler({ fetch: mockFetch, region: "" });

      // Act
      const unsetResponse = await unsetHandler(buildPrefecturaStationsRequest());
      const emptyResponse = await emptyHandler(buildPrefecturaStationsRequest());

      // Assert
      expect(unsetResponse.status).toBe(200);
      expect(emptyResponse.status).toBe(200);
      expect(
        Object.keys(((await unsetResponse.json()) as PrefecturaStationsResponse).stations),
      ).toHaveLength(Object.keys(PREFECTURA_STATION_ALLOWLIST).length);
      expect(mockFetch).toHaveBeenCalledTimes(2);
    } finally {
      if (previousRegion === undefined) {
        delete process.env.VERCEL_REGION;
      } else {
        process.env.VERCEL_REGION = previousRegion;
      }
    }
  });

  test("omits Access-Control-Allow-Origin for disallowed origins and never sends *", async () => {
    // Arrange
    const fixtureHtml = loadPrefecturaAlturasFixture();
    const mockFetch: FetchLike = async () => buildHtmlResponse(fixtureHtml);
    const disallowed = [undefined, "https://evil.com", "http://riometrics.vercel.app", "null"];

    for (const origin of disallowed) {
      const handler = createPrefecturaStationsHandler({ fetch: mockFetch });
      const request = buildPrefecturaStationsRequest({ origin });

      // Act
      const response = await handler(request);

      // Assert
      expect(response.status).toBe(200);
      expect(response.headers.get("access-control-allow-origin")).toBeNull();
      expect(response.headers.get("access-control-allow-origin")).not.toBe("*");
    }
  });

  test("OPTIONS returns 405 with Allow GET and never calls fetch", async () => {
    const mockFetch = vi.fn();
    const handler = createPrefecturaStationsHandler({ fetch: mockFetch, region: "gru1" });
    const request = buildPrefecturaStationsRequest({
      method: "OPTIONS",
      origin: ALLOWED_ORIGINS[0],
    });

    const response = await handler(request);

    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("GET");
    expect(mockFetch).not.toHaveBeenCalled();
  });

  test("echoes Access-Control-Allow-Origin for both production origins", async () => {
    const fixtureHtml = loadPrefecturaAlturasFixture();
    const mockFetch: FetchLike = async () => buildHtmlResponse(fixtureHtml);
    const handler = createPrefecturaStationsHandler({ fetch: mockFetch, region: "gru1" });

    expect([...ALLOWED_ORIGINS]).toEqual([
      "https://riometrics.vercel.app",
      "https://riometrics.ar",
    ]);

    for (const origin of ALLOWED_ORIGINS) {
      const response = await handler(buildPrefecturaStationsRequest({ origin }));
      expect(response.status).toBe(200);
      expect(response.headers.get("access-control-allow-origin")).toBe(origin);
    }
  });

  test("rejects a streamed body over the size cap without parsing it", async () => {
    const lyingContentLengthBytes = 100;
    const { stream, wasCancelled } = buildOversizedStream(1024 * 1024);
    const mockFetch: FetchLike = async () =>
      new Response(stream, {
        status: 200,
        headers: {
          "content-type": "text/html",
          "content-length": String(lyingContentLengthBytes),
        },
      });
    const handler = createPrefecturaStationsHandler({ fetch: mockFetch, region: "gru1" });

    const response = await handler(buildPrefecturaStationsRequest());
    const body = (await response.json()) as ErrorPayload;

    expect(lyingContentLengthBytes).toBeLessThan(PREFECTURA_MAX_BYTES);
    expect(response.status).toBe(502);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(wasCancelled()).toBe(true);
    expect(body).toEqual({ error: ERROR_MESSAGE_BAD_GATEWAY });
  });

  test("returns 502 with no-store when the stations table has more rows than the cap", async () => {
    // Arrange
    const overCapRowCount = PREFECTURA_STATIONS_MAX_ROWS + 1;
    const fillerRow = "<tr><td>x</td></tr>";
    const overCapHtml = buildHtmlDocument(fillerRow.repeat(overCapRowCount));
    const mockFetch: FetchLike = async () => buildHtmlResponse(overCapHtml);
    const handler = createPrefecturaStationsHandler({ fetch: mockFetch, region: "gru1" });

    // Act
    const response = await handler(buildPrefecturaStationsRequest());
    const body = (await response.json()) as ErrorPayload;

    // Assert
    expect(overCapRowCount).toBeGreaterThan(PREFECTURA_STATIONS_MAX_ROWS);
    expect(response.status).toBe(502);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body).toEqual({ error: ERROR_MESSAGE_BAD_GATEWAY });
  });

  test("returns 502 with no-store when a streamed body over the cap has no Content-Length", async () => {
    // Arrange
    const chunkBytes = 1024 * 1024;
    const { stream, wasCancelled } = buildOversizedStream(chunkBytes);
    const upstreamHeaders = { "content-type": "text/html" };
    const mockFetch: FetchLike = async () =>
      new Response(stream, {
        status: 200,
        headers: upstreamHeaders,
      });
    const handler = createPrefecturaStationsHandler({ fetch: mockFetch, region: "gru1" });

    // Act
    const response = await handler(buildPrefecturaStationsRequest());
    const body = (await response.json()) as ErrorPayload;

    // Assert
    expect(new Headers(upstreamHeaders).get("content-length")).toBeNull();
    expect(chunkBytes).toBeLessThan(PREFECTURA_MAX_BYTES);
    expect(response.status).toBe(502);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(wasCancelled()).toBe(true);
    expect(body).toEqual({ error: ERROR_MESSAGE_BAD_GATEWAY });
  });
});

function buildOversizedStream(chunkBytes: number): {
  stream: ReadableStream<Uint8Array>;
  wasCancelled: () => boolean;
} {
  let cancelled = false;
  const chunk = new Uint8Array(chunkBytes);
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      controller.enqueue(chunk);
    },
    cancel() {
      cancelled = true;
    },
  });
  return { stream, wasCancelled: () => cancelled };
}
