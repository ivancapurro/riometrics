import { describe, expect, test } from "vitest";
import { decideAlerts } from "./decide-alerts.js";
import { TelegramSendError } from "./errors.js";
import { createMemoryStateStore } from "./memory-state-store.js";
import {
  type AlertDelivery,
  deliverAlerts,
  readingMarkerAt,
  runTelegramAlerts,
} from "./run-telegram-alerts.js";
import type { DailyReading, TelegramAlertState } from "./types.js";

const SIGNAL = new AbortController().signal;
const NOW = new Date("2026-10-28T17:00:00.000Z");
const READING: DailyReading = { calendarDate: "2026-10-28", centimeters: 650 };

const PREVIOUS: TelegramAlertState = {
  version: 1,
  latestReading: { calendarDate: "2026-10-27", centimeters: 640 },
  establishedTrend: null,
  pendingTrend: null,
  lastNotice: { kind: "state", calendarDate: "2026-10-27", centimeters: 640 },
  delivered: null,
};

const NEXT: TelegramAlertState = {
  ...PREVIOUS,
  latestReading: READING,
  lastNotice: { kind: "entry-alert", calendarDate: READING.calendarDate, centimeters: 650 },
};

const BATCH: readonly AlertDelivery[] = [
  { key: "correction", text: "one" },
  { key: "entry-alert", text: "two" },
  { key: "trend", text: "three" },
];

describe("deliverAlerts", () => {
  test("retries only the messages after the one that failed", async () => {
    const store = createMemoryStateStore(PREVIOUS);
    const first: string[] = [];
    await expect(
      deliverAlerts({
        messages: BATCH,
        previous: PREVIOUS,
        next: NEXT,
        reading: READING,
        signal: SIGNAL,
        store,
        send: async (text) => {
          first.push(text);
          if (text === "two") {
            throw new TelegramSendError(500);
          }
        },
      }),
    ).rejects.toBeInstanceOf(TelegramSendError);

    const second: string[] = [];
    const saved = store.read();
    await deliverAlerts({
      messages: BATCH,
      previous: saved,
      next: NEXT,
      reading: READING,
      signal: SIGNAL,
      store,
      send: async (text) => {
        second.push(text);
      },
    });

    expect(first).toEqual(["one", "two"]);
    expect(second).toEqual(["two", "three"]);
  });

  test("stops when the marker put fails after the first send", async () => {
    const sent: string[] = [];
    const store = {
      async load() {
        return PREVIOUS;
      },
      async save() {
        throw new Error("blob put failed");
      },
    };

    await expect(
      deliverAlerts({
        messages: BATCH,
        previous: PREVIOUS,
        next: NEXT,
        reading: READING,
        signal: SIGNAL,
        store,
        send: async (text) => {
          sent.push(text);
        },
      }),
    ).rejects.toThrow("blob put failed");

    expect(sent).toEqual(["one"]);
  });
});

describe("runTelegramAlerts", () => {
  test("a full run stores the same decision as a single save", async () => {
    const readings: DailyReading[] = [{ calendarDate: "2026-10-28", centimeters: 774 }];
    const decision = decideAlerts({ previous: null, readings, today: "2026-10-28" });
    const store = createMemoryStateStore(null);
    const sent: string[] = [];

    await runTelegramAlerts({
      store,
      fetchIna: async () => readings,
      send: async (text) => {
        sent.push(text);
      },
      now: () => NOW,
      signal: SIGNAL,
    });

    const saved = store.read();
    expect(sent).toEqual([...decision.messages]);
    expect(saved?.latestReading).toEqual(decision.next?.latestReading);
    expect(saved?.establishedTrend).toEqual(decision.next?.establishedTrend);
    expect(saved?.pendingTrend).toEqual(decision.next?.pendingTrend);
    expect(saved?.lastNotice).toEqual(decision.next?.lastNotice);
    expect(saved?.delivered).toEqual({
      readingAt: readingMarkerAt(readings[0] ?? READING),
      keys: [...decision.messageKeys],
    });
  });
});
