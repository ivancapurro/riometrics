import assert from "node:assert/strict";
import { test } from "node:test";

import { createInaClient, type FetchLike, InaParseError, InaRequestError } from "../src/index.ts";

const RANGE = { timestart: "2026-09-15", timeend: "2026-10-22" };
const SERIES_18_URL =
  "https://alerta.ina.gob.ar/a5/obs/puntual/series/18/observaciones?timestart=2026-09-15&timeend=2026-10-22";

test("fetchObservations requests series 18 with both dates", async () => {
  const urls: string[] = [];
  const now = new Date("2026-10-22T18:00:00.000Z");
  const fetchImpl: FetchLike = async (input, init) => {
    urls.push(input);
    const headers = new Headers(init.headers);
    assert.equal(headers.get("user-agent"), "riometrics (github.com/ivancapurro/riometrics)");
    assert.equal(headers.get("accept"), "application/json");
    assert.ok(init.signal);
    return new Response(JSON.stringify([{ timestart: "2026-10-22T03:00:00.000Z", valor: 7.77 }]), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };

  const client = createInaClient({ fetch: fetchImpl, now: () => now, retryDelayMs: 0 });
  const result = await client.fetchObservations(RANGE);

  assert.deepEqual(urls, [SERIES_18_URL]);
  assert.equal(result.points.length, 1);
  assert.equal(result.points[0]?.levelM, 7.77);
  assert.equal(result.points[0]?.source, "INA");
  assert.equal(result.points[0]?.stationId, 18);
  assert.equal(result.points[0]?.observedAt.toISOString(), "2026-10-22T03:00:00.000Z");
  assert.equal(result.points[0]?.fetchedAt.toISOString(), now.toISOString());
  assert.deepEqual(result.skipped, []);
});

test("fetchObservations throws InaRequestError on a non-2xx response", async () => {
  let calls = 0;
  const fetchImpl: FetchLike = async () => {
    calls += 1;
    return new Response("Faltan parámetros", { status: 400 });
  };
  const client = createInaClient({ fetch: fetchImpl, retryDelayMs: 0 });

  await assert.rejects(
    () => client.fetchObservations(RANGE),
    (error: unknown) => {
      assert.ok(error instanceof InaRequestError);
      assert.equal(error.status, 400);
      assert.match(error.message, /400/);
      assert.match(error.message, /Faltan parámetros/);
      return true;
    },
  );
  assert.equal(calls, 1);
});

test("fetchObservations throws InaRequestError when the body is not JSON", async () => {
  let calls = 0;
  const fetchImpl: FetchLike = async () => {
    calls += 1;
    return new Response("<html>", { status: 200 });
  };
  const client = createInaClient({ fetch: fetchImpl, retryDelayMs: 0, maxRetries: 2 });

  await assert.rejects(
    () => client.fetchObservations({ timestart: "2026-10-22", timeend: "2026-10-22" }),
    (error: unknown) => {
      assert.ok(error instanceof InaRequestError);
      assert.match(error.message, /JSON/);
      return true;
    },
  );
  assert.equal(calls, 1);
});

test("fetchObservations retries a transient network failure", async () => {
  let calls = 0;
  const fetchImpl: FetchLike = async () => {
    calls += 1;
    if (calls === 1) {
      throw new TypeError("fetch failed");
    }
    return new Response("[]", { status: 200 });
  };
  const client = createInaClient({ fetch: fetchImpl, maxRetries: 1, retryDelayMs: 0 });

  const result = await client.fetchObservations({
    timestart: "2026-10-22",
    timeend: "2026-10-22",
  });

  assert.equal(calls, 2);
  assert.deepEqual(result.points, []);
  assert.deepEqual(result.skipped, []);
});

test("fetchObservations retries a transient HTTP 503", async () => {
  let calls = 0;
  const fetchImpl: FetchLike = async () => {
    calls += 1;
    if (calls === 1) {
      return new Response("unavailable", { status: 503 });
    }
    return new Response("[]", { status: 200 });
  };
  const client = createInaClient({ fetch: fetchImpl, maxRetries: 1, retryDelayMs: 0 });

  const result = await client.fetchObservations({
    timestart: "2026-10-22",
    timeend: "2026-10-22",
  });

  assert.equal(calls, 2);
  assert.deepEqual(result.points, []);
});

test("fetchObservations throws InaRequestError when the timeout aborts the request", async () => {
  let calls = 0;
  const fetchImpl: FetchLike = (_input, init) =>
    new Promise((_resolve, reject) => {
      calls += 1;
      const signal = init.signal;
      assert.ok(signal);
      // AbortSignal.timeout does not keep the event loop alive on its own.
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
  const client = createInaClient({
    fetch: fetchImpl,
    timeoutMs: 20,
    maxRetries: 0,
    retryDelayMs: 0,
  });

  await assert.rejects(
    () => client.fetchObservations({ timestart: "2026-10-22", timeend: "2026-10-22" }),
    (error: unknown) => {
      assert.ok(error instanceof InaRequestError);
      assert.ok(error.cause instanceof Error);
      assert.equal(error.cause.name, "TimeoutError");
      return true;
    },
  );
  assert.equal(calls, 1);
});

test("fetchObservations throws InaRequestError after HTTP 503 retries are exhausted", async () => {
  let calls = 0;
  const fetchImpl: FetchLike = async () => {
    calls += 1;
    return new Response("unavailable", { status: 503 });
  };
  const client = createInaClient({ fetch: fetchImpl, maxRetries: 2, retryDelayMs: 0 });

  await assert.rejects(
    () => client.fetchObservations({ timestart: "2026-10-22", timeend: "2026-10-22" }),
    (error: unknown) => {
      assert.ok(error instanceof InaRequestError);
      assert.equal(error.status, 503);
      assert.match(error.message, /503/);
      return true;
    },
  );
  assert.equal(calls, 3);
});

test("fetchObservations throws InaParseError when the JSON payload is not an array", async () => {
  const fetchImpl: FetchLike = async () => new Response("{}", { status: 200 });
  const client = createInaClient({ fetch: fetchImpl, maxRetries: 1, retryDelayMs: 0 });

  await assert.rejects(
    () => client.fetchObservations({ timestart: "2026-10-22", timeend: "2026-10-22" }),
    InaParseError,
  );
});

test("fetchObservations throws after transient failures are exhausted", async () => {
  let calls = 0;
  const fetchImpl: FetchLike = async () => {
    calls += 1;
    throw new TypeError("fetch failed");
  };
  const client = createInaClient({ fetch: fetchImpl, maxRetries: 1, retryDelayMs: 0 });

  await assert.rejects(
    () => client.fetchObservations({ timestart: "2026-10-22", timeend: "2026-10-22" }),
    (error: unknown) => {
      assert.ok(error instanceof InaRequestError);
      assert.ok(error.cause instanceof TypeError);
      return true;
    },
  );
  assert.equal(calls, 2);
});

test("fetchObservations rejects a range whose timestart is after timeend", async () => {
  let calls = 0;
  const fetchImpl: FetchLike = async () => {
    calls += 1;
    return new Response("[]", { status: 200 });
  };
  const client = createInaClient({ fetch: fetchImpl, retryDelayMs: 0 });

  await assert.rejects(
    () => client.fetchObservations({ timestart: "2026-10-22", timeend: "2026-09-15" }),
    InaRequestError,
  );
  assert.equal(calls, 0);
});

test("fetchObservations requires both YYYY-MM-DD dates before calling fetch", async () => {
  let calls = 0;
  const fetchImpl: FetchLike = async () => {
    calls += 1;
    return new Response("[]", { status: 200 });
  };
  const client = createInaClient({ fetch: fetchImpl, retryDelayMs: 0 });

  await assert.rejects(
    () => client.fetchObservations({ timestart: "", timeend: "2026-10-22" }),
    InaRequestError,
  );
  await assert.rejects(
    () => client.fetchObservations({ timestart: "2026-10-22", timeend: "22-10-2026" }),
    InaRequestError,
  );
  await assert.rejects(
    () => client.fetchObservations({ timestart: "2026-02-31", timeend: "2026-10-22" }),
    InaRequestError,
  );
  assert.equal(calls, 0);
});

test("fetchObservations says YYYY-MM-DD when the date format is wrong", async () => {
  let calls = 0;
  const fetchImpl: FetchLike = async () => {
    calls += 1;
    return new Response("[]", { status: 200 });
  };
  const client = createInaClient({ fetch: fetchImpl, retryDelayMs: 0 });

  await assert.rejects(
    () => client.fetchObservations({ timestart: "22-10-2026", timeend: "2026-10-22" }),
    (error: unknown) => {
      assert.ok(error instanceof InaRequestError);
      assert.equal(error.message, "INA timestart must be YYYY-MM-DD");
      return true;
    },
  );
  assert.equal(calls, 0);
});

test("fetchObservations says a real calendar date when the day does not exist", async () => {
  let calls = 0;
  const fetchImpl: FetchLike = async () => {
    calls += 1;
    return new Response("[]", { status: 200 });
  };
  const client = createInaClient({ fetch: fetchImpl, retryDelayMs: 0 });

  await assert.rejects(
    () => client.fetchObservations({ timestart: "2026-02-31", timeend: "2026-10-22" }),
    (error: unknown) => {
      assert.ok(error instanceof InaRequestError);
      assert.equal(error.message, "INA timestart must be a real calendar date");
      return true;
    },
  );
  assert.equal(calls, 0);
});
