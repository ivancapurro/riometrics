import { afterEach, describe, expect, test, vi } from "vitest";
import {
  BLOB_PUT_ERROR,
  createAfterLoadStore,
  createFailingSaveStore,
} from "../test/telegram-stores.js";
import {
  ENTRY_ALERT_PHRASE,
  ENTRY_EVACUATION_PHRASE,
  EXIT_EVACUATION_TO_NORMAL_PHRASE,
  EXIT_TO_ALERT_PHRASE,
  EXIT_TO_NORMAL_PHRASE,
} from "./constants.js";
import { decideAlerts } from "./decide-alerts.js";
import { TelegramSendError } from "./errors.js";
import { createMemoryStateStore } from "./memory-state-store.js";
import {
  type AlertDelivery,
  deliverAlerts,
  type RunTelegramResult,
  readingMarkerAt,
  runTelegramAlerts,
  STATE_REBASELINE_PRIVATE_TEXT,
} from "./run-telegram-alerts.js";
import type { AlertStateStore, DailyReading, TelegramAlertState } from "./types.js";

const SIGNAL = new AbortController().signal;
const NOW = new Date("2026-10-28T17:00:00.000Z");
const READING: DailyReading = { calendarDate: "2026-10-28", centimeters: 650 };
const CORRECTION_PREFIX = "Corrección:";
const TREND_CHANGE_PREFIX = "Cambió la tendencia:";
const OVERLAP_CONFLICT_LOG = "Telegram alert run skipped: state updated by another run";
const FIRST_RUN_READING: DailyReading = { calendarDate: "2026-10-28", centimeters: 774 };

afterEach(() => {
  vi.restoreAllMocks();
});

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

const ENTRY_ALERT_PREVIOUS = createState({
  latestReading: { calendarDate: "2026-10-27", centimeters: 650 },
  lastNotice: { kind: "entry-alert", calendarDate: "2026-10-27", centimeters: 650 },
});

const SAME_DAY_EVACUATION_PREVIOUS = createState({
  latestReading: { calendarDate: "2026-10-28", centimeters: 705 },
  lastNotice: { kind: "entry-evacuation", calendarDate: "2026-10-28", centimeters: 705 },
});

const CORRECTION_AND_EVACUATION_RUN1: readonly DailyReading[] = [
  { calendarDate: "2026-10-27", centimeters: 640 },
  { calendarDate: "2026-10-28", centimeters: 730 },
];

const CORRECTION_AND_EVACUATION_RUN2: readonly DailyReading[] = [
  { calendarDate: "2026-10-27", centimeters: 640 },
  { calendarDate: "2026-10-28", centimeters: 740 },
];

const SAME_DAY_CORRECTION_RUN1: readonly DailyReading[] = [
  { calendarDate: "2026-10-27", centimeters: 710 },
  { calendarDate: "2026-10-28", centimeters: 660 },
];

const SAME_DAY_CORRECTION_RUN2: readonly DailyReading[] = [
  { calendarDate: "2026-10-27", centimeters: 710 },
  { calendarDate: "2026-10-28", centimeters: 670 },
];

const ENTRY_ALERT_FALLING_PREVIOUS = createState({
  latestReading: { calendarDate: "2026-10-27", centimeters: 650 },
  establishedTrend: "rise",
  pendingTrend: { direction: "fall", count: 1 },
  lastNotice: { kind: "entry-alert", calendarDate: "2026-10-27", centimeters: 650 },
});

const CORRECTION_AND_TREND_READINGS: readonly DailyReading[] = [
  { calendarDate: "2026-10-27", centimeters: 640 },
  { calendarDate: "2026-10-28", centimeters: 635 },
];

const ENTRY_EVACUATION_PREVIOUS = createState({
  latestReading: { calendarDate: "2026-10-27", centimeters: 705 },
  lastNotice: { kind: "entry-evacuation", calendarDate: "2026-10-27", centimeters: 705 },
});

const CORRECTION_EVAC_TO_ALERT_THEN_NORMAL: readonly DailyReading[] = [
  { calendarDate: "2026-10-27", centimeters: 660 },
  { calendarDate: "2026-10-28", centimeters: 640 },
];

