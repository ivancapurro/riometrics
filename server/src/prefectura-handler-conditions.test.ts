import { afterEach, describe, expect, test, vi } from "vitest";
import { createPrefecturaStationsHandler } from "../api/prefectura/stations.js";
import { createPrefecturaHandler, OPTIONS } from "../api/prefectura.js";
import {
  ERROR_MESSAGE_BAD_GATEWAY,
  ERROR_MESSAGE_BAD_REQUEST,
  ERROR_MESSAGE_METHOD_NOT_ALLOWED,
  PREFECTURA_MAX_BYTES,
  SOURCE_ATTRIBUTION,
} from "./constants.js";
import { buildHtmlDocument, buildPasoRowHtml } from "./test/builders.js";
import type { ErrorPayload, FetchLike, PrefecturaReading } from "./types.js";

const ALLOWED_ORIGIN = "https://riometrics.vercel.app";
const OTHER_ALLOWED_ORIGIN = "https://riometrics.ar";
const MIME_JSON = "application/json; charset=utf-8";

type RequestOptions = {
  method?: string;
  origin?: string;
  extraHeaders?: Record<string, string>;
};

function buildPrefecturaRequest(options: RequestOptions = {}): Request {
  const headers = new Headers(options.extraHeaders);
  if (options.origin) {
    headers.set("origin", options.origin);
  }
  return new Request("https://server.local/api/prefectura", {
    method: options.method ?? "GET",
    headers,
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

function buildOkHtml(): string {
  return buildHtmlDocument(buildPasoRowHtml());
}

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

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/prefectura Architect conditions", () => {
  test("returns 502 with Cache-Control no-store and nosniff when upstream fetch throws a network error", async () => {
    // Arrange
    const mockFetch: FetchLike = async () => {
      throw new Error("ECONNRESET");
    };
    const handler = createPrefecturaHandler({ fetch: mockFetch, region: "gru1" });

    // Act
    const response = await handler(buildPrefecturaRequest());
    const body = (await response.json()) as ErrorPayload;

    // Assert
    expect(response.status).toBe(502);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("content-type")).toBe(MIME_JSON);
    expect(body).toEqual({ error: ERROR_MESSAGE_BAD_GATEWAY });
  });

  test("returns 502 when a streamed body over the 2 MiB cap lies with a small Content-Length", async () => {
    // Arrange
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
    const handler = createPrefecturaHandler({ fetch: mockFetch, region: "gru1" });

    // Act
    const response = await handler(buildPrefecturaRequest());
    const body = (await response.json()) as ErrorPayload;

    // Assert
    expect(lyingContentLengthBytes).toBeLessThan(PREFECTURA_MAX_BYTES);
    expect(response.status).toBe(502);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(wasCancelled()).toBe(true);
    expect(body).toEqual({ error: ERROR_MESSAGE_BAD_GATEWAY });
  });

  test("returns 502 and no HTML when an upstream field contains a script tag", async () => {
    // Arrange
    const html = buildHtmlDocument(
      buildPasoRowHtml({ height: '7.09<script>alert("xss")</script>' }),
    );
    const mockFetch: FetchLike = async () => buildHtmlResponse(html);
    const handler = createPrefecturaHandler({ fetch: mockFetch, region: "gru1" });

    // Act
    const response = await handler(buildPrefecturaRequest());
    const bodyText = await response.text();

    // Assert
    expect(response.status).toBe(502);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("content-type")).toBe(MIME_JSON);
    expect(bodyText).toBe(JSON.stringify({ error: ERROR_MESSAGE_BAD_GATEWAY }));
    expect(bodyText).not.toContain("<");
    expect(bodyText).not.toContain("script");
    expect(bodyText).not.toContain("alert");
  });

  test("returns only height_m, observed_at_art, and source on 200, with no extra keys or HTML", async () => {
    // Arrange
    const mockFetch: FetchLike = async () => buildHtmlResponse(buildOkHtml());
    const handler = createPrefecturaHandler({ fetch: mockFetch, region: "gru1" });

    // Act
    const response = await handler(buildPrefecturaRequest());
    const body = (await response.json()) as PrefecturaReading;

    // Assert
    expect(response.status).toBe(200);
    expect(Object.keys(body).sort()).toEqual(["height_m", "observed_at_art", "source"]);
    expect(body.source).toBe(SOURCE_ATTRIBUTION);
    expect(JSON.stringify(body)).not.toMatch(/<[a-z/]/i);
  });

  test("omits Access-Control-Allow-Origin for suffix, http, and null origins and never sends *", async () => {
    // Arrange
    const disallowedOrigins = [
      "https://riometrics.ar.evil.com",
      "https://riometrics.vercel.app.evil.com",
      "https://evil.riometrics.ar",
      "http://riometrics.ar",
      "http://riometrics.vercel.app",
      "null",
    ];
    const mockFetch: FetchLike = async () => buildHtmlResponse(buildOkHtml());
    const handler = createPrefecturaHandler({ fetch: mockFetch, region: "gru1" });

    for (const origin of disallowedOrigins) {
      // Act
      const response = await handler(buildPrefecturaRequest({ origin }));

      // Assert
      expect(response.status).toBe(200);
      expect(response.headers.get("access-control-allow-origin")).toBeNull();
      expect(response.headers.get("access-control-allow-origin")).not.toBe("*");
      expect(response.headers.get("access-control-allow-methods")).toBeNull();
    }
  });

  test("sets X-Content-Type-Options nosniff on 200, 502, and 405", async () => {
    // Arrange
    const okFetch: FetchLike = async () => buildHtmlResponse(buildOkHtml());
    const failingFetch: FetchLike = async () => buildHtmlResponse("upstream error", 500);
    const unusedFetch = vi.fn();
    const okHandler = createPrefecturaHandler({ fetch: okFetch, region: "gru1" });
    const failingHandler = createPrefecturaHandler({ fetch: failingFetch, region: "gru1" });
    const methodHandler = createPrefecturaHandler({ fetch: unusedFetch, region: "gru1" });

    // Act
    const okResponse = await okHandler(buildPrefecturaRequest({ origin: ALLOWED_ORIGIN }));
    const badGatewayResponse = await failingHandler(
      buildPrefecturaRequest({ origin: ALLOWED_ORIGIN }),
    );
    const methodResponse = await methodHandler(
      buildPrefecturaRequest({ method: "POST", origin: OTHER_ALLOWED_ORIGIN }),
    );

    // Assert
    expect(okResponse.status).toBe(200);
    expect(badGatewayResponse.status).toBe(502);
    expect(methodResponse.status).toBe(405);
    expect(okResponse.headers.get("x-content-type-options")).toBe("nosniff");
    expect(badGatewayResponse.headers.get("x-content-type-options")).toBe("nosniff");
    expect(methodResponse.headers.get("x-content-type-options")).toBe("nosniff");
    expect(unusedFetch).not.toHaveBeenCalled();
  });

  test("OPTIONS /api/prefectura stays 405 because the web sends a simple GET", async () => {
    // Arrange
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("no network"));
    const request = buildPrefecturaRequest({
      method: "OPTIONS",
      origin: ALLOWED_ORIGIN,
      extraHeaders: { "access-control-request-method": "GET" },
    });

    try {
      // Act
      const response = await OPTIONS(request);

      // Assert
      expect(response.status).toBe(405);
      expect(response.headers.get("allow")).toBe("GET");
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      fetchSpy.mockRestore();
    }
  });

  test("OPTIONS preflight from an allowed origin returns 405 without Access-Control-Allow-Headers and never calls fetch", async () => {
    // Arrange
    const mockFetch = vi.fn();
    const handler = createPrefecturaHandler({ fetch: mockFetch, region: "gru1" });
    const request = buildPrefecturaRequest({
      method: "OPTIONS",
      origin: ALLOWED_ORIGIN,
      extraHeaders: {
        "access-control-request-method": "GET",
        "access-control-request-headers": "content-type",
      },
    });

    // Act
    const response = await handler(request);
    const body = (await response.json()) as ErrorPayload;

    // Assert
    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("GET");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("access-control-allow-origin")).toBe(ALLOWED_ORIGIN);
    expect(response.headers.get("access-control-allow-methods")).toBe("GET");
    expect(response.headers.get("access-control-allow-headers")).toBeNull();
    expect(body).toEqual({ error: ERROR_MESSAGE_METHOD_NOT_ALLOWED });
    expect(mockFetch).not.toHaveBeenCalled();
  });

  test("when VERCEL_REGION is iad1, returns 502 with no-store and never calls fetch", async () => {
    // Arrange
    const mockFetch = vi.fn();
    const handler = createPrefecturaHandler({ fetch: mockFetch, region: "iad1" });

    // Act
    const response = await handler(buildPrefecturaRequest());
    const body = (await response.json()) as ErrorPayload;

    // Assert
    expect(response.status).toBe(502);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(body).toEqual({ error: ERROR_MESSAGE_BAD_GATEWAY });
    expect(mockFetch).not.toHaveBeenCalled();
  });

  test("when VERCEL_REGION is unset, fetches and returns 200", async () => {
    // Arrange
    const previousRegion = process.env.VERCEL_REGION;
    delete process.env.VERCEL_REGION;
    const mockFetch = vi.fn(async () => buildHtmlResponse(buildOkHtml()));
    const handler = createPrefecturaHandler({ fetch: mockFetch });

    try {
      // Act
      const response = await handler(buildPrefecturaRequest());

      // Assert
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        height_m: 7.09,
        observed_at_art: "2026-11-09T14:00:00-03:00",
        source: SOURCE_ATTRIBUTION,
      });
      expect(mockFetch).toHaveBeenCalled();
    } finally {
      if (previousRegion === undefined) {
        delete process.env.VERCEL_REGION;
      } else {
        process.env.VERCEL_REGION = previousRegion;
      }
    }
  });

  test("when VERCEL_REGION is an empty string, fetches and returns 200", async () => {
    // Arrange
    const mockFetch = vi.fn(async () => buildHtmlResponse(buildOkHtml()));
    const handler = createPrefecturaHandler({ fetch: mockFetch, region: "" });

    // Act
    const response = await handler(buildPrefecturaRequest());

    // Assert
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      height_m: 7.09,
      observed_at_art: "2026-11-09T14:00:00-03:00",
      source: SOURCE_ATTRIBUTION,
    });
    expect(mockFetch).toHaveBeenCalled();
  });

  test("Architect condition 1: query strings on /api/prefectura return 400 no-store and NO upstream fetch", async () => {
    // Arrange
    const mockFetch = vi.fn();
    const handler = createPrefecturaHandler({ fetch: mockFetch, region: "gru1" });
    const requests = [
      new Request("https://server.local/api/prefectura?x=bypass-cache", {
        headers: { origin: ALLOWED_ORIGIN },
      }),
      new Request("https://server.local/api/prefectura?", {
        headers: { origin: ALLOWED_ORIGIN },
      }),
    ];

    for (const req of requests) {
      // Act
      const response = await handler(req);
      const body = (await response.json()) as ErrorPayload;

      // Assert
      expect(response.status).toBe(400);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(response.headers.get("x-content-type-options")).toBe("nosniff");
      expect(response.headers.get("access-control-allow-origin")).toBe(ALLOWED_ORIGIN);
      expect(body).toEqual({ error: ERROR_MESSAGE_BAD_REQUEST });
      expect(mockFetch).not.toHaveBeenCalled();
    }
  });

  test("Architect condition 1: query strings on /api/prefectura/stations return 400 no-store and NO upstream fetch", async () => {
    // Arrange
    const mockFetch = vi.fn();
    const handler = createPrefecturaStationsHandler({ fetch: mockFetch, region: "gru1" });
    const requests = [
      new Request("https://server.local/api/prefectura/stations?city=rosario", {
        headers: { origin: ALLOWED_ORIGIN },
      }),
      new Request("https://server.local/api/prefectura/stations?", {
        headers: { origin: ALLOWED_ORIGIN },
      }),
    ];

    for (const req of requests) {
      // Act
      const response = await handler(req);
      const body = (await response.json()) as ErrorPayload;

      // Assert
      expect(response.status).toBe(400);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(response.headers.get("x-content-type-options")).toBe("nosniff");
      expect(response.headers.get("access-control-allow-origin")).toBe(ALLOWED_ORIGIN);
      expect(body).toEqual({ error: ERROR_MESSAGE_BAD_REQUEST });
      expect(mockFetch).not.toHaveBeenCalled();
    }
  });
});
