import { BlobError, BlobPreconditionFailedError, get, put } from "@vercel/blob";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createVercelBlobStateStore } from "./blob-state-store.js";
import { AlertStateError, StateConflictError } from "./errors.js";
import type { TelegramAlertState } from "./types.js";

vi.mock("@vercel/blob", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@vercel/blob")>();
  return {
    ...actual,
    get: vi.fn(),
    put: vi.fn(),
  };
});

const SIGNAL = new AbortController().signal;
const BLOB_TOKEN = "blob-token";
const ETAG_INITIAL = "etag-1";
const ETAG_NEXT = "etag-2";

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
  test("treats a missing private blob as no state and null version", async () => {
    vi.mocked(get).mockResolvedValue(null);
    const store = createVercelBlobStateStore(BLOB_TOKEN);

    await expect(store.load(SIGNAL)).resolves.toEqual({ state: null, version: null });

    expect(get).toHaveBeenCalledWith("telegram/alert-state.json", {
      access: "private",
      token: BLOB_TOKEN,
      abortSignal: SIGNAL,
      useCache: false,
    });
  });

  test("returns the parsed state and blob etag on load", async () => {
    vi.mocked(get).mockResolvedValue(storedBlob(JSON.stringify(STATE), ETAG_INITIAL));
    const store = createVercelBlobStateStore(BLOB_TOKEN);

    await expect(store.load(SIGNAL)).resolves.toEqual({ state: STATE, version: ETAG_INITIAL });
  });

  test("writes a new blob with allowOverwrite false and without ifMatch when expectedVersion is null", async () => {
    vi.mocked(put).mockResolvedValue(putResult(ETAG_INITIAL));
    const store = createVercelBlobStateStore(BLOB_TOKEN);

    const version = await store.save({ state: STATE, expectedVersion: null, signal: SIGNAL });

    expect(version).toBe(ETAG_INITIAL);
    expect(put).toHaveBeenCalledWith(
      "telegram/alert-state.json",
      JSON.stringify(STATE),
      expect.objectContaining({
        access: "private",
        token: BLOB_TOKEN,
        allowOverwrite: false,
        addRandomSuffix: false,
        abortSignal: SIGNAL,
      }),
    );
    const putCallOptions = vi.mocked(put).mock.calls[0]?.[2];
    expect(putCallOptions).not.toHaveProperty("ifMatch");
  });

  test("overwrites an existing blob conditionally with ifMatch and returns the new etag", async () => {
    vi.mocked(put).mockResolvedValue(putResult(ETAG_NEXT));
    const store = createVercelBlobStateStore(BLOB_TOKEN);

    const version = await store.save({
      state: STATE,
      expectedVersion: ETAG_INITIAL,
      signal: SIGNAL,
    });

    expect(version).toBe(ETAG_NEXT);
    expect(put).toHaveBeenCalledWith(
      "telegram/alert-state.json",
      JSON.stringify(STATE),
      expect.objectContaining({
        access: "private",
        token: BLOB_TOKEN,
        allowOverwrite: true,
        ifMatch: ETAG_INITIAL,
        addRandomSuffix: false,
        abortSignal: SIGNAL,
      }),
    );
  });

  test("maps BlobPreconditionFailedError to StateConflictError", async () => {
    vi.mocked(put).mockRejectedValueOnce(new BlobPreconditionFailedError());
    const store = createVercelBlobStateStore(BLOB_TOKEN);

    await expect(
      store.save({ state: STATE, expectedVersion: ETAG_INITIAL, signal: SIGNAL }),
    ).rejects.toBeInstanceOf(StateConflictError);
  });

  test("rethrows non-precondition BlobError on first write instead of mapping to StateConflictError", async () => {
    const alreadyExistsError = new BlobError("This blob already exists");
    vi.mocked(put).mockRejectedValueOnce(alreadyExistsError);
    const store = createVercelBlobStateStore(BLOB_TOKEN);

    await expect(store.save({ state: STATE, expectedVersion: null, signal: SIGNAL })).rejects.toBe(
      alreadyExistsError,
    );
  });

  test("flags a corrupt stored JSON as recovered and preserves etag to overwrite via ifMatch", async () => {
    await expectFreshState("{not-json");
  });

  test("flags a stored document with the wrong schema as recovered and preserves etag to overwrite via ifMatch", async () => {
    await expectFreshState(JSON.stringify({ version: 1 }));
  });

  test("fails closed when load returns a blob with an empty etag", async () => {
    vi.mocked(get).mockResolvedValue(storedBlob(JSON.stringify(STATE), ""));
    const store = createVercelBlobStateStore(BLOB_TOKEN);

    await expect(store.load(SIGNAL)).rejects.toBeInstanceOf(AlertStateError);
  });

  test("fails closed without calling put when expectedVersion is empty", async () => {
    const store = createVercelBlobStateStore(BLOB_TOKEN);

    await expect(
      store.save({ state: STATE, expectedVersion: "", signal: SIGNAL }),
    ).rejects.toBeInstanceOf(AlertStateError);

    expect(put).not.toHaveBeenCalled();
  });

  test("fails closed when put returns an empty etag", async () => {
    vi.mocked(put).mockResolvedValue(putResult(""));
    const store = createVercelBlobStateStore(BLOB_TOKEN);

    await expect(
      store.save({ state: STATE, expectedVersion: ETAG_INITIAL, signal: SIGNAL }),
    ).rejects.toBeInstanceOf(AlertStateError);
  });
});

async function expectFreshState(text: string): Promise<void> {
  const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.mocked(get).mockResolvedValue(storedBlob(text, ETAG_INITIAL));
  vi.mocked(put).mockResolvedValue(putResult(ETAG_NEXT));
  const store = createVercelBlobStateStore(BLOB_TOKEN);

  const loaded = await store.load(SIGNAL);
  expect(loaded).toEqual({ state: null, version: ETAG_INITIAL, recovered: true });

  const nextVersion = await store.save({
    state: STATE,
    expectedVersion: loaded.version,
    signal: SIGNAL,
  });

  expect(nextVersion).toBe(ETAG_NEXT);
  expect(spy).toHaveBeenCalledTimes(1);
  expect(spy).toHaveBeenCalledWith("Stored alert state is unusable");
  expect(JSON.stringify(spy.mock.calls)).not.toContain(text);
  expect(put).toHaveBeenCalledWith(
    "telegram/alert-state.json",
    JSON.stringify(STATE),
    expect.objectContaining({ allowOverwrite: true, ifMatch: ETAG_INITIAL }),
  );
}

function putResult(etag: string): Awaited<ReturnType<typeof put>> {
  return { pathname: "telegram/alert-state.json", etag } as Awaited<ReturnType<typeof put>>;
}

function storedBlob(text: string, etag: string): NonNullable<Awaited<ReturnType<typeof get>>> {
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
      etag,
    },
  };
}
