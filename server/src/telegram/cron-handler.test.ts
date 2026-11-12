import { afterEach, describe, expect, test, vi } from "vitest";
import * as telegramRoute from "../../api/cron/telegram.js";
import type { DailyReading } from "../ina/types.js";
import type { FetchLike } from "../types.js";
import { TELEGRAM_TIMEOUT_MS } from "./constants.js";
import { createTelegramCronHandler } from "./cron-handler.js";
import { TelegramSendError } from "./errors.js";
import { createMemoryStateStore } from "./memory-state-store.js";
import type { AlertStateStore, TelegramAlertState } from "./types.js";

const SECRET = "cron-secret";
const FIXED_NOW = new Date("2026-10-28T17:00:00.000Z");
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function cronRequest(method: string, authorization?: string): Request {
  const headers = new Headers();
  if (authorization !== undefined) {
    headers.set("authorization", authorization);
  }
  return new Request("https://server.local/api/cron/telegram", { method, headers });
}

function reading(calendarDate: string, centimeters: number): DailyReading {
  return { calendarDate, centimeters };
}

function recordingStore(
  initial: TelegramAlertState | null,
): AlertStateStore & { events: string[] } {
  const inner = createMemoryStateStore(initial);
  const events: string[] = [];
  return {
    events,
    async load(signal) {
      return await inner.load(signal);
    },
    async save(state, signal) {
      events.push("save");
      await inner.save(state, signal);
    },
  };
}

describe("GET /api/cron/telegram", () => {
  test("returns 401 without the bearer secret and does not store", async () => {
    const store = recordingStore(null);
    const handler = createTelegramCronHandler({ cronSecret: SECRET, store });

    const response = await handler(cronRequest("GET"));

    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(store.events).toEqual([]);
  });

  test("returns 405 for other methods and does not cache", async () => {
    const handler = createTelegramCronHandler({ cronSecret: SECRET });

    const response = await handler(cronRequest("POST", `Bearer ${SECRET}`));

    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("GET");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  test("posts to Telegram before writing state", async () => {
    const store = recordingStore(null);
    const handler = createTelegramCronHandler({
      cronSecret: SECRET,
      now: () => FIXED_NOW,
      store,
      fetchIna: async () => [reading("2026-10-28", 774)],
      send: async () => {
        store.events.push("send");
      },
    });

    const response = await handler(cronRequest("GET", `Bearer ${SECRET}`));

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(store.events).toEqual(["send", "save"]);
    expect(await response.json()).toEqual({ sent: 1 });
  });

  test("returns 502 and writes nothing when Telegram fails", async () => {
    const store = recordingStore(null);
    const handler = createTelegramCronHandler({
      cronSecret: SECRET,
      now: () => FIXED_NOW,
      store,
      fetchIna: async () => [reading("2026-10-28", 774)],
      send: async () => {
        store.events.push("send");
        throw new TelegramSendError(500);
      },
    });

    const response = await handler(cronRequest("GET", `Bearer ${SECRET}`));
    const body = await response.json();

    expect(response.status).toBe(502);
    expect(body).toEqual({ error: "Telegram send failed" });
    expect(store.events).toEqual(["send"]);
  });

  test("does not write when the reading was already handled", async () => {
    const first = createMemoryStateStore(null);
    const seed = createTelegramCronHandler({
      cronSecret: SECRET,
      now: () => FIXED_NOW,
      store: first,
      fetchIna: async () => [reading("2026-10-28", 774)],
      send: async () => undefined,
    });
    await seed(cronRequest("GET", `Bearer ${SECRET}`));
    const saved = first.read();
    const store = recordingStore(saved);
    const handler = createTelegramCronHandler({
      cronSecret: SECRET,
      now: () => FIXED_NOW,
      store,
      fetchIna: async () => [reading("2026-10-28", 774)],
      send: async () => {
        store.events.push("send");
      },
    });

    const response = await handler(cronRequest("GET", `Bearer ${SECRET}`));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ sent: 0 });
    expect(store.events).toEqual([]);
  });

  test("returns 502 and writes nothing when INA fails", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const store = recordingStore(null);
    const handler = createTelegramCronHandler({
      cronSecret: SECRET,
      store,
      fetchIna: async () => {
        throw new Error("https://api.telegram.org/bot999:telegram-bot-token/sendMessage");
      },
    });

    const response = await handler(cronRequest("GET", `Bearer ${SECRET}`));

    expect(response.status).toBe(502);
    expect(store.events).toEqual([]);
    expect(spy).toHaveBeenCalledWith("Error");
    const logged = JSON.stringify(spy.mock.calls);
    expect(logged).not.toContain("api.telegram.org");
    expect(logged).not.toContain("telegram-bot-token");
  });

  test("returns 500 when the blob token is not configured", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const handler = createTelegramCronHandler({ cronSecret: SECRET, blobToken: "" });

    const response = await handler(cronRequest("GET", `Bearer ${SECRET}`));

    expect(response.status).toBe(500);
    expect(spy).toHaveBeenCalledWith("AlertConfigError");
  });

  test("aborts a hanging Telegram fetch, returns 5xx, and writes no state", async () => {
    vi.spyOn(AbortSignal, "timeout").mockImplementation((ms: number) => {
      const controller = new AbortController();
      setTimeout(() => {
        controller.abort();
      }, ms);
      return controller.signal;
    });
    vi.useFakeTimers();
    const store = recordingStore(null);
    let aborted = false;
    const hangingFetch: FetchLike = (_input, init) =>
      new Promise((_resolve, reject) => {
        const signal = init?.signal;
        if (signal === undefined || signal === null) {
          reject(new Error("missing signal"));
          return;
        }
        signal.addEventListener(
          "abort",
          () => {
            aborted = true;
            reject(new Error("aborted"));
          },
          { once: true },
        );
      });
    const handler = createTelegramCronHandler({
      cronSecret: SECRET,
      now: () => FIXED_NOW,
      store,
      botToken: "999:telegram-bot-token",
      chatId: "-100123",
      fetchIna: async () => [reading("2026-10-28", 774)],
      fetch: hangingFetch,
    });

    const pending = handler(cronRequest("GET", `Bearer ${SECRET}`));
    await vi.advanceTimersByTimeAsync(TELEGRAM_TIMEOUT_MS);
    const response = await pending;

    expect(aborted).toBe(true);
    expect(response.status).toBe(502);
    expect(store.events).toEqual([]);
  });

  test("exports only GET", () => {
    expect(typeof telegramRoute.GET).toBe("function");
    expect("POST" in telegramRoute).toBe(false);
    expect("PUT" in telegramRoute).toBe(false);
    expect("DELETE" in telegramRoute).toBe(false);
    expect("OPTIONS" in telegramRoute).toBe(false);
    expect("default" in telegramRoute).toBe(false);
  });
});
