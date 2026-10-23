import assert from "node:assert/strict";
import { test } from "node:test";

import { INA_MAX_BYTES } from "../src/ina/constants.ts";
import { InaRequestError } from "../src/ina/errors.ts";
import { requestText } from "../src/ina/request-text.ts";
import { INA_USER_AGENT } from "../src/ina/series18-url.ts";
import type { FetchLike } from "../src/ina/types.ts";
import { createSeries18Source } from "../src/ingest/ina-source.ts";

const RANGE = { timestart: "2026-10-15", timeend: "2026-10-22" };
const URL = "https://alerta.ina.gob.ar/a5/obs/puntual/series/18/observaciones";

const transport = {
  userAgent: INA_USER_AGENT,
  timeoutMs: 15_000,
  maxRetries: 2,
  retryDelayMs: 0,
  maxBytes: INA_MAX_BYTES,
};

test("retries HTTP 503 and then accepts 200", async () => {
  let calls = 0;
  const fetchImpl: FetchLike = async () => {
    calls += 1;
    if (calls === 1) {
      return new Response("unavailable", { status: 503 });
    }
    return new Response("[]", { status: 200 });
  };
  const source = createSeries18Source({ range: RANGE, fetch: fetchImpl });

  const readings = await source.fetchReadings(new AbortController().signal);

  assert.equal(calls, 2);
  assert.deepEqual(readings, []);
});

test("does not retry HTTP 404", async () => {
  let calls = 0;
  const fetchImpl: FetchLike = async () => {
    calls += 1;
    return new Response("missing", { status: 404 });
  };
  const source = createSeries18Source({ range: RANGE, fetch: fetchImpl });

  await assert.rejects(
    () => source.fetchReadings(new AbortController().signal),
    (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.match(error.message, /404/);
      assert.equal(error.message.includes("missing"), false);
      return true;
    },
  );
  assert.equal(calls, 1);
});

test("rejects a response whose content-length is over the cap without reading the secret", async () => {
  const fetchImpl: FetchLike = async () => {
    return new Response("secret-body-should-not-leak", {
      status: 200,
      headers: { "content-length": String(INA_MAX_BYTES + 1) },
    });
  };

  await assert.rejects(
    () => requestText(URL, { ...transport, fetch: fetchImpl, maxRetries: 0 }),
    (error: unknown) => {
      assert.ok(error instanceof InaRequestError);
      assert.equal(error.message.includes("secret-body-should-not-leak"), false);
      return true;
    },
  );
});

test("rejects a stream that grows past the cap", async () => {
  const fetchImpl: FetchLike = async () => {
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("secret-stream"));
        controller.close();
      },
    });
    const response = new Response(stream);
    response.headers.delete("content-length");
    return response;
  };

  await assert.rejects(
    () => requestText(URL, { ...transport, fetch: fetchImpl, maxRetries: 0, maxBytes: 4 }),
    (error: unknown) => {
      assert.ok(error instanceof InaRequestError);
      assert.equal(error.message.includes("secret-stream"), false);
      return true;
    },
  );
});

test("times out each attempt", async () => {
  const fetchImpl: FetchLike = (_input, init) =>
    new Promise((_resolve, reject) => {
      const signal = init.signal;
      assert.ok(signal);
      const keepAlive = setInterval(() => {}, 1_000);
      const fail = () => {
        clearInterval(keepAlive);
        reject(signal.reason);
      };
      if (signal.aborted) {
        fail();
        return;
      }
      signal.addEventListener("abort", fail, { once: true });
    });

  await assert.rejects(
    () => requestText(URL, { ...transport, fetch: fetchImpl, timeoutMs: 20, maxRetries: 0 }),
    (error: unknown) => {
      assert.ok(error instanceof InaRequestError);
      assert.ok(error.cause instanceof Error);
      assert.equal(error.cause.name, "TimeoutError");
      return true;
    },
  );
});

test("retries after a timeout and accepts the next response", async () => {
  let calls = 0;
  const fetchImpl: FetchLike = (_input, init) => {
    calls += 1;
    if (calls > 1) {
      return Promise.resolve(new Response("[]", { status: 200 }));
    }
    return new Promise((_resolve, reject) => {
      const signal = init.signal;
      assert.ok(signal);
      const keepAlive = setInterval(() => {}, 1_000);
      const fail = () => {
        clearInterval(keepAlive);
        reject(signal.reason);
      };
      if (signal.aborted) {
        fail();
        return;
      }
      signal.addEventListener("abort", fail, { once: true });
    });
  };

  const response = await requestText(URL, {
    ...transport,
    fetch: fetchImpl,
    timeoutMs: 20,
    maxRetries: 1,
    retryDelayMs: 0,
  });

  assert.equal(calls, 2);
  assert.equal(response.status, 200);
  assert.equal(response.text, "[]");
});

test("stops when the caller aborts during the retry pause", async () => {
  let calls = 0;
  const controller = new AbortController();
  const fetchImpl: FetchLike = async () => {
    calls += 1;
    setTimeout(() => {
      controller.abort();
    }, 20);
    return new Response("unavailable", { status: 503 });
  };

  await assert.rejects(
    () =>
      requestText(URL, {
        ...transport,
        fetch: fetchImpl,
        maxRetries: 1,
        retryDelayMs: 5_000,
        signal: controller.signal,
      }),
    (error: unknown) => {
      assert.ok(error instanceof InaRequestError);
      return true;
    },
  );
  assert.equal(calls, 1);
});
