import { describe, expect, test } from "vitest";

import { deferredResponse } from "../../test/fetch-stubs";
import { InaBodyTooLargeError } from "../errors";
import type { FetchLike } from "../types";
import { createUpstreamCache } from "./upstream-cache";

const START = new Date("2026-12-21T22:00:00.000Z");
const FRESH_MS = 300_000;
const REST_MS = 30_000;
const MAX_BYTES = 64;
const URL_A = "https://example.test/a";
const URL_B = "https://example.test/b";
const INIT: RequestInit = { method: "GET" };

type Upstream = {
  cached: FetchLike;
  requested: string[];
  advance: (ms: number) => void;
};

function upstream(respond: (call: number) => Promise<Response>): Upstream {
  const requested: string[] = [];
  let nowMs = START.getTime();
  const cached = createUpstreamCache({
    fetch: async (url) => {
      requested.push(url);
      return await respond(requested.length);
    },
    now: () => new Date(nowMs),
    freshMs: FRESH_MS,
    failureRestMs: REST_MS,
    maxBytes: MAX_BYTES,
  });
  return {
    cached,
    requested,
    advance: (ms) => {
      nowMs += ms;
    },
  };
}

async function textOf(cached: FetchLike, url = URL_A): Promise<string> {
  const response = await cached(url, INIT);
  return await response.text();
}

describe("a source that answers", () => {
  test("is asked once while its answer is fresh, and each caller gets the whole body", async () => {
    const { cached, requested, advance } = upstream(async (call) => new Response(`body ${call}`));

    const first = await textOf(cached);
    advance(FRESH_MS - 1);
    const second = await textOf(cached);

    expect([first, second]).toEqual(["body 1", "body 1"]);
    expect(requested).toEqual([URL_A]);
  });

  test("is asked again once the answer is old, and the old one is never handed out", async () => {
    const { cached, requested, advance } = upstream(async (call) => new Response(`body ${call}`));

    await textOf(cached);
    advance(FRESH_MS);
    const later = await textOf(cached);

    expect(later).toBe("body 2");
    expect(requested).toHaveLength(2);
  });

  test("is asked once for simultaneous questions", async () => {
    const pending = deferredResponse();
    const { cached, requested } = upstream(() => pending.promise);

    const answers = Promise.all([textOf(cached), textOf(cached), textOf(cached)]);
    pending.resolve(new Response("shared"));

    expect(await answers).toEqual(["shared", "shared", "shared"]);
    expect(requested).toHaveLength(1);
  });

  test("is kept apart from the other sources", async () => {
    const { cached, requested } = upstream(async (call) => new Response(`body ${call}`));

    const answers = [await textOf(cached, URL_A), await textOf(cached, URL_B)];

    expect(answers).toEqual(["body 1", "body 2"]);
    expect(requested).toEqual([URL_A, URL_B]);
  });
});

describe("a source that fails", () => {
  test("gets a second try, then rests before it is asked again", async () => {
    const { cached, requested, advance } = upstream(
      async () => new Response("down", { status: 503 }),
    );

    const statuses: number[] = [];
    for (let question = 0; question < 5; question += 1) {
      statuses.push((await cached(URL_A, INIT)).status);
    }
    const duringRest = requested.length;
    advance(REST_MS);
    await cached(URL_A, INIT);

    expect(statuses).toEqual([503, 503, 503, 503, 503]);
    expect(duringRest).toBe(2);
    expect(requested).toHaveLength(3);
  });

  test("rejects with its own error, also while it rests", async () => {
    const failure = new TypeError("fetch failed");
    const { cached, requested } = upstream(async () => {
      throw failure;
    });

    await expect(cached(URL_A, INIT)).rejects.toBe(failure);
    await expect(cached(URL_A, INIT)).rejects.toBe(failure);
    await expect(cached(URL_A, INIT)).rejects.toBe(failure);

    expect(requested).toHaveLength(2);
  });

  test("serves the good answer when the second try works", async () => {
    const { cached } = upstream(async (call) =>
      call === 1 ? new Response("down", { status: 503 }) : new Response("up"),
    );

    await cached(URL_A, INIT);
    const retried = await textOf(cached);

    expect(retried).toBe("up");
  });

  test("refuses a body over the size limit", async () => {
    const { cached } = upstream(async () => new Response("x".repeat(MAX_BYTES + 1)));

    await expect(cached(URL_A, INIT)).rejects.toBeInstanceOf(InaBodyTooLargeError);
  });
});
