import { get, put } from "@vercel/blob";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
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
  delivered: null,
};

beforeEach(() => {
  vi.mocked(get).mockReset();
  vi.mocked(put).mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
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

  test("starts fresh when the stored JSON is corrupt and can overwrite it", async () => {
    await expectFreshState("{not-json");
  });

  test("starts fresh when the stored document has the wrong schema", async () => {
    await expectFreshState(JSON.stringify({ version: 1 }));
  });
});

async function expectFreshState(text: string): Promise<void> {
  const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.mocked(get).mockResolvedValue(storedBlob(text));
  vi.mocked(put).mockResolvedValue({ pathname: "telegram/alert-state.json" } as Awaited<
    ReturnType<typeof put>
  >);
  const store = createVercelBlobStateStore("blob-token");

  await expect(store.load(SIGNAL)).resolves.toBeNull();
  await store.save(STATE, SIGNAL);

  expect(spy).toHaveBeenCalledTimes(1);
  expect(spy).toHaveBeenCalledWith("Stored alert state is unusable");
  expect(JSON.stringify(spy.mock.calls)).not.toContain(text);
  expect(put).toHaveBeenCalled();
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
