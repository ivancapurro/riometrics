import { describe, expect, test, vi } from "vitest";
import {
  ALLOWED_ORIGINS,
  EXPECTED_REGION,
  HISTORY_CACHE_CONTROL,
  SOURCE_ATTRIBUTION,
} from "../constants.js";
import { PrefecturaDbError } from "../errors.js";
import { createPrefecturaHistoryHandler } from "./history-handler.js";
import type {
  HistoryQuery,
  PrefecturaHistoryResponse,
  PrefecturaHistoryStore,
  StoredPrefecturaReading,
} from "./types.js";

const FIXED_NOW = new Date("2026-11-11T15:00:00.000Z");

function buildHistoryRequest(
  query: string,
  options: { method?: string; origin?: string } = {},
): Request {
  const headers = new Headers();
  if (options.origin) {
    headers.set("origin", options.origin);
  }
  const suffix = query ? `?${query}` : "";
  return new Request(`https://server.local/api/prefectura/history${suffix}`, {
    method: options.method ?? "GET",
    headers,
  });
}

function buildFakeHistoryStore(
  readings: readonly StoredPrefecturaReading[] = [],
): PrefecturaHistoryStore & { calls: HistoryQuery[] } {
  const calls: HistoryQuery[] = [];
  return {
    calls,
    async readStationHistory(query) {
      calls.push(query);
      return readings;
    },
  };
}

