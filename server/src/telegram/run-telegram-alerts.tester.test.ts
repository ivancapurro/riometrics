import { describe, expect, test } from "vitest";
import { TelegramSendError } from "./errors.js";
import { createMemoryStateStore, type MemoryStateStore } from "./memory-state-store.js";
import { readingMarkerAt, runTelegramAlerts } from "./run-telegram-alerts.js";
import type { DailyReading, TelegramAlertState } from "./types.js";

const SIGNAL = new AbortController().signal;
const CORRECTION_PREFIX = "Corrección:";

const PREVIOUS: TelegramAlertState = {
  version: 1,
  latestReading: { calendarDate: "2026-10-27", centimeters: 640 },
  establishedTrend: null,
  pendingTrend: null,
  lastNotice: { kind: "state", calendarDate: "2026-10-27", centimeters: 640 },
  delivered: null,
};

async function run(
  store: MemoryStateStore,
  readings: readonly DailyReading[],
  now: Date,
  send: (text: string) => Promise<void>,
): Promise<number> {
  const result = await runTelegramAlerts({
    store,
    fetchIna: async () => readings,
    send,
    now: () => now,
    signal: SIGNAL,
  });
  return result.sent;
}

describe("tester: at-most-once Telegram delivery (#101)", () => {
  test("first run with no saved state sends one message, persists the mark before sending, and a rerun sends nothing", async () => {
    const store = createMemoryStateStore(null);
    const readings: DailyReading[] = [{ calendarDate: "2026-10-28", centimeters: 640 }];
    const seenAtSend: (TelegramAlertState | null)[] = [];
    const sent: string[] = [];
    const now = new Date("2026-10-28T17:00:00.000Z");
    expect(
      await run(store, readings, now, async (text) => {
        seenAtSend.push(store.read());
        sent.push(text);
      }),
    ).toBe(1);
    expect(sent).toHaveLength(1);
    expect(seenAtSend[0]?.delivered).toEqual({
      readingAt: readingMarkerAt(readings[0] as DailyReading),
      keys: ["state"],
    });
    expect(await run(store, readings, now, async (text) => void sent.push(text))).toBe(0);
    expect(sent).toHaveLength(1);
  });

  test("first run whose Telegram send fails keeps the mark and does not resend (deliberate at-most-once)", async () => {
    const store = createMemoryStateStore(null);
    const readings: DailyReading[] = [{ calendarDate: "2026-10-28", centimeters: 640 }];
    const now = new Date("2026-10-28T17:00:00.000Z");
    await expect(
      run(store, readings, now, async () => {
        throw new TelegramSendError(500);
      }),
    ).rejects.toBeInstanceOf(TelegramSendError);
    expect(store.read()?.delivered?.keys).toEqual(["state"]);
    const sent: string[] = [];
    expect(await run(store, readings, now, async (text) => void sent.push(text))).toBe(0);
    expect(sent).toEqual([]);
  });

  test("day change across ART and UTC midnight: no duplicate for the same reading and no missed alert for the new day", async () => {
    const store = createMemoryStateStore(PREVIOUS);
    const day27: DailyReading[] = [{ calendarDate: "2026-10-27", centimeters: 640 }];
    const day28: DailyReading[] = [...day27, { calendarDate: "2026-10-28", centimeters: 650 }];
    const sent: string[] = [];
    const record = async (text: string) => void sent.push(text);
    // 21:30 ART on the 27th (00:30 UTC on the 28th): same reading, nothing to send.
    expect(await run(store, day27, new Date("2026-10-28T00:30:00.000Z"), record)).toBe(0);
    // 23:59 ART on the 27th.
    expect(await run(store, day27, new Date("2026-10-28T02:59:00.000Z"), record)).toBe(0);
    // 00:01 ART on the 28th, INA has not published the 28th yet.
    expect(await run(store, day27, new Date("2026-10-28T03:01:00.000Z"), record)).toBe(0);
    expect(sent).toEqual([]);
    // INA publishes the 28th (alert crossing): exactly one batch.
    const first = await run(store, day28, new Date("2026-10-28T03:30:00.000Z"), record);
    expect(first).toBeGreaterThan(0);
    expect(sent).toHaveLength(first);
    // Reruns later that ART day and after UTC midnight do not repeat it.
    expect(await run(store, day28, new Date("2026-10-28T20:00:00.000Z"), record)).toBe(0);
    expect(await run(store, day28, new Date("2026-10-29T00:30:00.000Z"), record)).toBe(0);
    expect(sent).toHaveLength(first);
  });

  test("a correction is sent once and is not re-sent when INA later publishes a new value for today", async () => {
    const store = createMemoryStateStore({
      ...PREVIOUS,
      latestReading: { calendarDate: "2026-10-27", centimeters: 650 },
      lastNotice: { kind: "entry-alert", calendarDate: "2026-10-27", centimeters: 650 },
    });
    const sent: string[] = [];
    const record = async (text: string) => void sent.push(text);
    const now = new Date("2026-10-28T17:00:00.000Z");
    const run1: DailyReading[] = [
      { calendarDate: "2026-10-27", centimeters: 640 },
      { calendarDate: "2026-10-28", centimeters: 730 },
    ];
    const run2: DailyReading[] = [
      { calendarDate: "2026-10-27", centimeters: 640 },
      { calendarDate: "2026-10-28", centimeters: 740 },
    ];
    await run(store, run1, now, record);
    expect(sent.filter((text) => text.includes(CORRECTION_PREFIX))).toHaveLength(1);
    await run(store, run2, now, record);
    await run(store, run2, now, record);
    expect(sent.filter((text) => text.includes(CORRECTION_PREFIX))).toHaveLength(1);
  });
});
