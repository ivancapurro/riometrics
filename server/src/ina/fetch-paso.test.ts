import { afterEach, describe, expect, test, vi } from "vitest";
import type { FetchLike } from "../types.js";
import { INA_MAX_BYTES } from "./constants.js";
import { InaBodyTooLargeError, InaHttpError, InaNetworkError, InaTimeoutError } from "./errors.js";
import { fetchPasoReadings } from "./fetch-paso.js";

const FIXED_NOW = new Date("2026-10-28T17:00:00.000Z");

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("fetchPasoReadings", () => {
  test("throws InaHttpError on non-OK HTTP status", async () => {
    const fetchImpl: FetchLike = async () => new Response("upstream error", { status: 502 });

    await expect(
      fetchPasoReadings(new AbortController().signal, {
        fetch: fetchImpl,
        now: () => FIXED_NOW,
      }),
    ).rejects.toMatchObject({
      name: InaHttpError.name,
      status: 502,
    });
  });

  test("throws InaNetworkError on network failure", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new TypeError("network down");
    };

    await expect(
      fetchPasoReadings(new AbortController().signal, {
        fetch: fetchImpl,
        now: () => FIXED_NOW,
      }),
    ).rejects.toBeInstanceOf(InaNetworkError);
  });

  test("throws InaTimeoutError when the request exceeds timeoutMs", async () => {
    vi.useFakeTimers();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener(
          "abort",
          () => {
            reject(new Error("aborted"));
          },
          { once: true },
        );
      });

    const pending = fetchPasoReadings(new AbortController().signal, {
      fetch: fetchImpl,
      now: () => FIXED_NOW,
      timeoutMs: 100,
    });
    const assertion = expect(pending).rejects.toBeInstanceOf(InaTimeoutError);
    await vi.advanceTimersByTimeAsync(100);
    await assertion;
  });

  test("propagates caller abort without wrapping it as a timeout", async () => {
    const controller = new AbortController();
    const abortError = new DOMException("Aborted", "AbortError");
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener(
          "abort",
          () => {
            reject(abortError);
          },
          { once: true },
        );
      });

    const pending = fetchPasoReadings(controller.signal, {
      fetch: fetchImpl,
      now: () => FIXED_NOW,
    });
    controller.abort();

    await expect(pending).rejects.toBe(abortError);
  });

  test("throws InaBodyTooLargeError when the response body exceeds the size cap", async () => {
    const oversized = new Uint8Array(INA_MAX_BYTES + 1);
    const fetchImpl: FetchLike = async () => new Response(oversized, { status: 200 });

    await expect(
      fetchPasoReadings(new AbortController().signal, {
        fetch: fetchImpl,
        now: () => FIXED_NOW,
      }),
    ).rejects.toBeInstanceOf(InaBodyTooLargeError);
  });
});
