import { BlobAccessError, BlobError, BlobPreconditionFailedError, get, put } from "@vercel/blob";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createVercelBlobStateStore } from "./blob-state-store.js";
import { runTelegramAlerts } from "./run-telegram-alerts.js";
import type { DailyReading, TelegramAlertState } from "./types.js";

// Tester follow-up for #103 / PR #104: drive the real Blob adapter against a fake of
// @vercel/blob that keeps one object with an ETag and enforces ifMatch /
// allowOverwrite like the service does (412 -> BlobPreconditionFailedError,
// existing blob with allowOverwrite:false -> 400 bad_request -> plain BlobError).
vi.mock("@vercel/blob", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@vercel/blob")>();
  return { ...actual, get: vi.fn(), put: vi.fn() };
});

type StoredBlob = { body: string; etag: string };

const SIGNAL = new AbortController().signal;
const NOW = new Date("2026-10-28T17:00:00.000Z");
const TOKEN = "blob-token";
const CONFLICT_LOG = "Telegram alert run skipped: state updated by another run";
const PREVIOUS: TelegramAlertState = {
  version: 1,
  latestReading: { calendarDate: "2026-10-27", centimeters: 640 },
  establishedTrend: null,
  pendingTrend: null,
  lastNotice: { kind: "state", calendarDate: "2026-10-27", centimeters: 640 },
  delivered: null,
};
const CROSSING: DailyReading[] = [
  { calendarDate: "2026-10-27", centimeters: 640 },
  { calendarDate: "2026-10-28", centimeters: 650 },
];
const FIRST: DailyReading[] = [{ calendarDate: "2026-10-28", centimeters: 640 }];

let stored: StoredBlob | null = null;
let revision = 0;
let failNextPut: Error | null = null;

function seed(state: TelegramAlertState | null): void {
  revision = state === null ? 0 : 1;
  stored = state === null ? null : { body: JSON.stringify(state), etag: `"e${revision}"` };
}

function installBlobFake(): void {
  vi.mocked(get).mockImplementation((async () => {
    await Promise.resolve();
    if (stored === null) {
      return null;
    }
    const snapshot = stored;
    return {
      statusCode: 200,
      stream: new Response(snapshot.body).body,
      headers: new Headers(),
      blob: { etag: snapshot.etag },
    };
  }) as unknown as typeof get);
  vi.mocked(put).mockImplementation((async (
    _path: string,
    body: string,
    options: { allowOverwrite?: boolean; ifMatch?: string },
  ) => {
    await Promise.resolve();
    if (failNextPut !== null) {
      const error = failNextPut;
      failNextPut = null;
      throw error;
    }
    if (options.ifMatch !== undefined && options.ifMatch !== stored?.etag) {
      throw new BlobPreconditionFailedError();
    }
    if (stored !== null && options.allowOverwrite !== true) {
      throw new BlobError(
        "This blob already exists, use `allowOverwrite: true` if you want to overwrite it.",
      );
    }
    revision += 1;
    stored = { body: String(body), etag: `"e${revision}"` };
    return {
      etag: stored.etag,
      pathname: "telegram/alert-state.json",
      url: "",
      downloadUrl: "",
      contentType: "application/json",
      contentDisposition: "",
    };
  }) as unknown as typeof put);
}

function slowSender(sent: string[]): (text: string) => Promise<void> {
  return async (text) => {
    await new Promise((resolve) => setTimeout(resolve, 5));
    sent.push(text);
  };
}

async function runOnce(readings: readonly DailyReading[], send: (text: string) => Promise<void>) {
  return await runTelegramAlerts({
    store: createVercelBlobStateStore(TOKEN),
    fetchIna: async () => readings,
    send,
    now: () => NOW,
    signal: SIGNAL,
  });
}

beforeEach(() => {
  vi.mocked(get).mockReset();
  vi.mocked(put).mockReset();
  failNextPut = null;
  installBlobFake();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("tester: overlapping cron runs against the Blob adapter (#103)", () => {
  test("two overlapping runs on existing state send exactly one message and the loser resolves with sent 0", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    seed(PREVIOUS);
    const sent: string[] = [];

    const results = await Promise.all([
      runOnce(CROSSING, slowSender(sent)),
      runOnce(CROSSING, slowSender(sent)),
    ]);

    expect(sent).toHaveLength(1);
    expect(results.map((result) => result.sent).sort()).toEqual([0, 1]);
    expect(warn).toHaveBeenCalledWith(CONFLICT_LOG);
  });

  test("two overlapping first-ever runs send one message and the loser fails without sending (cron answers 502)", async () => {
    seed(null);
    const sent: string[] = [];

    const results = await Promise.allSettled([
      runOnce(FIRST, slowSender(sent)),
      runOnce(FIRST, slowSender(sent)),
    ]);

    expect(sent).toHaveLength(1);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((result) => result.status === "rejected");
    expect(rejected?.status === "rejected" && rejected.reason).toBeInstanceOf(BlobError);
    expect(rejected?.status === "rejected" && rejected.reason).not.toBeInstanceOf(
      BlobPreconditionFailedError,
    );
  });

  test("after losing an overlap the next normal runs neither repeat the alert nor get stuck", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    seed(PREVIOUS);
    const sent: string[] = [];
    await Promise.all([runOnce(CROSSING, slowSender(sent)), runOnce(CROSSING, slowSender(sent))]);
    expect(sent).toHaveLength(1);

    expect((await runOnce(CROSSING, slowSender(sent))).sent).toBe(0);
    const nextDay: DailyReading[] = [...CROSSING, { calendarDate: "2026-10-29", centimeters: 710 }];
    expect((await runOnce(nextDay, slowSender(sent))).sent).toBeGreaterThan(0);
    expect(sent.length).toBeGreaterThan(1);
    expect((await runOnce(nextDay, slowSender(sent))).sent).toBe(0);
  });

  test("a non-conflict Blob error on save is rethrown and nothing is sent", async () => {
    seed(PREVIOUS);
    failNextPut = new BlobAccessError();
    const sent: string[] = [];

    await expect(runOnce(CROSSING, slowSender(sent))).rejects.toBeInstanceOf(BlobAccessError);
    expect(sent).toEqual([]);
  });
});
