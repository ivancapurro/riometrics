import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { deferredResponse, hang } from "../../test/fetch-stubs";
import { InaBodyTooLargeError, InaNetworkError, InaTimeoutError } from "../errors";
import { fetchInaText } from "../ina-fetch";
import type { FetchLike } from "../types";
import { createUpstreamCache } from "./upstream-cache";

const START = new Date("2026-12-21T22:00:00.000Z");
const FRESH_MS = 300_000;
const REST_MS = 30_000;
const MAX_BYTES = 64;
const URL_A = "https://example.test/a";
const URL_B = "https://example.test/b";
const INIT: RequestInit = { method: "GET" };
const TIME_LIMIT_MS = 8_000;
const GAVE_UP = new DOMException("Nobody needs it", "AbortError");

type Upstream = {
  cached: FetchLike;
  requested: string[];
  /** What each request to the source got, to see which ones were stopped. */
  signals: (AbortSignal | null | undefined)[];
  advance: (ms: number) => void;
};

type Respond = (call: number, signal: AbortSignal | null | undefined) => Promise<Response>;

function upstream(respond: Respond): Upstream {
  const requested: string[] = [];
  const signals: Upstream["signals"] = [];
  let nowMs = START.getTime();
  const cached = createUpstreamCache({
    fetch: async (url, init) => {
      requested.push(url);
      signals.push(init.signal);
      return await respond(requested.length, init.signal);
    },
    now: () => new Date(nowMs),
    freshMs: FRESH_MS,
    failureRestMs: REST_MS,
    maxBytes: MAX_BYTES,
  });
  return {
    cached,
    requested,
    signals,
    advance: (ms) => {
      nowMs += ms;
    },
  };
}

async function textOf(cached: FetchLike, url = URL_A): Promise<string> {
  return await bodyOf(cached(url, INIT));
}

type Caller = {
  answer: Promise<string>;
  giveUp: () => void;
};

function caller(cached: FetchLike): Caller {
  const controller = new AbortController();
  return {
    answer: bodyOf(cached(URL_A, { ...INIT, signal: controller.signal })),
    giveUp: () => controller.abort(GAVE_UP),
  };
}

