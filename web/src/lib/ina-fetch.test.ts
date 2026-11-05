import { describe, expect, type MockInstance, test, vi } from "vitest";

import { cityFactory, rawObservation, rawSeries } from "../test/builders";
import {
  InaBodyTooLargeError,
  InaHttpError,
  InaNetworkError,
  InaPayloadError,
  InaTimeoutError,
} from "./errors";
import { fetchInaText, type InaRequest } from "./ina-fetch";
import { seriesHistoryUrl, seriesObservationsUrl } from "./ina-urls";
import type { FetchLike } from "./types";

const NOW = new Date("2026-10-22T18:00:00.000Z");
const BODY = rawSeries([rawObservation({ valorText: "7.77" })]);
const ATTEMPTS_WITH_ONE_RETRY = 2;
const SINGLE_ATTEMPT = 1;
const SHORT_TIMEOUT_MS = 20;
const HANG_TIMEOUT_MULTIPLIER = 5;
const STREAM_CAP_BYTES = 16;
const DECLARED_LENGTH_CAP_BYTES = 100;
const EXACT_CAP_BYTES = 2;
const HTTP_ERROR_STATUS = 503;

type Captured = { url: string; init: RequestInit };

const PASO_SERIES_ID = cityFactory().seriesId;

function deps(fetch: FetchLike, extra: Partial<InaRequest> = {}): InaRequest {
  return {
    fetch,
    now: () => NOW,
    url: (now) => seriesObservationsUrl(PASO_SERIES_ID, now),
    ...extra,
  };
}

