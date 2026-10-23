import assert from "node:assert/strict";
import { test } from "node:test";

import { INA_MAX_BYTES } from "../src/ina/constants.ts";
import { createInaClient, type FetchLike, InaRequestError } from "../src/index.ts";

const RANGE = { timestart: "2026-09-15", timeend: "2026-10-22" };
const TWO_MEBIBYTES = 2 * 1024 * 1024;
const ONE_BYTE = 1;
const ACCENT = "é";
const BYTES_PER_ACCENT = 2;
const JSON_WRAPPER_BYTES = 4;
const ASCII_FILL = "a";
const NO_RETRIES = 0;
const NO_RETRY_DELAY_MS = 0;
const SIZE_LIMIT_MESSAGE = "INA response exceeds the size limit";

test("fetchObservations accepts a multibyte body of exactly 2 MiB", async () => {
  const body = multibyteJsonArray(INA_MAX_BYTES);

  const result = await clientFor(body).fetchObservations(RANGE);

  assert.equal(result.points.length, 0);
  assert.deepEqual(result.skipped, [{ index: 0, reason: "not-an-object" }]);
});

test("fetchObservations rejects a multibyte body one byte over 2 MiB", async () => {
  const body = multibyteJsonArray(INA_MAX_BYTES + ONE_BYTE);

  await assert.rejects(
    () => clientFor(body).fetchObservations(RANGE),
    (error: unknown) => {
      assert.ok(error instanceof InaRequestError);
      assert.equal(error.message, SIZE_LIMIT_MESSAGE);
      return true;
    },
  );
});

function multibyteJsonArray(byteLength: number): string {
  assert.equal(INA_MAX_BYTES, TWO_MEBIBYTES);
  assert.equal(new TextEncoder().encode(ACCENT).byteLength, BYTES_PER_ACCENT);
  const body = jsonArrayOfBytes(byteLength);
  assert.equal(new TextEncoder().encode(body).byteLength, byteLength);
  assert.ok(body.length < INA_MAX_BYTES);
  return body;
}

function jsonArrayOfBytes(byteLength: number): string {
  const payloadBytes = byteLength - JSON_WRAPPER_BYTES;
  const accents = Math.floor(payloadBytes / BYTES_PER_ACCENT);
  const ascii = payloadBytes - accents * BYTES_PER_ACCENT;
  return `["${ACCENT.repeat(accents)}${ASCII_FILL.repeat(ascii)}"]`;
}

function clientFor(body: string) {
  return createInaClient({
    fetch: fetchUndeclared(body),
    maxRetries: NO_RETRIES,
    retryDelayMs: NO_RETRY_DELAY_MS,
  });
}

function fetchUndeclared(body: string): FetchLike {
  return async () => {
    const response = new Response(body, { status: 200 });
    response.headers.delete("content-length");
    if (response.headers.get("content-length") !== null) {
      throw new Error("content-length is still declared");
    }
    return response;
  };
}
