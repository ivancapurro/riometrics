import { get, put } from "@vercel/blob";
import { afterEach, describe, expect, test, vi } from "vitest";
import * as telegramRoute from "../../api/cron/telegram.js";
import type { DailyReading } from "../ina/types.js";
import { buildHtmlDocument, buildPasoRowHtml } from "../test/builders.js";
import { createAfterLoadStore, createFailingSaveStore } from "../test/telegram-stores.js";
import type { FetchLike } from "../types.js";
import { createVercelBlobStateStore } from "./blob-state-store.js";
import { TELEGRAM_TIMEOUT_MS } from "./constants.js";
import { createTelegramCronHandler } from "./cron-handler.js";
import { TelegramSendError } from "./errors.js";
import { createMemoryStateStore } from "./memory-state-store.js";
import type { AlertStateStore, TelegramAlertState } from "./types.js";

vi.mock("@vercel/blob", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@vercel/blob")>();
  return {
    ...actual,
    get: vi.fn(),
    put: vi.fn(),
  };
});

const SECRET = "cron-secret";
const WRONG_SHORT_SECRET = "short";
const BOT_TOKEN = "999:telegram-bot-token";
const CHAT_ID = "-100123";
const PRIVATE_CHAT_ID = "private-owner-chat";
const ENABLED = "true";
const TELEGRAM_ENV_NAMES = [
  "TELEGRAM_PUBLIC_ENABLED",
  "TELEGRAM_PRIVATE_ENABLED",
  "TELEGRAM_BOT_TOKEN",
  "TELEGRAM_CHANNEL_ID",
  "TELEGRAM_PRIVATE_CHAT_ID",
];
const ENTRY_ALERT_READING: DailyReading = { calendarDate: "2026-10-28", centimeters: 660 };
const DIFFERENT_PREFECTURA_READING: DailyReading = { calendarDate: "2026-10-28", centimeters: 650 };
const FIXED_NOW = new Date("2026-10-28T17:00:00.000Z");
const JUST_BEFORE_TIMEOUT_MS = TELEGRAM_TIMEOUT_MS - 1;
const PREVIOUS_NORMAL_STATE: TelegramAlertState = {
  version: 1,
  latestReading: { calendarDate: "2026-10-27", centimeters: 640 },
  establishedTrend: null,
  pendingTrend: null,
  lastNotice: { kind: "state", calendarDate: "2026-10-27", centimeters: 640 },
  delivered: null,
};

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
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
    async save(input) {
      events.push("save");
      return await inner.save(input);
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

  test("writes state before posting to Telegram", async () => {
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
    expect(store.events).toEqual(["save", "send"]);
    expect(await response.json()).toEqual({ sent: 1 });
  });

  test("returns 502 without calling Telegram when Blob save fails and sends once on next cron", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const store = createFailingSaveStore({ initial: null, failOnCall: 1 });
    const sent: string[] = [];
    const handler = createTelegramCronHandler({
      cronSecret: SECRET,
      now: () => FIXED_NOW,
      store,
      fetchIna: async () => [reading("2026-10-28", 774)],
      send: async (text) => {
        sent.push(text);
      },
    });

    const first = await handler(cronRequest("GET", `Bearer ${SECRET}`));
    expect(first.status).toBe(502);
    expect(sent).toEqual([]);

    const second = await handler(cronRequest("GET", `Bearer ${SECRET}`));
    expect(second.status).toBe(200);
    expect(await second.json()).toEqual({ sent: 1 });
    expect(sent).toHaveLength(1);
  });

  test("returns 502, logs TelegramSendError, and does not resend after Telegram fails", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const store = recordingStore(null);
    let shouldFail = true;
    const handler = createTelegramCronHandler({
      cronSecret: SECRET,
      now: () => FIXED_NOW,
      store,
      fetchIna: async () => [reading("2026-10-28", 774)],
      send: async () => {
        store.events.push("send");
        if (shouldFail) {
          throw new TelegramSendError(500);
        }
      },
    });

    const first = await handler(cronRequest("GET", `Bearer ${SECRET}`));
    expect(first.status).toBe(502);
    expect(await first.json()).toEqual({ error: "Telegram send failed" });
    expect(spy).toHaveBeenCalledWith("TelegramSendError");
    expect(store.events).toEqual(["save", "send"]);

    shouldFail = false;
    const second = await handler(cronRequest("GET", `Bearer ${SECRET}`));
    expect(second.status).toBe(200);
    expect(await second.json()).toEqual({ sent: 0 });
    expect(store.events).toEqual(["save", "send"]);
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
      send: async () => undefined,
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

  test("returns 500 when Telegram config is missing even on a quiet day and does not touch the store", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const store: AlertStateStore = {
      load: vi.fn(async () => ({ state: null, version: null })),
      save: vi.fn(async () => "1"),
    };
    const fetchIna = vi.fn(async () => []);
    const handler = createTelegramCronHandler({
      cronSecret: SECRET,
      publicEnabled: ENABLED,
      botToken: "",
      chatId: CHAT_ID,
      store,
      fetchIna,
    });

    const response = await handler(cronRequest("GET", `Bearer ${SECRET}`));

    expect(response.status).toBe(500);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ error: "No se pudo completar el aviso." });
    expect(store.load).not.toHaveBeenCalled();
    expect(store.save).not.toHaveBeenCalled();
    expect(fetchIna).not.toHaveBeenCalled();
    expect(spy).toHaveBeenCalledWith("AlertConfigError");
  });

  test("returns 502 without leaking tokens when Blob get fails", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const blobToken = "vercel_blob_rw_secret_token";
    vi.mocked(get).mockRejectedValueOnce(new Error(`blob error ${blobToken} ${BOT_TOKEN}`));
    const handler = createTelegramCronHandler({
      cronSecret: SECRET,
      blobToken,
      publicEnabled: ENABLED,
      botToken: BOT_TOKEN,
      chatId: CHAT_ID,
    });

    const response = await handler(cronRequest("GET", `Bearer ${SECRET}`));
    const text = await response.text();

    expect(response.status).toBe(502);
    expect(text).not.toContain(blobToken);
    expect(text).not.toContain(BOT_TOKEN);
    expect(spy).toHaveBeenCalledWith("Error");
  });

  test("returns 401 for a wrong secret of a different length and does not throw", async () => {
    const store = recordingStore(null);
    const handler = createTelegramCronHandler({ cronSecret: SECRET, store });

    const response = await handler(cronRequest("GET", `Bearer ${WRONG_SHORT_SECRET}`));

    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(store.events).toEqual([]);
  });

  test("returns 401 when the cron secret is missing", async () => {
    const store = recordingStore(null);
    const handler = createTelegramCronHandler({ cronSecret: "", store });

    const response = await handler(cronRequest("GET", `Bearer ${SECRET}`));

    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(store.events).toEqual([]);
  });

  test("replaces a corrupt stored state with a new baseline without posting to the channel", async () => {
    vi.mocked(get).mockResolvedValue(storedBlob("{not-json"));
    vi.mocked(put).mockResolvedValue({
      pathname: "telegram/alert-state.json",
      etag: "etag-2",
    } as Awaited<ReturnType<typeof put>>);
    const sent: string[] = [];
    const handler = createTelegramCronHandler({
      cronSecret: SECRET,
      now: () => FIXED_NOW,
      store: createVercelBlobStateStore("blob-token"),
      fetchIna: async () => [reading("2026-10-28", 774)],
      send: async (text) => {
        sent.push(text);
      },
    });

    const response = await handler(cronRequest("GET", `Bearer ${SECRET}`));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ sent: 0 });
    expect(sent).toEqual([]);
    expect(put).toHaveBeenCalledWith(
      "telegram/alert-state.json",
      expect.stringContaining('"centimeters":774'),
      expect.objectContaining({ allowOverwrite: true, ifMatch: "etag" }),
    );
  });

  test("sends only one message when the same reading is fetched on two cron runs", async () => {
    const store = createMemoryStateStore(null);
    const sent: string[] = [];
    const handler = createTelegramCronHandler({
      cronSecret: SECRET,
      now: () => FIXED_NOW,
      store,
      fetchIna: async () => [reading("2026-10-28", 774)],
      send: async (text) => {
        sent.push(text);
      },
    });

    const first = await handler(cronRequest("GET", `Bearer ${SECRET}`));
    const second = await handler(cronRequest("GET", `Bearer ${SECRET}`));

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(await first.json()).toEqual({ sent: 1 });
    expect(await second.json()).toEqual({ sent: 0 });
    expect(sent).toHaveLength(1);
  });

  test("returns 200 with sent 0 and does not send when another run updates state before save", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const inner = createMemoryStateStore(PREVIOUS_NORMAL_STATE);
    const readings = [reading("2026-10-28", 650)];
    const winnerSent: string[] = [];
    const loserSent: string[] = [];
    const winner = createTelegramCronHandler({
      cronSecret: SECRET,
      now: () => FIXED_NOW,
      store: inner,
      fetchIna: async () => readings,
      send: async (text) => {
        winnerSent.push(text);
      },
    });
    let winnerStatus: number | null = null;
    const loser = createTelegramCronHandler({
      cronSecret: SECRET,
      now: () => FIXED_NOW,
      store: createAfterLoadStore(inner, async () => {
        const winnerResponse = await winner(cronRequest("GET", `Bearer ${SECRET}`));
        winnerStatus = winnerResponse.status;
      }),
      fetchIna: async () => readings,
      send: async (text) => {
        loserSent.push(text);
      },
    });

    const response = await loser(cronRequest("GET", `Bearer ${SECRET}`));

    expect(winnerStatus).toBe(200);
    expect(winnerSent).toHaveLength(1);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ sent: 0 });
    expect(loserSent).toEqual([]);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(errorSpy).not.toHaveBeenCalled();
  });

  test("does not abort a hanging Telegram fetch at 9999 ms and fails with 502 at 10000 ms after persisting state", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
    const timeoutSpy = vi.spyOn(AbortSignal, "timeout").mockImplementation((ms: number) => {
      const controller = new AbortController();
      setTimeout(() => {
        controller.abort();
      }, ms);
      return controller.signal;
    });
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
      publicEnabled: ENABLED,
      botToken: BOT_TOKEN,
      chatId: CHAT_ID,
      fetchIna: async () => [reading("2026-10-28", 774)],
      fetch: hangingFetch,
    });

    try {
      const pending = handler(cronRequest("GET", `Bearer ${SECRET}`));
      for (let tick = 0; tick < 20; tick += 1) {
        await Promise.resolve();
      }

      expect(timeoutSpy).toHaveBeenCalledWith(TELEGRAM_TIMEOUT_MS);
      await vi.advanceTimersByTimeAsync(JUST_BEFORE_TIMEOUT_MS);
      expect(aborted).toBe(false);
      expect(store.events).toEqual(["save"]);

      await vi.advanceTimersByTimeAsync(1);
      const response = await pending;

      expect(aborted).toBe(true);
      expect(response.status).toBe(502);
      expect(store.events).toEqual(["save"]);
    } finally {
      timeoutSpy.mockRestore();
      vi.useRealTimers();
    }
  });

  test("exports only GET", () => {
    expect(typeof telegramRoute.GET).toBe("function");
    expect("POST" in telegramRoute).toBe(false);
    expect("PUT" in telegramRoute).toBe(false);
    expect("DELETE" in telegramRoute).toBe(false);
    expect("OPTIONS" in telegramRoute).toBe(false);
    expect("default" in telegramRoute).toBe(false);
  });

  test("sends private discrepancy message on > 2 cm difference and isolates public channel", async () => {
    // Arrange
    const store = createMemoryStateStore(null);
    const publicSent: string[] = [];
    const privateSent: string[] = [];
    const handler = createTelegramCronHandler({
      cronSecret: SECRET,
      now: () => FIXED_NOW,
      store,
      fetchIna: async () => [reading("2026-10-28", 774)],
      fetchPrefectura: async () => reading("2026-10-28", 771),
      send: async (text) => {
        publicSent.push(text);
      },
      sendPrivate: async (text) => {
        privateSent.push(text);
      },
    });

    // Act
    const response = await handler(cronRequest("GET", `Bearer ${SECRET}`));

    // Assert
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ sent: 1 });
    expect(privateSent).toEqual([
      "riometrics, control interno: el 28/10 el INA dice 7,74 m y Prefectura 7,71 m (diferencia 3 cm). Revisá antes de confiar en el aviso público.",
    ]);
    expect(publicSent).toHaveLength(1);
    expect(publicSent[0]).not.toContain("riometrics, control interno:");
  });

  test("does not send private alert when difference is 2 cm, dates differ, or readings are missing", async () => {
    // Arrange
    const scenarios = [
      {
        ina: [reading("2026-10-28", 774)],
        prefectura: reading("2026-10-28", 772),
      },
      {
        ina: [reading("2026-10-28", 774)],
        prefectura: reading("2026-10-27", 771),
      },
      {
        ina: [],
        prefectura: reading("2026-10-28", 771),
      },
      {
        ina: [reading("2026-10-28", 774)],
        prefectura: null,
      },
    ];

    for (const scenario of scenarios) {
      const privateSent: string[] = [];
      const handler = createTelegramCronHandler({
        cronSecret: SECRET,
        now: () => FIXED_NOW,
        store: createMemoryStateStore(PREVIOUS_NORMAL_STATE),
        fetchIna: async () => scenario.ina,
        fetchPrefectura: async () => scenario.prefectura,
        send: async () => undefined,
        sendPrivate: async (text) => {
          privateSent.push(text);
        },
      });

      // Act
      const response = await handler(cronRequest("GET", `Bearer ${SECRET}`));

      // Assert
      expect(response.status).toBe(200);
      expect(privateSent).toEqual([]);
    }
  });

  test("returns 200 and delivers public alerts when Prefectura fetch fails", async () => {
    // Arrange
    const store = createMemoryStateStore(null);
    const publicSent: string[] = [];
    const privateSent: string[] = [];
    const handler = createTelegramCronHandler({
      cronSecret: SECRET,
      now: () => FIXED_NOW,
      store,
      fetchIna: async () => [reading("2026-10-28", 774)],
      fetchPrefectura: async () => {
        throw new Error("Prefectura timeout");
      },
      send: async (text) => {
        publicSent.push(text);
      },
      sendPrivate: async (text) => {
        privateSent.push(text);
      },
    });

    // Act
    const response = await handler(cronRequest("GET", `Bearer ${SECRET}`));

    // Assert
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ sent: 1 });
    expect(publicSent).toHaveLength(1);
    expect(privateSent).toEqual([]);
  });

  test("is idempotent on the same date and notifies again on the next day", async () => {
    // Arrange
    const store = createMemoryStateStore(null);
    const privateSent: string[] = [];
    let currentDate = "2026-10-28";
    let inaReadings = [reading("2026-10-28", 774)];
    let prefecturaReading = reading("2026-10-28", 771);
    const handler = createTelegramCronHandler({
      cronSecret: SECRET,
      now: () => new Date(`${currentDate}T17:00:00.000Z`),
      store,
      fetchIna: async () => inaReadings,
      fetchPrefectura: async () => prefecturaReading,
      send: async () => undefined,
      sendPrivate: async (text) => {
        privateSent.push(text);
      },
    });

    // Act
    await handler(cronRequest("GET", `Bearer ${SECRET}`));
    await handler(cronRequest("GET", `Bearer ${SECRET}`));
    currentDate = "2026-10-29";
    inaReadings = [reading("2026-10-28", 774), reading("2026-10-29", 775)];
    prefecturaReading = reading("2026-10-29", 771);
    await handler(cronRequest("GET", `Bearer ${SECRET}`));

    // Assert
    expect(privateSent).toHaveLength(2);
    expect(privateSent[0]).toContain("el 28/10");
    expect(privateSent[1]).toContain("el 29/10");
  });

  test("fetches Prefectura HTML, parses integer centimeters without float drift, and routes private message to privateChatId", async () => {
    // Arrange
    const store = createMemoryStateStore(PREVIOUS_NORMAL_STATE);
    const telegramPayloads: Array<{ chat_id: string; text: string }> = [];
    const prefecturaHtml = buildHtmlDocument(
      buildPasoRowHtml({ height: "1.07", dateTime: "<b>28/OCT/26 - 0600</b>" }),
    );
    const fetchMock: FetchLike = async (url, init) => {
      if (String(url).includes("prefecturanaval.gob.ar")) {
        return new Response(prefecturaHtml, { status: 200 });
      }
      const parsed = JSON.parse(String(init?.body)) as { chat_id: string; text: string };
      telegramPayloads.push(parsed);
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };
    const handler = createTelegramCronHandler({
      cronSecret: SECRET,
      publicEnabled: ENABLED,
      privateEnabled: ENABLED,
      botToken: BOT_TOKEN,
      chatId: CHAT_ID,
      privateChatId: PRIVATE_CHAT_ID,
      now: () => FIXED_NOW,
      store,
      fetchIna: async () => [reading("2026-10-27", 640), reading("2026-10-28", 110)],
      fetch: fetchMock,
    });

    // Act
    const response = await handler(cronRequest("GET", `Bearer ${SECRET}`));

    // Assert
    expect(response.status).toBe(200);
    const privatePayloads = telegramPayloads.filter((item) => item.chat_id === PRIVATE_CHAT_ID);
    const publicPayloads = telegramPayloads.filter((item) => item.chat_id === CHAT_ID);
    expect(privatePayloads).toEqual([
      {
        chat_id: PRIVATE_CHAT_ID,
        text: "riometrics, control interno: el 28/10 el INA dice 1,10 m y Prefectura 1,07 m (diferencia 3 cm). Revisá antes de confiar en el aviso público.",
      },
    ]);
    expect(
      publicPayloads.every((item) => !item.text.includes("riometrics, control interno:")),
    ).toBe(true);
  });

  test("returns 500 without touching the store when privateChatId is configured without botToken", async () => {
    // Arrange
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const store = recordingStore(null);
    const handler = createTelegramCronHandler({
      cronSecret: SECRET,
      privateEnabled: ENABLED,
      botToken: "",
      privateChatId: PRIVATE_CHAT_ID,
      send: async () => undefined,
      store,
      fetchIna: async () => [],
    });

    // Act
    const response = await handler(cronRequest("GET", `Bearer ${SECRET}`));

    // Assert
    expect(response.status).toBe(500);
    expect(store.events).toEqual([]);
    expect(spy).toHaveBeenCalledWith("AlertConfigError");
  });
});