describe("fetchInaText", () => {
  test("omits credentials, stays on https, and sends no referrer", async () => {
    const captured: Captured[] = [];
    const text = await fetchInaText(deps(recordingFetch(captured, BODY)));
    const call = captured[0];

    expect(text).toBe(BODY);
    expect(call?.init.credentials).toBe("omit");
    expect(call?.init.cache).toBe("no-store");
    expect(call?.init.referrerPolicy).toBe("no-referrer");
    expect(call?.init.method).toBe("GET");
    expect(new Headers(call?.init.headers).get("accept")).toBe("application/json");
    expect(call?.init.signal).toBeInstanceOf(AbortSignal);
    expect(call?.url.startsWith("https://alerta.ina.gob.ar/")).toBe(true);
    const url = new URL(call?.url ?? "");
    expect(url.searchParams.get("timestart")).toBe("2026-07-24");
    expect(url.searchParams.get("timeend")).toBe("2026-10-22");
  });

  test("retries a network failure exactly once and keeps credentials omitted", async () => {
    const captured: Captured[] = [];
    let calls = 0;
    const fetch: FetchLike = async (url, init) => {
      calls += 1;
      captured.push({ url, init });
      if (calls === 1) {
        throw new TypeError("tls handshake interrupted");
      }
      return new Response(BODY, { status: 200 });
    };

    const text = await fetchInaText(deps(fetch));

    expect(text).toBe(BODY);
    expect(calls).toBe(ATTEMPTS_WITH_ONE_RETRY);
    expect(captured[0]?.init.credentials).toBe("omit");
    expect(captured[0]?.init.cache).toBe("no-store");
    expect(captured[1]?.init.credentials).toBe("omit");
    expect(captured[1]?.init.cache).toBe("no-store");
    expect(captured[0]?.url).toBe(captured[1]?.url);
  });

  test("stops after one retry when the network keeps failing", async () => {
    let calls = 0;
    const fetch: FetchLike = async () => {
      calls += 1;
      throw new TypeError("offline");
    };

    await expect(fetchInaText(deps(fetch))).rejects.toBeInstanceOf(InaNetworkError);
    expect(calls).toBe(ATTEMPTS_WITH_ONE_RETRY);
  });

  test("does not retry an HTTP error", async () => {
    let calls = 0;
    const fetch: FetchLike = async () => {
      calls += 1;
      return new Response("no", { status: 503 });
    };

    await expect(fetchInaText(deps(fetch))).rejects.toBeInstanceOf(InaHttpError);
    expect(calls).toBe(SINGLE_ATTEMPT);
  });

  test("does not retry an HTTP 404", async () => {
    let calls = 0;
    const fetch: FetchLike = async () => {
      calls += 1;
      return new Response("missing", { status: 404 });
    };

    await expect(fetchInaText(deps(fetch))).rejects.toBeInstanceOf(InaHttpError);
    expect(calls).toBe(SINGLE_ATTEMPT);
  });

  test("a rejected body cancel still throws InaHttpError", async () => {
    const cancelError = new Error("cancel failed");
    let calls = 0;
    const fetch: FetchLike = async () => {
      calls += 1;
      return responseWithFailingCancel(cancelError);
    };
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      await expect(fetchInaText(deps(fetch))).rejects.toBeInstanceOf(InaHttpError);
      expect(calls).toBe(SINGLE_ATTEMPT);
      expect(logged).toHaveBeenCalledWith(cancelError);
    } finally {
      logged.mockRestore();
    }
  });

  test("times out through AbortSignal and retries once", async () => {
    let calls = 0;
    const fetch: FetchLike = async (_url, init) => {
      calls += 1;
      await waitForAbort(init.signal);
      throw new Error("the abort should have rejected first");
    };

    await expect(fetchInaText(deps(fetch, { timeoutMs: SHORT_TIMEOUT_MS }))).rejects.toBeInstanceOf(
      InaTimeoutError,
    );
    expect(calls).toBe(ATTEMPTS_WITH_ONE_RETRY);
  });

  test("does not fetch again when the caller already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    let calls = 0;
    const fetch: FetchLike = async () => {
      calls += 1;
      return new Response(BODY, { status: 200 });
    };

    await expect(fetchInaText(deps(fetch, { signal: controller.signal }))).rejects.toThrow();
    expect(calls).toBe(0);
  });

  test("does not retry when the caller aborts during the request", async () => {
    const controller = new AbortController();
    let calls = 0;
    const fetch: FetchLike = async () => {
      calls += 1;
      controller.abort();
      throw new TypeError("failed");
    };

    await expect(fetchInaText(deps(fetch, { signal: controller.signal }))).rejects.toThrow(
      TypeError,
    );
    expect(calls).toBe(SINGLE_ATTEMPT);
  });

  test("rejects an oversized body before JSON.parse", async () => {
    const parse = vi.spyOn(JSON, "parse");
    try {
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new Uint8Array(64).fill(0x7b));
          controller.close();
        },
      });
      const fetch: FetchLike = async () => new Response(stream, { status: 200 });

      await expect(
        fetchInaText(deps(fetch, { maxBytes: STREAM_CAP_BYTES })),
      ).rejects.toBeInstanceOf(InaBodyTooLargeError);
      expect(parse).not.toHaveBeenCalled();
    } finally {
      parse.mockRestore();
    }
  });

  test("rejects a declared content-length above the cap before reading the JSON", async () => {
    const parse = vi.spyOn(JSON, "parse");
    try {
      const fetch: FetchLike = async () =>
        new Response("[]", { status: 200, headers: { "content-length": "999999" } });

      await expect(
        fetchInaText(deps(fetch, { maxBytes: DECLARED_LENGTH_CAP_BYTES })),
      ).rejects.toBeInstanceOf(InaBodyTooLargeError);
      expect(parse).not.toHaveBeenCalled();
    } finally {
      parse.mockRestore();
    }
  });

  test("accepts a body that is exactly at the cap", async () => {
    const fetch: FetchLike = async () => new Response("[]", { status: 200 });

    await expect(fetchInaText(deps(fetch, { maxBytes: EXACT_CAP_BYTES }))).resolves.toBe("[]");
  });

  test("reports bytes that are not UTF-8 as a payload error", async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array([0xff]));
        controller.close();
      },
    });
    const fetch: FetchLike = async () => new Response(stream, { status: 200 });

    await expect(fetchInaText(deps(fetch, { maxBytes: STREAM_CAP_BYTES }))).rejects.toBeInstanceOf(
      InaPayloadError,
    );
  });

  test("does not retry an oversized body", async () => {
    let calls = 0;
    const fetch: FetchLike = async () => {
      calls += 1;
      return new Response("[]", { status: 200, headers: { "content-length": "999999" } });
    };

    await expect(
      fetchInaText(deps(fetch, { maxBytes: DECLARED_LENGTH_CAP_BYTES })),
    ).rejects.toBeInstanceOf(InaBodyTooLargeError);
    expect(calls).toBe(SINGLE_ATTEMPT);
  });

  test("does not retry a payload that is not UTF-8", async () => {
    let calls = 0;
    const fetch: FetchLike = async () => {
      calls += 1;
      return new Response(invalidUtf8(), { status: 200 });
    };

    await expect(fetchInaText(deps(fetch, { maxBytes: STREAM_CAP_BYTES }))).rejects.toBeInstanceOf(
      InaPayloadError,
    );
    expect(calls).toBe(SINGLE_ATTEMPT);
  });
});

