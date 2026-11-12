import { get, put } from "@vercel/blob";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { createVercelBlobStateStore } from "./blob-state-store.js";
import type { TelegramAlertState } from "./types.js";

vi.mock("@vercel/blob", () => ({
  get: vi.fn(),
  put: vi.fn(),
}));

const SIGNAL = new AbortController().signal;

const STATE: TelegramAlertState = {
  version: 1,
  latestReading: { calendarDate: "2026-10-28", centimeters: 774 },
  establishedTrend: null,
  pendingTrend: null,
  lastNotice: { kind: "state", calendarDate: "2026-10-28", centimeters: 774 },
};

beforeEach(() => {
  vi.mocked(get).mockReset();
  vi.mocked(put).mockReset();
});

describe("createVercelBlobStateStore", () => {
  test("treats a missing private blob as no state", async () => {
    vi.mocked(get).mockResolvedValue(null);
    const store = createVercelBlobStateStore("blob-token");

    await expect(store.load(SIGNAL)).resolves.toBeNull();

    expect(get).toHaveBeenCalledWith("telegram/alert-state.json", {
      access: "private",
      token: "blob-token",
      abortSignal: SIGNAL,
      useCache: false,
    });
  });

  test("writes the private blob in place", async () => {
    vi.mocked(put).mockResolvedValue({ pathname: "telegram/alert-state.json" } as Awaited<
      ReturnType<typeof put>
    >);
    const store = createVercelBlobStateStore("blob-token");

    await store.save(STATE, SIGNAL);

    expect(put).toHaveBeenCalledWith(
      "telegram/alert-state.json",
      JSON.stringify(STATE),
      expect.objectContaining({
        access: "private",
        token: "blob-token",
        allowOverwrite: true,
        addRandomSuffix: false,
        abortSignal: SIGNAL,
      }),
    );
  });
});