describe("Telegram notice switches", () => {
  test.each([
    { name: "missing", value: undefined },
    { name: "empty", value: "" },
    { name: "false", value: "false" },
    { name: "TRUE", value: "TRUE" },
  ])(
    "a $name public switch posts nothing, needs no Telegram variables and still saves the reading",
    async ({ value }) => {
      // Arrange
      clearTelegramEnv();
      const store = createMemoryStateStore(PREVIOUS_NORMAL_STATE);
      const telegram = recordingTelegram();
      const handler = createTelegramCronHandler({
        cronSecret: SECRET,
        publicEnabled: value,
        now: () => FIXED_NOW,
        store,
        fetchIna: async () => [reading("2026-10-27", 640), ENTRY_ALERT_READING],
        fetch: telegram.fetch,
      });

      // Act
      const response = await handler(cronRequest("GET", `Bearer ${SECRET}`));

      // Assert
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ sent: 0 });
      expect(telegram.chatIds).toEqual([]);
      expect(store.read()?.latestReading).toEqual(ENTRY_ALERT_READING);
    },
  );

  test("reads both switches from the environment", async () => {
    // Arrange
    clearTelegramEnv();
    vi.stubEnv("TELEGRAM_PUBLIC_ENABLED", ENABLED);
    vi.stubEnv("TELEGRAM_PRIVATE_ENABLED", ENABLED);
    vi.stubEnv("TELEGRAM_BOT_TOKEN", BOT_TOKEN);
    vi.stubEnv("TELEGRAM_CHANNEL_ID", CHAT_ID);
    vi.stubEnv("TELEGRAM_PRIVATE_CHAT_ID", PRIVATE_CHAT_ID);
    const telegram = recordingTelegram();
    const handler = createTelegramCronHandler({
      cronSecret: SECRET,
      now: () => FIXED_NOW,
      store: createMemoryStateStore(PREVIOUS_NORMAL_STATE),
      fetchIna: async () => [reading("2026-10-27", 640), ENTRY_ALERT_READING],
      fetchPrefectura: async () => DIFFERENT_PREFECTURA_READING,
      fetch: telegram.fetch,
    });

    // Act
    const response = await handler(cronRequest("GET", `Bearer ${SECRET}`));

    // Assert
    expect(await response.json()).toEqual({ sent: 1 });
    expect(telegram.chatIds).toEqual([CHAT_ID, PRIVATE_CHAT_ID]);
  });

  test.each([
    { name: "public", publicEnabled: ENABLED, privateEnabled: "", chatIds: [CHAT_ID] },
    { name: "private", publicEnabled: "", privateEnabled: ENABLED, chatIds: [PRIVATE_CHAT_ID] },
  ])("only the $name notice goes out when only its switch is on", async (switches) => {
    // Arrange
    const telegram = recordingTelegram();
    const handler = createTelegramCronHandler({
      cronSecret: SECRET,
      publicEnabled: switches.publicEnabled,
      privateEnabled: switches.privateEnabled,
      botToken: BOT_TOKEN,
      chatId: CHAT_ID,
      privateChatId: PRIVATE_CHAT_ID,
      now: () => FIXED_NOW,
      store: createMemoryStateStore(PREVIOUS_NORMAL_STATE),
      fetchIna: async () => [reading("2026-10-27", 640), ENTRY_ALERT_READING],
      fetchPrefectura: async () => DIFFERENT_PREFECTURA_READING,
      fetch: telegram.fetch,
    });

    // Act
    const response = await handler(cronRequest("GET", `Bearer ${SECRET}`));

    // Assert
    expect(response.status).toBe(200);
    expect(telegram.chatIds).toEqual(switches.chatIds);
  });
});

function clearTelegramEnv(): void {
  for (const name of TELEGRAM_ENV_NAMES) {
    vi.stubEnv(name, undefined);
  }
}

function recordingTelegram(): { fetch: FetchLike; chatIds: string[] } {
  const chatIds: string[] = [];
  return {
    chatIds,
    fetch: async (_url, init) => {
      const payload = JSON.parse(String(init?.body)) as { chat_id: string };
      chatIds.push(payload.chat_id);
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    },
  };
}

function storedBlob(text: string): NonNullable<Awaited<ReturnType<typeof get>>> {
  const stream = new Response(text).body;
  if (stream === null) {
    throw new Error("missing stream");
  }
  return {
    statusCode: 200,
    stream,
    headers: new Headers(),
    blob: {
      url: "https://example.blob.vercel-storage.com/telegram/alert-state.json",
      downloadUrl: "https://example.blob.vercel-storage.com/telegram/alert-state.json",
      pathname: "telegram/alert-state.json",
      contentType: "application/json",
      contentDisposition: "",
      cacheControl: "",
      size: text.length,
      uploadedAt: new Date("2026-10-28T17:00:00.000Z"),
      etag: "etag",
    },
  };
}
