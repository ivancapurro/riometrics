import { describe, expect, test, vi } from "vitest";

import { rawObservation, rawSeries } from "../test/builders";
import {
  InaBodyTooLargeError,
  InaHttpError,
  InaNetworkError,
  InaPayloadError,
  InaTimeoutError,
} from "./errors";
import { fetchSeries18Text, type Series18FetchDeps } from "./ina-fetch";
import type { FetchLike } from "./types";

const NOW = new Date("2026-10-22T18:00:00.000Z");
const BODY = rawSeries([rawObservation({ valorText: "7.77" })]);
const ATTEMPTS_WITH_ONE_RETRY = 2;

type Captured = { url: string; init: RequestInit };

function deps(fetch: FetchLike, extra: Partial<Series18FetchDeps> = {}): Series18FetchDeps {
  return { fetch, now: () => NOW, ...extra };
}

describe("fetchSeries18Text", () => {
  test("omits credentials, stays on https, and sends no referrer", async () => {
    const captured: Captured[] = [];
    const text = await fetchSeries18Text(deps(recordingFetch(captured, BODY)));
    const call = captured[0];

    expect(text).toBe(BODY);
    expect(call?.init.credentials).toBe("omit");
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

    const text = await fetchSeries18Text(deps(fetch));

    expect(text).toBe(BODY);
    expect(calls).toBe(ATTEMPTS_WITH_ONE_RETRY);
    expect(captured[0]?.init.credentials).toBe("omit");
    expect(captured[1]?.init.credentials).toBe("omit");
    expect(captured[0]?.url).toBe(captured[1]?.url);
  });

  test("stops after one retry when the network keeps failing", async () => {
    let calls = 0;
    const fetch: FetchLike = async () => {
      calls += 1;
      throw new TypeError("offline");
    };

    await expect(fetchSeries18Text(deps(fetch))).rejects.toBeInstanceOf(InaNetworkError);
    expect(calls).toBe(ATTEMPTS_WITH_ONE_RETRY);
  });

  test("does not retry an HTTP error", async () => {
    let calls = 0;
    const fetch: FetchLike = async () => {
      calls += 1;
      return new Response("no", { status: 503 });
    };

    await expect(fetchSeries18Text(deps(fetch))).rejects.toBeInstanceOf(InaHttpError);
    expect(calls).toBe(1);
  });

  test("times out through AbortSignal and retries once", async () => {
    let calls = 0;
    const fetch: FetchLike = async (_url, init) => {
      calls += 1;
      await waitForAbort(init.signal);
      throw new Error("the abort should have rejected first");
    };

    await expect(fetchSeries18Text(deps(fetch, { timeoutMs: 20 }))).rejects.toBeInstanceOf(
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

    await expect(fetchSeries18Text(deps(fetch, { signal: controller.signal }))).rejects.toThrow();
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

    await expect(fetchSeries18Text(deps(fetch, { signal: controller.signal }))).rejects.toThrow(
      TypeError,
    );
    expect(calls).toBe(1);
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

      await expect(fetchSeries18Text(deps(fetch, { maxBytes: 16 }))).rejects.toBeInstanceOf(
        InaBodyTooLargeError,
      );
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

      await expect(fetchSeries18Text(deps(fetch, { maxBytes: 100 }))).rejects.toBeInstanceOf(
        InaBodyTooLargeError,
      );
      expect(parse).not.toHaveBeenCalled();
    } finally {
      parse.mockRestore();
    }
  });

  test("accepts a body that is exactly at the cap", async () => {
    const fetch: FetchLike = async () => new Response("[]", { status: 200 });

    await expect(fetchSeries18Text(deps(fetch, { maxBytes: 2 }))).resolves.toBe("[]");
  });

  test("reports bytes that are not UTF-8 as a payload error", async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array([0xff]));
        controller.close();
      },
    });
    const fetch: FetchLike = async () => new Response(stream, { status: 200 });

    await expect(fetchSeries18Text(deps(fetch, { maxBytes: 16 }))).rejects.toBeInstanceOf(
      InaPayloadError,
    );
  });
});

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