describe("createPrefecturaHistoryHandler", () => {
  test.each(["POST", "PUT", "DELETE", "OPTIONS"])(
    "returns 405 with Allow: GET and no-store for %s",
    async (method) => {
      // Arrange
      const store = buildFakeHistoryStore();
      const handler = createPrefecturaHistoryHandler({
        store,
        region: EXPECTED_REGION,
        now: () => FIXED_NOW,
      });

      // Act
      const response = await handler(buildHistoryRequest("station=corrientes", { method }));

      // Assert
      expect(response.status).toBe(405);
      expect(response.headers.get("allow")).toBe("GET");
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(store.calls).toHaveLength(0);
    },
  );

  test.each([
    ["missing station", ""],
    ["non-allowlisted station", "station=atlantis"],
    ["unsupported days=14", "station=corrientes&days=14"],
    ["non-numeric days=abc", "station=corrientes&days=abc"],
    ["unknown parameter", "station=corrientes&foo=1"],
    ["duplicate station parameter", "station=corrientes&station=rosario"],
    ["duplicate days parameter", "station=corrientes&days=7&days=30"],
  ])("returns 400 no-store without calling DB for %s", async (_label, query) => {
    // Arrange
    const store = buildFakeHistoryStore();
    const handler = createPrefecturaHistoryHandler({
      store,
      region: EXPECTED_REGION,
      now: () => FIXED_NOW,
    });

    // Act
    const response = await handler(buildHistoryRequest(query));

    // Assert
    expect(response.status).toBe(400);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(store.calls).toHaveLength(0);
  });

  test("defaults days to 7 when omitted, accepts 7 and 30, and passes exact stationSlug and sinceIso", async () => {
    // Arrange
    const store = buildFakeHistoryStore();
    const handler = createPrefecturaHistoryHandler({
      store,
      region: EXPECTED_REGION,
      now: () => FIXED_NOW,
    });

    // Act
    const defaultRes = await handler(buildHistoryRequest("station=corrientes"));
    const sevenRes = await handler(buildHistoryRequest("station=corrientes&days=7"));
    const thirtyRes = await handler(buildHistoryRequest("station=corrientes&days=30"));

    // Assert
    expect(defaultRes.status).toBe(200);
    expect(sevenRes.status).toBe(200);
    expect(thirtyRes.status).toBe(200);

    const expected7Since = new Date(FIXED_NOW.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const expected30Since = new Date(FIXED_NOW.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
    expect(store.calls).toEqual([
      { stationSlug: "corrientes", sinceIso: expected7Since },
      { stationSlug: "corrientes", sinceIso: expected7Since },
      { stationSlug: "corrientes", sinceIso: expected30Since },
    ]);
  });

  test("returns 200 with Cache-Control, Vary: Origin, CORS only for ALLOWED_ORIGINS, and ordered readings", async () => {
    // Arrange
    const readings: StoredPrefecturaReading[] = [
      {
        observed_at_art: "2026-11-10T12:00:00-03:00",
        height_m: 3.12,
        alert_level_m: 6.5,
        evacuation_level_m: 7.0,
      },
      {
        observed_at_art: "2026-11-11T12:00:00-03:00",
        height_m: 3.25,
        alert_level_m: 6.5,
        evacuation_level_m: 7.0,
      },
    ];
    const store = buildFakeHistoryStore(readings);
    const handler = createPrefecturaHistoryHandler({
      store,
      region: EXPECTED_REGION,
      now: () => FIXED_NOW,
    });

    // Act
    const allowedRes = await handler(
      buildHistoryRequest("station=corrientes&days=7", { origin: ALLOWED_ORIGINS[0] }),
    );
    const disallowedRes = await handler(
      buildHistoryRequest("station=corrientes&days=7", { origin: "https://evil.example" }),
    );

    // Assert
    expect(allowedRes.status).toBe(200);
    expect(allowedRes.headers.get("cache-control")).toBe(HISTORY_CACHE_CONTROL);
    expect(allowedRes.headers.get("vary")).toBe("Origin");
    expect(allowedRes.headers.get("access-control-allow-origin")).toBe(ALLOWED_ORIGINS[0]);

    expect(disallowedRes.status).toBe(200);
    expect(disallowedRes.headers.get("access-control-allow-origin")).toBeNull();

    const body = (await allowedRes.json()) as PrefecturaHistoryResponse;
    expect(body).toEqual({
      station: "corrientes",
      prefectura_id: "130",
      days: 7,
      source: SOURCE_ATTRIBUTION,
      readings,
    });
  });

  test("returns 500/503 no-store with CORS headers when PREFECTURA_DB_READ_URL is missing or DB errors, logging short reason without connection string", async () => {
    // Arrange
    const secretDbUrl = "postgres://reader:secret_reader_pw@ep-test.neon.tech/neondb";
    const logMissing = vi.fn();
    const missingEnvHandler = createPrefecturaHistoryHandler({
      env: {},
      region: EXPECTED_REGION,
      now: () => FIXED_NOW,
      logError: logMissing,
    });

    const failingStore: PrefecturaHistoryStore = {
      readStationHistory: vi.fn(async () => {
        throw new PrefecturaDbError(`db read error for ${secretDbUrl}`);
      }),
    };
    const logDbFail = vi.fn();
    const dbFailHandler = createPrefecturaHistoryHandler({
      store: failingStore,
      env: { PREFECTURA_DB_READ_URL: secretDbUrl },
      region: EXPECTED_REGION,
      now: () => FIXED_NOW,
      logError: logDbFail,
    });

    // Act
    const missingRes = await missingEnvHandler(
      buildHistoryRequest("station=corrientes", { origin: ALLOWED_ORIGINS[0] }),
    );
    const dbFailRes = await dbFailHandler(
      buildHistoryRequest("station=corrientes", { origin: ALLOWED_ORIGINS[0] }),
    );

    // Assert
    expect([500, 503]).toContain(missingRes.status);
    expect(missingRes.headers.get("cache-control")).toBe("no-store");
    expect(missingRes.headers.get("access-control-allow-origin")).toBe(ALLOWED_ORIGINS[0]);
    expect(logMissing).toHaveBeenCalledTimes(1);

    expect([500, 503]).toContain(dbFailRes.status);
    expect(dbFailRes.headers.get("cache-control")).toBe("no-store");
    expect(dbFailRes.headers.get("access-control-allow-origin")).toBe(ALLOWED_ORIGINS[0]);
    expect(logDbFail).toHaveBeenCalledTimes(1);
    const logged = JSON.stringify(logDbFail.mock.calls);
    expect(logged).not.toContain("secret_reader_pw");
    expect(logged).not.toContain(secretDbUrl);
  });
});
