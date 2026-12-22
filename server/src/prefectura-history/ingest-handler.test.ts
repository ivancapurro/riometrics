import { describe, expect, test, vi } from "vitest";
import { EXPECTED_REGION } from "../constants.js";
import { PrefecturaDbError } from "../errors.js";
import { loadPrefecturaAlturasFixture } from "../test/builders.js";
import type { FetchLike } from "../types.js";
import { createPrefecturaIngestHandler } from "./ingest-handler.js";
import type { PrefecturaIngestRow, PrefecturaIngestStore } from "./types.js";

const FIXTURE_NOW = new Date("2026-11-11T15:00:00.000Z");

function buildIngestRequest(
  method = "POST",
  headers: Record<string, string> = { "ce-type": "com.vercel.schedule.v1beta" },
): Request {
  return new Request("https://server.local/api/prefectura/ingest", { method, headers });
}

function buildOkFetch(html: string): FetchLike {
  return async () =>
    new Response(html, {
      status: 200,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
}

describe("createPrefecturaIngestHandler", () => {
  test("rejects a POST that is not a schedule run without fetching or writing", async () => {
    // Arrange
    const fetchSpy = vi.fn(buildOkFetch(loadPrefecturaAlturasFixture()));
    const store: PrefecturaIngestStore = { saveAndPrune: vi.fn() };
    const logged: string[] = [];
    const handler = createPrefecturaIngestHandler({
      fetch: fetchSpy,
      store,
      region: EXPECTED_REGION,
      now: () => FIXTURE_NOW,
      logError: (_tag, reason) => {
        logged.push(reason);
      },
    });

    // Act
    const response = await handler(buildIngestRequest("POST", {}));

    // Assert
    expect(response.status).toBe(400);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(store.saveAndPrune).not.toHaveBeenCalled();
    expect(logged).toEqual(["not_a_schedule_run"]);
  });

  test("fetches HTML, parses, calls store.saveAndPrune once with rows and AbortSignal, and returns 200 no-store", async () => {
    // Arrange
    const html = loadPrefecturaAlturasFixture();
    let capturedRows: readonly PrefecturaIngestRow[] = [];
    let capturedSignal: AbortSignal | undefined;
    const store: PrefecturaIngestStore = {
      saveAndPrune: vi.fn(async (rows, signal) => {
        capturedRows = rows;
        capturedSignal = signal;
        return { insertedCount: rows.length };
      }),
    };
    const handler = createPrefecturaIngestHandler({
      fetch: buildOkFetch(html),
      store,
      region: EXPECTED_REGION,
      now: () => FIXTURE_NOW,
    });

    // Act
    const response = await handler(buildIngestRequest());

    // Assert
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(store.saveAndPrune).toHaveBeenCalledTimes(1);
    expect(capturedRows.length).toBeGreaterThan(0);
    expect(capturedSignal).toBeInstanceOf(AbortSignal);
  });

  test("fails closed on fetch error, timeout, bad HTML, or 0 valid stations without calling saveAndPrune and logs only short reason", async () => {
    // Arrange
    const secretDbUrl = "postgres://user:supersecret@ep-test.neon.tech/neondb";
    const badHtml = "<html><body>bad</body></html>";
    const cases: Array<{ label: string; fetch: FetchLike }> = [
      {
        label: "fetch network error",
        fetch: async () => {
          throw new TypeError(`network failed connecting`);
        },
      },
      {
        label: "timeout",
        fetch: async (_url, init) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => {
              reject(new DOMException("Aborted", "AbortError"));
            });
          }),
      },
      {
        label: "bad HTML",
        fetch: buildOkFetch(badHtml),
      },
    ];

    for (const item of cases) {
      const store: PrefecturaIngestStore = {
        saveAndPrune: vi.fn(async () => ({ insertedCount: 0 })),
      };
      const logError = vi.fn();
      const handler = createPrefecturaIngestHandler({
        fetch: item.fetch,
        store,
        env: { PREFECTURA_DB_WRITE_URL: secretDbUrl },
        region: EXPECTED_REGION,
        now: () => FIXTURE_NOW,
        timeoutMs: 10,
        logError,
      });

      // Act
      const response = await handler(buildIngestRequest());
      const bodyText = await response.text();

      // Assert
      expect(response.status, item.label).toBe(502);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(store.saveAndPrune).not.toHaveBeenCalled();
      expect(logError).toHaveBeenCalledTimes(1);
      const logged = JSON.stringify(logError.mock.calls);
      expect(logged).not.toContain(secretDbUrl);
      expect(logged).not.toContain(badHtml);
      expect(bodyText).not.toContain(secretDbUrl);
    }
  });

  test("returns 500 no-store when PREFECTURA_DB_WRITE_URL is missing or DB fails, logging short reason without connection string", async () => {
    // Arrange
    const html = loadPrefecturaAlturasFixture();
    const secretDbUrl = "postgres://ingest:secret_pw@ep-test.neon.tech/neondb";
    const logMissing = vi.fn();
    const missingEnvHandler = createPrefecturaIngestHandler({
      fetch: buildOkFetch(html),
      env: {},
      region: EXPECTED_REGION,
      now: () => FIXTURE_NOW,
      logError: logMissing,
    });

    const failingStore: PrefecturaIngestStore = {
      saveAndPrune: vi.fn(async () => {
        throw new PrefecturaDbError(`connection failed for ${secretDbUrl}`);
      }),
    };
    const logDbFail = vi.fn();
    const failingDbHandler = createPrefecturaIngestHandler({
      fetch: buildOkFetch(html),
      store: failingStore,
      env: { PREFECTURA_DB_WRITE_URL: secretDbUrl },
      region: EXPECTED_REGION,
      now: () => FIXTURE_NOW,
      logError: logDbFail,
    });

    // Act
    const missingRes = await missingEnvHandler(buildIngestRequest());
    const dbFailRes = await failingDbHandler(buildIngestRequest());

    // Assert
    expect(missingRes.status).toBe(500);
    expect(missingRes.headers.get("cache-control")).toBe("no-store");
    expect(logMissing).toHaveBeenCalledTimes(1);

    expect(dbFailRes.status).toBe(500);
    expect(dbFailRes.headers.get("cache-control")).toBe("no-store");
    expect(logDbFail).toHaveBeenCalledTimes(1);
    const logged = JSON.stringify(logDbFail.mock.calls);
    expect(logged).not.toContain("secret_pw");
    expect(logged).not.toContain(secretDbUrl);
  });

  test("rejects non-gru1 region with 502 without calling fetch or DB", async () => {
    // Arrange
    const fetch = vi.fn(buildOkFetch(loadPrefecturaAlturasFixture()));
    const store: PrefecturaIngestStore = {
      saveAndPrune: vi.fn(async () => ({ insertedCount: 0 })),
    };
    const handler = createPrefecturaIngestHandler({
      fetch,
      store,
      region: "iad1",
      now: () => FIXTURE_NOW,
    });

    // Act
    const response = await handler(buildIngestRequest());

    // Assert
    expect(response.status).toBe(502);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(fetch).not.toHaveBeenCalled();
    expect(store.saveAndPrune).not.toHaveBeenCalled();
  });
});