const BACK_TO_NORMAL: readonly DailyReading[] = [
  { calendarDate: "2026-10-27", centimeters: 705 },
  { calendarDate: "2026-10-28", centimeters: 640 },
];

const ALERT_AFTER_NORMAL: readonly DailyReading[] = [
  ...BACK_TO_NORMAL,
  { calendarDate: "2026-10-29", centimeters: 655 },
];

const EXIT_TO_NORMAL_PREVIOUS = createState({
  latestReading: { calendarDate: "2026-10-27", centimeters: 640 },
  lastNotice: { kind: "exit-to-normal", calendarDate: "2026-10-27", centimeters: 640 },
});

const CORRECTION_NORMAL_TO_ALERT_THEN_NORMAL: readonly DailyReading[] = [
  { calendarDate: "2026-10-27", centimeters: 660 },
  { calendarDate: "2026-10-28", centimeters: 635 },
];

function createState(overrides: Partial<TelegramAlertState>): TelegramAlertState {
  return { ...PREVIOUS, ...overrides };
}

function recordTo(messages: string[]): (text: string) => Promise<void> {
  return async (text) => {
    messages.push(text);
  };
}

function createLoadBarrier(parties: number): () => Promise<void> {
  let arrived = 0;
  let release: (() => void) | null = null;
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  return async () => {
    arrived += 1;
    if (arrived === parties) {
      release?.();
    }
    await ready;
  };
}

async function expectSingleDeliveryOnOverlap(
  initial: TelegramAlertState | null,
  reading: DailyReading,
): Promise<void> {
  const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  const inner = createMemoryStateStore(initial);
  const store = createAfterLoadStore(inner, createLoadBarrier(2));
  const readings: readonly DailyReading[] = [reading];
  const expected = decideAlerts({ previous: initial, readings, today: "2026-10-28" });
  const sent: string[] = [];

  const results = await Promise.all([
    runAlertsOnce({ store, readings, send: recordTo(sent) }),
    runAlertsOnce({ store, readings, send: recordTo(sent) }),
  ]);

  expect(sent).toHaveLength(1);
  expect(results.map((result) => result.sent).sort((left, right) => left - right)).toEqual([0, 1]);
  expect(warnSpy).toHaveBeenCalledTimes(1);
  expect(warnSpy).toHaveBeenCalledWith(OVERLAP_CONFLICT_LOG);
  expect(inner.read()).toEqual({
    ...expected.next,
    delivered: { readingAt: readingMarkerAt(reading), keys: [...expected.messageKeys] },
  });
}

async function runSilently(
  store: AlertStateStore,
  readings: readonly DailyReading[],
): Promise<RunTelegramResult> {
  return await runTelegramAlerts({
    store,
    fetchIna: async () => readings,
    now: () => NOW,
    signal: SIGNAL,
  });
}

async function runAlertsOnce(input: {
  store: AlertStateStore;
  readings: readonly DailyReading[];
  send: (text: string) => Promise<void>;
}): Promise<RunTelegramResult> {
  return await runTelegramAlerts({
    store: input.store,
    fetchIna: async () => input.readings,
    send: input.send,
    now: () => NOW,
    signal: SIGNAL,
  });
}