async function bodyOf(pending: Promise<Response>): Promise<string> {
  const response = await pending;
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

  test("is asked again once five minutes passed since the question, however late it answers", async () => {
    const slow = deferredResponse();
    const { cached, requested, advance } = upstream(async (call) =>
      call === 1 ? await slow.promise : new Response(`body ${call}`),
    );

    const first = textOf(cached);
    advance(FRESH_MS);
    const whileFirstWaits = await textOf(cached);
    slow.resolve(new Response("body 1"));
    await first;
    const afterFirst = await textOf(cached);

    expect([whileFirstWaits, afterFirst]).toEqual(["body 2", "body 2"]);
    expect(requested).toHaveLength(2);
  });

  test("is not handed out again when it took longer than an answer lasts", async () => {
    const slow = deferredResponse();
    const { cached, advance } = upstream(async (call) =>
      call === 1 ? await slow.promise : new Response(`body ${call}`),
    );

    const first = textOf(cached);
    advance(FRESH_MS);
    slow.resolve(new Response("body 1"));
    const answers = [await first, await textOf(cached)];

    expect(answers).toEqual(["body 1", "body 2"]);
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

describe("an answer that was replaced", () => {
  test("is let go, so an instance that lives long does not fill its memory", async () => {
    const { cached, advance } = upstream(async () => new Response("up"));
    const replaced = await askWithOwnInit(cached);
    advance(FRESH_MS);
    await textOf(cached);

    await collectGarbage();

    expect(replaced.deref()).toBeUndefined();
  });

  /** Whatever still holds the first request also holds its answer. */
  async function askWithOwnInit(cached: FetchLike): Promise<WeakRef<RequestInit>> {
    const init: RequestInit = { ...INIT };
    await bodyOf(cached(URL_A, init));
    return new WeakRef(init);
  }

  async function collectGarbage(): Promise<void> {
    setFlagsFromString("--expose-gc");
    const collect: () => void = runInNewContext("gc");
    // A WeakRef keeps its target until the current turn of the event loop ends.
    await new Promise((resolve) => {
      setImmediate(resolve);
    });
    collect();
  }
});

describe("a caller that gives up", () => {
  test("leaves at once, and the others still get the answer", async () => {
    const pending = deferredResponse();
    const { cached, requested, signals } = upstream(() => pending.promise);
    const impatient = caller(cached);
    const patient = caller(cached);

    impatient.giveUp();
    await expect(impatient.answer).rejects.toBe(GAVE_UP);
    const stoppedForAll = signals[0]?.aborted;
    pending.resolve(new Response("shared"));

    expect(await patient.answer).toBe("shared");
    expect(stoppedForAll).toBe(false);
    expect(requested).toHaveLength(1);
  });

  test("does not cut the others when it was the one that asked first or the one that joined", async () => {
    const pending = deferredResponse();
    const { cached, signals } = upstream(() => pending.promise);
    const [first, second, third] = [caller(cached), caller(cached), caller(cached)];

    first.giveUp();
    third.giveUp();
    await Promise.allSettled([first.answer, third.answer]);
    pending.resolve(new Response("shared"));

    expect(await second.answer).toBe("shared");
    expect(signals[0]?.aborted).toBe(false);
  });

  test("does not stop the request for someone who arrives at that same moment", async () => {
    const pending = deferredResponse();
    const { cached, requested, signals } = upstream(() => pending.promise);
    const impatient = caller(cached);

    impatient.giveUp();
    const newcomer = caller(cached);
    await expect(impatient.answer).rejects.toBe(GAVE_UP);
    pending.resolve(new Response("shared"));

    expect(await newcomer.answer).toBe("shared");
    expect(signals.map((signal) => signal?.aborted)).toEqual([false]);
    expect(requested).toHaveLength(1);
  });

  test("stops the request when nobody else waits for it", async () => {
    const { cached, signals } = upstream((_call, signal) => hang(signal));
    const callers = [caller(cached), caller(cached)];

    for (const { giveUp } of callers) {
      giveUp();
    }
    const outcomes = await Promise.allSettled(callers.map(({ answer }) => answer));

    expect(outcomes).toEqual([
      { status: "rejected", reason: GAVE_UP },
      { status: "rejected", reason: GAVE_UP },
    ]);
    expect(signals.map((signal) => signal?.aborted)).toEqual([true]);
  });

  test("changes nothing once it has its answer", async () => {
    const { cached, requested } = upstream(async () => new Response("up"));
    const answered = caller(cached);
    await answered.answer;

    answered.giveUp();

    expect(await textOf(cached)).toBe("up");
    expect(requested).toHaveLength(1);
  });

  test("before asking does not reach the source", async () => {
    const { cached, requested } = upstream(async () => new Response("up"));

    const asked = cached(URL_A, { ...INIT, signal: AbortSignal.abort(GAVE_UP) });

    await expect(asked).rejects.toBe(GAVE_UP);
    expect(requested).toEqual([]);
  });
});

describe("a request that nobody waits for anymore", () => {
  test("is not reused: the next caller asks again", async () => {
    const { cached, requested } = upstream(async (call, signal) =>
      call === 1 ? await hang(signal) : new Response(`body ${call}`),
    );
    const gone = caller(cached);
    gone.giveUp();
    await expect(gone.answer).rejects.toBe(GAVE_UP);

    const next = await textOf(cached);

    expect(next).toBe("body 2");
    expect(requested).toHaveLength(2);
  });

  test("does not replace the next answer, even if the source answers it late", async () => {
    const late = deferredResponse();
    const { cached } = upstream(async (call) =>
      call === 1 ? await late.promise : new Response(`body ${call}`),
    );
    const gone = caller(cached);
    gone.giveUp();
    await expect(gone.answer).rejects.toBe(GAVE_UP);
    const next = await textOf(cached);
    late.resolve(new Response("body 1"));

    const afterwards = await textOf(cached);

    expect([next, afterwards]).toEqual(["body 2", "body 2"]);
  });

  test("does not count as a failure of the source, also when it fails later", async () => {
    const late = deferredResponse();
    const down = async () => new Response("down", { status: 503 });
    const { cached, requested } = upstream(async (call) =>
      call === 1 ? await late.promise : await down(),
    );
    const gone = caller(cached);
    gone.giveUp();
    await expect(gone.answer).rejects.toBe(GAVE_UP);
    late.resolve(await down());

    for (let question = 0; question < 4; question += 1) {
      await cached(URL_A, INIT);
    }

    expect(requested).toHaveLength(3);
  });

  test("does not forgive the failure before it", async () => {
    const { cached, requested } = upstream(async (call, signal) =>
      call === 2 ? await hang(signal) : new Response("down", { status: 503 }),
    );
    await cached(URL_A, INIT);
    const gone = caller(cached);
    gone.giveUp();
    await expect(gone.answer).rejects.toBe(GAVE_UP);

    for (let question = 0; question < 3; question += 1) {
      await cached(URL_A, INIT);
    }

    expect(requested).toHaveLength(3);
  });
});

describe("a source that never answers", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function readSource(cached: FetchLike): Promise<string> {
    return fetchInaText({
      fetch: cached,
      now: () => START,
      timeoutMs: TIME_LIMIT_MS,
      url: () => URL_A,
    });
  }

  test("gets two full tries from its reader, then rests", async () => {
    const { cached, requested, signals } = upstream((_call, signal) => hang(signal));

    const reading = expect(readSource(cached)).rejects.toBeInstanceOf(InaTimeoutError);
    await vi.advanceTimersByTimeAsync(TIME_LIMIT_MS);
    const afterFirstLimit = requested.length;
    await vi.advanceTimersByTimeAsync(TIME_LIMIT_MS);
    await reading;
    const duringRest = readSource(cached);

    await expect(duringRest).rejects.toBeInstanceOf(InaNetworkError);
    expect(afterFirstLimit).toBe(2);
    expect(requested).toHaveLength(2);
    expect(signals.map((signal) => signal?.aborted)).toEqual([true, true]);
  });

  test("fails for everyone at the first caller's limit, and they share the second try", async () => {
    const { cached, requested } = upstream(async (call, signal) =>
      call === 1 ? await hang(signal) : new Response("up"),
    );

    const first = readSource(cached);
    await vi.advanceTimersByTimeAsync(TIME_LIMIT_MS / 2);
    const second = readSource(cached);
    await vi.advanceTimersByTimeAsync(TIME_LIMIT_MS / 2);

    expect(await Promise.all([first, second])).toEqual(["up", "up"]);
    expect(requested).toHaveLength(2);
  });
});