describe("fetchInaText history URL", () => {
  test("uses an injected observations URL and still omits credentials", async () => {
    const captured: Captured[] = [];
    const historyUrl = seriesHistoryUrl(PASO_SERIES_ID, NOW);
    const text = await fetchInaText(
      deps(recordingFetch(captured, BODY), { url: () => historyUrl }),
    );

    expect(text).toBe(BODY);
    expect(captured[0]?.url).toBe(historyUrl);
    expect(captured[0]?.init.credentials).toBe("omit");
    expect(captured[0]?.init.cache).toBe("no-store");
    expect(captured[0]?.init.referrerPolicy).toBe("no-referrer");
    expect(new URL(historyUrl).searchParams.get("timestart")).toBe("2025-10-22");
  });
});

describe("fetchInaText without AbortSignal.any", () => {
  const hangMs = SHORT_TIMEOUT_MS * HANG_TIMEOUT_MULTIPLIER;

  test("fetches when AbortSignal.any is missing and removes the abort listeners", async () => {
    await withoutAbortSignalAny(() =>
      withAbortSpies(async ({ listeners, cleared }) => {
        await expect(fetchLinked(okFetch())).resolves.toBe(BODY);
        expect(listeners.added).toBeGreaterThan(0);
        expect(listeners.removed).toBe(listeners.added);
        expect(cleared).toHaveBeenCalled();
      }),
    );
  });

  test("a timeout still becomes InaTimeoutError when AbortSignal.any is missing", async () => {
    await withoutAbortSignalAny(() =>
      withAbortSpies(async ({ listeners }) => {
        const fetch = hangingFetch(hangMs);
        await expect(fetchLinked(fetch, { timeoutMs: SHORT_TIMEOUT_MS })).rejects.toBeInstanceOf(
          InaTimeoutError,
        );
        expect(listeners.added).toBeGreaterThan(0);
        expect(listeners.removed).toBe(listeners.added);
      }),
    );
  });

  test("an external cancel still aborts when AbortSignal.any is missing", async () => {
    await withoutAbortSignalAny(() =>
      withAbortSpies(async ({ listeners }) => {
        const controller = new AbortController();
        let calls = 0;
        const fetch: FetchLike = async () => {
          calls += 1;
          controller.abort(new DOMException("cancelled", "AbortError"));
          throw controller.signal.reason;
        };
        await expect(fetchLinked(fetch, { signal: controller.signal })).rejects.toThrow(
          "cancelled",
        );
        expect(calls).toBe(SINGLE_ATTEMPT);
        expect(listeners.added).toBeGreaterThan(0);
        expect(listeners.removed).toBe(listeners.added);
      }),
    );
  });
});

async function withAbortSpies(
  run: (spies: { listeners: AbortListenerSpy; cleared: MockInstance }) => Promise<void>,
): Promise<void> {
  const listeners = spyAbortListeners();
  const cleared = vi.spyOn(globalThis, "clearTimeout");
  try {
    await run({ listeners, cleared });
  } finally {
    cleared.mockRestore();
    listeners.restore();
  }
}