describe("deliverAlerts", () => {
  test("does not resend a message that failed after save and sends only remaining messages", async () => {
    const store = createMemoryStateStore(PREVIOUS);
    const initial = await store.load(SIGNAL);
    const first: string[] = [];
    await expect(
      deliverAlerts({
        messages: BATCH,
        previous: initial.state,
        version: initial.version,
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

    const saved = await store.load(SIGNAL);
    expect(first).toEqual(["one", "two"]);
    expect(saved.state?.delivered?.keys).toEqual(["correction", "entry-alert"]);

    const second: string[] = [];
    await deliverAlerts({
      messages: BATCH,
      previous: saved.state,
      version: saved.version,
      next: NEXT,
      reading: READING,
      signal: SIGNAL,
      store,
      send: recordTo(second),
    });

    expect(second).toEqual(["three"]);
  });

  test("blocks send when saving the marker fails and sends the full batch on retry", async () => {
    const store = createFailingSaveStore({ initial: PREVIOUS, failOnCall: 1 });
    const initial = await store.load(SIGNAL);
    const firstSent: string[] = [];

    await expect(
      deliverAlerts({
        messages: BATCH,
        previous: initial.state,
        version: initial.version,
        next: NEXT,
        reading: READING,
        signal: SIGNAL,
        store,
        send: recordTo(firstSent),
      }),
    ).rejects.toThrow(BLOB_PUT_ERROR);

    expect(firstSent).toEqual([]);

    const reloaded = await store.load(SIGNAL);
    const secondSent: string[] = [];
    await deliverAlerts({
      messages: BATCH,
      previous: reloaded.state,
      version: reloaded.version,
      next: NEXT,
      reading: READING,
      signal: SIGNAL,
      store,
      send: recordTo(secondSent),
    });

    expect(secondSent).toEqual(["one", "two", "three"]);
  });
});

describe("runTelegramAlerts", () => {
  test("a full run stores the same decision as a single save", async () => {
    const readings: DailyReading[] = [{ calendarDate: "2026-10-28", centimeters: 774 }];
    const decision = decideAlerts({ previous: null, readings, today: "2026-10-28" });
    const store = createMemoryStateStore(null);
    const sent: string[] = [];

    await runAlertsOnce({
      store,
      readings,
      send: recordTo(sent),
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

  test("does not repeat correction and sends crossing once after crossing save fails and INA updates cm", async () => {
    const store = createFailingSaveStore({ initial: ENTRY_ALERT_PREVIOUS, failOnCall: 2 });
    const firstSent: string[] = [];

    await expect(
      runAlertsOnce({
        store,
        readings: CORRECTION_AND_EVACUATION_RUN1,
        send: recordTo(firstSent),
      }),
    ).rejects.toThrow(BLOB_PUT_ERROR);

    expect(firstSent).toHaveLength(1);
    expect(firstSent[0]).toContain(CORRECTION_PREFIX);

    const secondSent: string[] = [];
    const secondResult = await runAlertsOnce({
      store,
      readings: CORRECTION_AND_EVACUATION_RUN2,
      send: recordTo(secondSent),
    });

    expect(secondResult).toEqual({ sent: 1 });
    expect(secondSent).toHaveLength(1);
    expect(secondSent[0]).toContain(ENTRY_EVACUATION_PHRASE);
    expect(secondSent[0]).not.toContain(CORRECTION_PREFIX);
  });

  test("does not repeat correction and sends crossing once after correction send fails and INA updates cm", async () => {
    const store = createMemoryStateStore(ENTRY_ALERT_PREVIOUS);
    const firstAttempted: string[] = [];

    await expect(
      runAlertsOnce({
        store,
        readings: CORRECTION_AND_EVACUATION_RUN1,
        send: async (text) => {
          firstAttempted.push(text);
          throw new TelegramSendError(500);
        },
      }),
    ).rejects.toBeInstanceOf(TelegramSendError);

    expect(firstAttempted).toHaveLength(1);
    expect(firstAttempted[0]).toContain(CORRECTION_PREFIX);

    const secondSent: string[] = [];
    const secondResult = await runAlertsOnce({
      store,
      readings: CORRECTION_AND_EVACUATION_RUN2,
      send: recordTo(secondSent),
    });

    expect(secondResult).toEqual({ sent: 1 });
    expect(secondSent).toHaveLength(1);
    expect(secondSent[0]).toContain(ENTRY_EVACUATION_PHRASE);
    expect(secondSent[0]).not.toContain(CORRECTION_PREFIX);
  });

  test("does not repeat correction or crossing after crossing send fails post-save and INA updates cm", async () => {
    const store = createMemoryStateStore(ENTRY_ALERT_PREVIOUS);
    const firstAttempted: string[] = [];

    await expect(
      runAlertsOnce({
        store,
        readings: CORRECTION_AND_EVACUATION_RUN1,
        send: async (text) => {
          firstAttempted.push(text);
          if (firstAttempted.length === 2) {
            throw new TelegramSendError(500);
          }
        },
      }),
    ).rejects.toBeInstanceOf(TelegramSendError);

    expect(firstAttempted).toHaveLength(2);
    expect(firstAttempted[0]).toContain(CORRECTION_PREFIX);
    expect(firstAttempted[1]).toContain(ENTRY_EVACUATION_PHRASE);

    const secondSent: string[] = [];
    const secondResult = await runAlertsOnce({
      store,
      readings: CORRECTION_AND_EVACUATION_RUN2,
      send: recordTo(secondSent),
    });

    expect(secondResult).toEqual({ sent: 0 });
    expect(secondSent).toEqual([]);
  });

  test("does not repeat same-day correction and sends exit-to-alert once after crossing save fails and INA updates cm", async () => {
    const store = createFailingSaveStore({ initial: SAME_DAY_EVACUATION_PREVIOUS, failOnCall: 2 });
    const firstSent: string[] = [];

    await expect(
      runAlertsOnce({
        store,
        readings: SAME_DAY_CORRECTION_RUN1,
        send: recordTo(firstSent),
      }),
    ).rejects.toThrow(BLOB_PUT_ERROR);

    expect(firstSent).toHaveLength(1);
    expect(firstSent[0]).toContain(CORRECTION_PREFIX);

    const secondSent: string[] = [];
    const secondResult = await runAlertsOnce({
      store,
      readings: SAME_DAY_CORRECTION_RUN2,
      send: recordTo(secondSent),
    });

    expect(secondResult).toEqual({ sent: 1 });
    expect(secondSent).toHaveLength(1);
    expect(secondSent[0]).toContain(EXIT_TO_ALERT_PHRASE);
    expect(secondSent[0]).not.toContain(CORRECTION_PREFIX);
  });

  test("preserves corrected baseline so retry sends trend instead of spurious exit-to-normal", async () => {
    const store = createFailingSaveStore({ initial: ENTRY_ALERT_FALLING_PREVIOUS, failOnCall: 2 });
    const firstSent: string[] = [];

    await expect(
      runAlertsOnce({
        store,
        readings: CORRECTION_AND_TREND_READINGS,
        send: recordTo(firstSent),
      }),
    ).rejects.toThrow(BLOB_PUT_ERROR);

    expect(firstSent).toHaveLength(1);
    expect(firstSent[0]).toContain(CORRECTION_PREFIX);

    const secondSent: string[] = [];
    const secondResult = await runAlertsOnce({
      store,
      readings: CORRECTION_AND_TREND_READINGS,
      send: recordTo(secondSent),
    });

    expect(secondResult).toEqual({ sent: 1 });
    expect(secondSent).toHaveLength(1);
    expect(secondSent[0]).toContain(TREND_CHANGE_PREFIX);
    expect(secondSent[0]).not.toContain(EXIT_TO_NORMAL_PHRASE);
    expect(secondSent[0]).not.toContain(CORRECTION_PREFIX);
  });

  test("preserves corrected baseline so retry sends exit-to-normal instead of exit-evacuation-to-normal", async () => {
    const store = createFailingSaveStore({ initial: ENTRY_EVACUATION_PREVIOUS, failOnCall: 2 });
    const firstSent: string[] = [];

    await expect(
      runAlertsOnce({
        store,
        readings: CORRECTION_EVAC_TO_ALERT_THEN_NORMAL,
        send: recordTo(firstSent),
      }),
    ).rejects.toThrow(BLOB_PUT_ERROR);

    expect(firstSent).toHaveLength(1);
    expect(firstSent[0]).toContain(CORRECTION_PREFIX);

    const secondSent: string[] = [];
    const secondResult = await runAlertsOnce({
      store,
      readings: CORRECTION_EVAC_TO_ALERT_THEN_NORMAL,
      send: recordTo(secondSent),
    });

    expect(secondResult).toEqual({ sent: 1 });
    expect(secondSent).toHaveLength(1);
    expect(secondSent[0]).toContain(EXIT_TO_NORMAL_PHRASE);
    expect(secondSent[0]).not.toContain(EXIT_EVACUATION_TO_NORMAL_PHRASE);
    expect(secondSent[0]).not.toContain(CORRECTION_PREFIX);
  });

  test("preserves corrected baseline so retry still sends exit-to-normal when prior normal was revised up to alert", async () => {
    const store = createFailingSaveStore({ initial: EXIT_TO_NORMAL_PREVIOUS, failOnCall: 2 });
    const firstSent: string[] = [];

    await expect(
      runAlertsOnce({
        store,
        readings: CORRECTION_NORMAL_TO_ALERT_THEN_NORMAL,
        send: recordTo(firstSent),
      }),
    ).rejects.toThrow(BLOB_PUT_ERROR);

    expect(firstSent).toHaveLength(1);
    expect(firstSent[0]).toContain(CORRECTION_PREFIX);

    const secondSent: string[] = [];
    const secondResult = await runAlertsOnce({
      store,
      readings: CORRECTION_NORMAL_TO_ALERT_THEN_NORMAL,
      send: recordTo(secondSent),
    });

    expect(secondResult).toEqual({ sent: 1 });
    expect(secondSent).toHaveLength(1);
    expect(secondSent[0]).toContain(EXIT_TO_NORMAL_PHRASE);
    expect(secondSent[0]).not.toContain(CORRECTION_PREFIX);
  });

  test("overlapping runs on an existing-state crossing send once in total and the loser logs and returns sent 0", async () => {
    await expectSingleDeliveryOnOverlap(PREVIOUS, READING);
  });

  test("overlapping first-ever runs with null state send once in total and the loser logs and returns sent 0", async () => {
    await expectSingleDeliveryOnOverlap(null, FIRST_RUN_READING);
  });

  test("returns partial sent count and skips remaining messages when another run updates state mid-batch", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const store = createMemoryStateStore(ENTRY_ALERT_PREVIOUS);
    const sent: string[] = [];

    const result = await runAlertsOnce({
      store,
      readings: CORRECTION_AND_EVACUATION_RUN1,
      send: async (text) => {
        sent.push(text);
        const current = await store.load(SIGNAL);
        if (current.state !== null) {
          await store.save({
            state: current.state,
            expectedVersion: current.version,
            signal: SIGNAL,
          });
        }
      },
    });

    expect(result).toEqual({ sent: 1 });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain(CORRECTION_PREFIX);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledWith(OVERLAP_CONFLICT_LOG);
  });

  test("logs and returns sent 0 when an overlapping quiet-day idle save conflicts", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const inner = createMemoryStateStore(PREVIOUS);
    const store = createAfterLoadStore(inner, createLoadBarrier(2));
    const readings: readonly DailyReading[] = [{ calendarDate: "2026-10-28", centimeters: 640 }];
    const sent: string[] = [];

    const results = await Promise.all([
      runAlertsOnce({ store, readings, send: recordTo(sent) }),
      runAlertsOnce({ store, readings, send: recordTo(sent) }),
    ]);

    expect(results).toEqual([{ sent: 0 }, { sent: 0 }]);
    expect(sent).toEqual([]);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledWith(OVERLAP_CONFLICT_LOG);
  });
});

describe("runTelegramAlerts with the public channel switched off", () => {
  test("advances the reading and keeps the last notice the channel really saw", async () => {
    // Arrange
    const store = createMemoryStateStore(ENTRY_EVACUATION_PREVIOUS);

    // Act
    const result = await runSilently(store, BACK_TO_NORMAL);

    // Assert
    expect(result).toEqual({ sent: 0 });
    expect(store.read()?.latestReading).toEqual({ calendarDate: "2026-10-28", centimeters: 640 });
    expect(store.read()?.lastNotice).toEqual(ENTRY_EVACUATION_PREVIOUS.lastNotice);
  });

  test("does not write again when the same reading is seen twice", async () => {
    // Arrange
    const store = createMemoryStateStore(ENTRY_EVACUATION_PREVIOUS);
    await runSilently(store, BACK_TO_NORMAL);

    // Act
    await runSilently(store, BACK_TO_NORMAL);

    // Assert
    expect(store.saveCount()).toBe(1);
  });

  test("switching it on does not post what happened while it was off, only the next change", async () => {
    // Arrange
    const store = createMemoryStateStore(ENTRY_EVACUATION_PREVIOUS);
    await runSilently(store, BACK_TO_NORMAL);
    const sent: string[] = [];

    // Act
    await runAlertsOnce({ store, readings: BACK_TO_NORMAL, send: recordTo(sent) });
    const sentForOldReading = sent.length;
    await runAlertsOnce({ store, readings: ALERT_AFTER_NORMAL, send: recordTo(sent) });

    // Assert
    expect(sentForOldReading).toBe(0);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain(ENTRY_ALERT_PHRASE);
  });

  test("a crossing that was never posted is not corrected after switching it on", async () => {
    // Arrange
    const store = createMemoryStateStore(PREVIOUS);
    await runSilently(store, [PREVIOUS.latestReading, READING]);
    const sent: string[] = [];
    const revisedReading = { ...READING, centimeters: 645 };

    // Act
    await runAlertsOnce({
      store,
      readings: [PREVIOUS.latestReading, revisedReading],
      send: recordTo(sent),
    });

    // Assert
    expect(sent.filter((text) => text.includes(CORRECTION_PREFIX))).toEqual([]);
  });
});

describe("runTelegramAlerts private discrepancy alerts", () => {
  const PRIVATE_COPY =
    "riometrics, control interno: el 28/10 el INA dice 7,74 m y Prefectura 7,71 m (diferencia 3 cm). Revisá antes de confiar en el aviso público.";
  const PRIVATE_PREFIX = "riometrics, control interno:";

  async function runWithDiscrepancy(input: {
    store: AlertStateStore;
    readings: readonly DailyReading[];
    prefecturaReading?: DailyReading | null;
    fetchPrefectura?: (signal: AbortSignal) => Promise<DailyReading | null>;
    publicSent: string[];
    privateSent: string[];
    now?: Date;
    sendPrivate?: (text: string, signal: AbortSignal) => Promise<void>;
  }): Promise<RunTelegramResult> {
    return await runTelegramAlerts({
      store: input.store,
      fetchIna: async () => input.readings,
      send: recordTo(input.publicSent),
      fetchPrefectura: input.fetchPrefectura ?? (async () => input.prefecturaReading ?? null),
      sendPrivate: input.sendPrivate ?? recordTo(input.privateSent),
      now: () => input.now ?? NOW,
      signal: SIGNAL,
    });
  }

  test("sends exact private message on > 2 cm difference, saves discrepancyDate before sending, and keeps public channel clean", async () => {
    // Arrange
    const store = createMemoryStateStore(null);
    const events: string[] = [];
    const publicSent: string[] = [];
    const privateSent: string[] = [];
    const spyStore: AlertStateStore = {
      async load(signal) {
        return await store.load(signal);
      },
      async save(saveInput) {
        events.push(`save:${saveInput.state.discrepancyDate ?? "none"}`);
        return await store.save(saveInput);
      },
    };

    // Act
    const result = await runWithDiscrepancy({
      store: spyStore,
      readings: [{ calendarDate: "2026-10-28", centimeters: 774 }],
      prefecturaReading: { calendarDate: "2026-10-28", centimeters: 771 },
      publicSent,
      privateSent,
      sendPrivate: async (text) => {
        events.push("sendPrivate");
        privateSent.push(text);
      },
    });

    // Assert
    expect(result).toEqual({ sent: 1 });
    expect(privateSent).toEqual([PRIVATE_COPY]);
    expect(publicSent).toHaveLength(1);
    expect(publicSent.some((msg) => msg.includes(PRIVATE_PREFIX))).toBe(false);
    expect(store.read()?.discrepancyDate).toBe("2026-10-28");
    expect(events).toEqual(["save:none", "save:2026-10-28", "sendPrivate"]);
  });

  test("does not send private alert when difference is 2 cm, dates differ, or readings are missing", async () => {
    // Arrange
    const cases: Array<{
      readings: readonly DailyReading[];
      prefecturaReading: DailyReading | null;
    }> = [
      {
        readings: [{ calendarDate: "2026-10-28", centimeters: 774 }],
        prefecturaReading: { calendarDate: "2026-10-28", centimeters: 772 },
      },
      {
        readings: [{ calendarDate: "2026-10-28", centimeters: 774 }],
        prefecturaReading: { calendarDate: "2026-10-27", centimeters: 771 },
      },
      {
        readings: [],
        prefecturaReading: { calendarDate: "2026-10-28", centimeters: 771 },
      },
      {
        readings: [{ calendarDate: "2026-10-28", centimeters: 774 }],
        prefecturaReading: null,
      },
    ];

    for (const scenario of cases) {
      const store = createMemoryStateStore(PREVIOUS);
      const publicSent: string[] = [];
      const privateSent: string[] = [];

      // Act
      await runWithDiscrepancy({
        store,
        readings: scenario.readings,
        prefecturaReading: scenario.prefecturaReading,
        publicSent,
        privateSent,
      });

      // Assert
      expect(privateSent).toEqual([]);
      expect(publicSent.some((msg) => msg.includes(PRIVATE_PREFIX))).toBe(false);
    }
  });

  test("does not repeat private alert on the same date and sends again on the next date", async () => {
    // Arrange
    const store = createMemoryStateStore(null);
    const publicSent: string[] = [];
    const privateSent: string[] = [];
    const day1 = [{ calendarDate: "2026-10-28", centimeters: 774 }];
    const day2 = [
      { calendarDate: "2026-10-28", centimeters: 774 },
      { calendarDate: "2026-10-29", centimeters: 776 },
    ];

    // Act
    await runWithDiscrepancy({
      store,
      readings: day1,
      prefecturaReading: { calendarDate: "2026-10-28", centimeters: 771 },
      publicSent,
      privateSent,
    });
    await runWithDiscrepancy({
      store,
      readings: day1,
      prefecturaReading: { calendarDate: "2026-10-28", centimeters: 760 },
      publicSent,
      privateSent,
    });
    await runWithDiscrepancy({
      store,
      readings: day2,
      prefecturaReading: { calendarDate: "2026-10-29", centimeters: 772 },
      now: new Date("2026-10-29T17:00:00.000Z"),
      publicSent,
      privateSent,
    });

    // Assert
    expect(privateSent).toHaveLength(2);
    expect(privateSent[0]).toBe(PRIVATE_COPY);
    expect(privateSent[1]).toContain("el 29/10");
    expect(privateSent[1]).toContain("diferencia 4 cm");
    expect(store.read()?.discrepancyDate).toBe("2026-10-29");
    expect(publicSent.some((msg) => msg.includes(PRIVATE_PREFIX))).toBe(false);
  });

  test("persists discrepancyDate without ETag conflict after a quiet-day idle state save", async () => {
    // Arrange
    const store = createMemoryStateStore(PREVIOUS);
    const publicSent: string[] = [];
    const privateSent: string[] = [];
    const quietNextDay: DailyReading[] = [
      { calendarDate: "2026-10-27", centimeters: 640 },
      { calendarDate: "2026-10-28", centimeters: 642 },
    ];

    // Act
    const result = await runWithDiscrepancy({
      store,
      readings: quietNextDay,
      prefecturaReading: { calendarDate: "2026-10-28", centimeters: 638 },
      publicSent,
      privateSent,
    });

    // Assert
    expect(result).toEqual({ sent: 0 });
    expect(publicSent).toEqual([]);
    expect(privateSent).toHaveLength(1);
    expect(privateSent[0]).toContain("diferencia 4 cm");
    expect(store.read()?.latestReading).toEqual({ calendarDate: "2026-10-28", centimeters: 642 });
    expect(store.read()?.discrepancyDate).toBe("2026-10-28");
  });

  test("does not repeat private alert when sendPrivate fails after state persistence", async () => {
    // Arrange
    const store = createMemoryStateStore(PREVIOUS);
    const publicSent: string[] = [];
    const privateSent: string[] = [];
    const readings: DailyReading[] = [{ calendarDate: "2026-10-28", centimeters: 774 }];

    // Act
    await expect(
      runWithDiscrepancy({
        store,
        readings,
        prefecturaReading: { calendarDate: "2026-10-28", centimeters: 771 },
        publicSent,
        privateSent,
        sendPrivate: async () => {
          throw new TelegramSendError(500);
        },
      }),
    ).rejects.toBeInstanceOf(TelegramSendError);

    await runWithDiscrepancy({
      store,
      readings,
      prefecturaReading: { calendarDate: "2026-10-28", centimeters: 771 },
      publicSent,
      privateSent,
    });

    // Assert
    expect(privateSent).toEqual([]);
    expect(store.read()?.discrepancyDate).toBe("2026-10-28");
  });

  test("skips Prefectura fetch and private alert when public delivery lost an overlap conflict", async () => {
    // Arrange
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const inner = createMemoryStateStore(PREVIOUS);
    const store = createAfterLoadStore(inner, createLoadBarrier(2));
    const readings: DailyReading[] = [{ calendarDate: "2026-10-28", centimeters: 650 }];
    const fetchPrefectura = vi.fn(async () => ({ calendarDate: "2026-10-28", centimeters: 640 }));
    const publicSent: string[] = [];
    const privateSent: string[] = [];

    // Act
    await Promise.all([
      runWithDiscrepancy({
        store,
        readings,
        fetchPrefectura,
        publicSent,
        privateSent,
      }),
      runWithDiscrepancy({
        store,
        readings,
        fetchPrefectura,
        publicSent,
        privateSent,
      }),
    ]);

    // Assert
    expect(publicSent).toHaveLength(1);
    expect(privateSent).toHaveLength(1);
    expect(fetchPrefectura).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });

  test("skips sendPrivate and logs warning when discrepancy state save hits an ETag conflict", async () => {
    // Arrange
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const store = createMemoryStateStore(PREVIOUS);
    const publicSent: string[] = [];
    const privateSent: string[] = [];

    // Act
    const result = await runWithDiscrepancy({
      store,
      readings: [{ calendarDate: "2026-10-27", centimeters: 640 }],
      fetchPrefectura: async () => {
        const current = await store.load(SIGNAL);
        if (current.state !== null) {
          await store.save({
            state: current.state,
            expectedVersion: current.version,
            signal: SIGNAL,
          });
        }
        return { calendarDate: "2026-10-27", centimeters: 635 };
      },
      publicSent,
      privateSent,
    });

    // Assert
    expect(result).toEqual({ sent: 0 });
    expect(privateSent).toEqual([]);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledWith(OVERLAP_CONFLICT_LOG);
  });
});

describe("runTelegramAlerts with an unusable stored state", () => {
  test("saves a delivered baseline, posts nothing to the channel and tells only the private chat", async () => {
    // Arrange
    const base = createMemoryStateStore(PREVIOUS);
    const store: AlertStateStore = {
      load: async (signal) => ({ ...(await base.load(signal)), state: null, recovered: true }),
      save: (input) => base.save(input),
    };
    const send = vi.fn(async () => undefined);
    const sendPrivate = vi.fn(async () => undefined);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const deps = {
      fetchIna: async () => [FIRST_RUN_READING],
      send,
      sendPrivate,
      now: () => NOW,
      signal: SIGNAL,
    };

    // Act
    const recovered = await runTelegramAlerts({ ...deps, store });
    const nextRun = await runTelegramAlerts({ ...deps, store: base });

    // Assert
    expect(recovered).toEqual({ sent: 0 });
    expect(nextRun).toEqual({ sent: 0 });
    expect(send).not.toHaveBeenCalled();
    expect(sendPrivate).toHaveBeenCalledTimes(1);
    expect(sendPrivate).toHaveBeenCalledWith(STATE_REBASELINE_PRIVATE_TEXT, SIGNAL);
    expect(base.read()?.latestReading).toEqual(FIRST_RUN_READING);
    expect(base.read()?.delivered).toEqual({
      readingAt: readingMarkerAt(FIRST_RUN_READING),
      keys: ["state"],
    });
  });
});