function fetchLinked(fetch: FetchLike, extra: Partial<InaRequest> = {}): Promise<string> {
  const controller = new AbortController();
  return fetchInaText(deps(fetch, { signal: controller.signal, ...extra }));
}

function okFetch(): FetchLike {
  return async () => new Response(BODY, { status: 200 });
}

function responseWithFailingCancel(cancelError: Error): Response {
  const stream = new ReadableStream<Uint8Array>({
    async cancel() {
      throw cancelError;
    },
  });
  return new Response(stream, { status: HTTP_ERROR_STATUS });
}

function hangingFetch(hangMs: number): FetchLike {
  return async (_url, init) => {
    await delay(hangMs);
    if (init.signal?.aborted === true) {
      throw init.signal.reason;
    }
    return new Response(BODY, { status: 200 });
  };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function withoutAbortSignalAny(run: () => Promise<void>): Promise<void> {
  const descriptor = Object.getOwnPropertyDescriptor(AbortSignal, "any");
  Object.defineProperty(AbortSignal, "any", {
    configurable: true,
    value: undefined,
    writable: true,
  });
  try {
    await run();
  } finally {
    restoreAbortSignalAny(descriptor);
  }
}

function restoreAbortSignalAny(descriptor: PropertyDescriptor | undefined): void {
  if (descriptor === undefined) {
    return;
  }
  Object.defineProperty(AbortSignal, "any", descriptor);
}

type AbortListenerSpy = {
  added: number;
  removed: number;
  restore: () => void;
};

type AbortListener = EventListenerOrEventListenerObject | null;
type AbortListenerOptions = boolean | AddEventListenerOptions;

function spyAbortListeners(): AbortListenerSpy {
  const proto = AbortSignal.prototype;
  const originalAdd = proto.addEventListener;
  const originalRemove = proto.removeEventListener;
  const counts = { added: 0, removed: 0 };
  proto.addEventListener = countAbortAdds(counts, originalAdd);
  proto.removeEventListener = countAbortRemoves(counts, originalRemove);
  return listenerSpy(counts, () => {
    proto.addEventListener = originalAdd;
    proto.removeEventListener = originalRemove;
  });
}

function countAbortAdds(
  counts: { added: number },
  original: AbortSignal["addEventListener"],
): AbortSignal["addEventListener"] {
  return function (
    this: AbortSignal,
    type: string,
    listener: AbortListener,
    options?: AbortListenerOptions,
  ) {
    if (listener === null) {
      return;
    }
    if (type === "abort") {
      counts.added += 1;
    }
    return original.call(this, type, listener, options);
  };
}

function countAbortRemoves(
  counts: { removed: number },
  original: AbortSignal["removeEventListener"],
): AbortSignal["removeEventListener"] {
  return function (
    this: AbortSignal,
    type: string,
    listener: AbortListener,
    options?: AbortListenerOptions,
  ) {
    if (listener === null) {
      return;
    }
    if (type === "abort") {
      counts.removed += 1;
    }
    return original.call(this, type, listener, options);
  };
}

function listenerSpy(
  counts: { added: number; removed: number },
  restore: () => void,
): AbortListenerSpy {
  return {
    get added() {
      return counts.added;
    },
    get removed() {
      return counts.removed;
    },
    restore,
  };
}

function invalidUtf8(): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array([0xff]));
      controller.close();
    },
  });
}

function recordingFetch(captured: Captured[], body: string): FetchLike {
  return async (url, init) => {
    captured.push({ url, init });
    return new Response(body, { status: 200 });
  };
}

function waitForAbort(signal: AbortSignal | null | undefined): Promise<never> {
  return new Promise((_resolve, reject) => {
    if (signal === undefined || signal === null) {
      reject(new Error("missing AbortSignal"));
      return;
    }
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    signal.addEventListener(
      "abort",
      () => {
        reject(signal.reason);
      },
      { once: true },
    );
  });
}
