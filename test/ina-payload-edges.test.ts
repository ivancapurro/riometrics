import assert from "node:assert/strict";
import { test } from "node:test";

import type { FetchLike } from "../src/ina/types.ts";
import { IngestError } from "../src/ingest/errors.ts";
import { createSeries18Source, parseSeries18Body } from "../src/ingest/ina-source.ts";
import {
  EDGE_NOW_ISO,
  LONG_PASSWORD,
  observationJson,
  RANGE_DAY,
  RANGE_START,
  SERIES_18,
  USER_AGENT,
} from "./helpers/edge-fixtures.ts";

const RANGE = { timestart: RANGE_START, timeend: RANGE_DAY };
const SECRET_HEADER = "header-secret-should-not-leak";

test("returns no readings for an empty array", () => {
  const readings = parseSeries18Body("[]");

  assert.deepEqual(readings, []);
});

test("turns a null valor into an empty level and keeps series 18", () => {
  const body = `[${observationJson({ seriesId: String(SERIES_18), timestart: EDGE_NOW_ISO, valor: "null" })}]`;

  const [reading] = parseSeries18Body(body);

  assert.equal(reading?.seriesId, SERIES_18);
  assert.equal(reading?.stationId, SERIES_18);
  assert.equal(reading?.level, "");
  assert.equal(reading?.observedAt, EDGE_NOW_ISO);
});

test("labels a non-object item with its index and an empty level", () => {
  const readings = parseSeries18Body("[1, null]");

  assert.equal(readings.length, 2);
  assert.equal(readings[0]?.raw, "index 0");
  assert.equal(readings[1]?.raw, "index 1");
  assert.equal(readings[0]?.level, "");
  assert.equal(readings[0]?.seriesId, null);
  assert.equal(readings[0]?.stationId, null);
});

test("does not treat a string or fractional series id as series 18", () => {
  const stringId = observationJson({
    seriesId: '"18"',
    timestart: EDGE_NOW_ISO,
    valor: '"1.50"',
  });
  const fractionalId = observationJson({
    seriesId: "18.5",
    timestart: EDGE_NOW_ISO,
    valor: '"1.50"',
  });

  const [fromString] = parseSeries18Body(`[${stringId}]`);
  const [fromFraction] = parseSeries18Body(`[${fractionalId}]`);

  assert.equal(fromString?.seriesId, null);
  assert.equal(fromString?.stationId, null);
  assert.equal(fromString?.level, "1.50");
  assert.equal(fromFraction?.seriesId, null);
  assert.equal(fromFraction?.stationId, null);
});

test("keeps a negative level, an integer, and exponent text as written", () => {
  const negative = observationJson({
    seriesId: String(SERIES_18),
    timestart: EDGE_NOW_ISO,
    valor: "-2.00",
  });
  const integer = observationJson({
    seriesId: String(SERIES_18),
    timestart: EDGE_NOW_ISO,
    valor: "4",
  });
  const exponent = observationJson({
    seriesId: String(SERIES_18),
    timestart: EDGE_NOW_ISO,
    valor: "1.50e1",
  });

  const [negativeReading] = parseSeries18Body(`[${negative}]`);
  const [integerReading] = parseSeries18Body(`[${integer}]`);
  const [exponentReading] = parseSeries18Body(`[${exponent}]`);

  assert.equal(negativeReading?.level, "-2.00");
  assert.equal(integerReading?.level, "4");
  assert.equal(exponentReading?.level, "1.50e1");
});

test("leaves a valor that is already a string unchanged", () => {
  const body = `[${observationJson({ seriesId: String(SERIES_18), timestart: EDGE_NOW_ISO, valor: '"4.10"' })}]`;

  const [reading] = parseSeries18Body(body);

  assert.equal(reading?.level, "4.10");
});

test("reports the HTTP status without the body or a secret response header", async () => {
  const fetchImpl: FetchLike = async () => {
    return new Response(`body ${LONG_PASSWORD}`, {
      status: 502,
      headers: { "x-secret": SECRET_HEADER },
    });
  };
  const source = createSeries18Source({ range: RANGE, fetch: fetchImpl });

  const error = await rejectedFetch(source);

  assert.match(error.message, /502/);
  assert.equal(error.message.includes(LONG_PASSWORD), false);
  assert.equal(error.message.includes(SECRET_HEADER), false);
  assert.equal(error.message.includes("body"), false);
});

test("requests series 18 with the date query and without an authorization header", async () => {
  let requested = "";
  let authorization: string | null = null;
  const fetchImpl: FetchLike = async (input, init) => {
    requested = input;
    authorization = new Headers(init.headers).get("authorization");
    const accept = new Headers(init.headers).get("accept");
    const userAgent = new Headers(init.headers).get("user-agent");
    assert.equal(accept, "application/json");
    assert.equal(userAgent, USER_AGENT);
    assert.ok(init.signal);
    return new Response("[]", { status: 200 });
  };
  const source = createSeries18Source({ range: RANGE, fetch: fetchImpl });

  const readings = await source.fetchReadings(new AbortController().signal);

  assert.deepEqual(readings, []);
  assert.equal(authorization, null);
  assert.equal(requested.includes(`series/${SERIES_18}/observaciones`), true);
  assert.equal(requested.includes(`timestart=${RANGE_START}`), true);
  assert.equal(requested.includes(`timeend=${RANGE_DAY}`), true);
});

async function rejectedFetch(
  source: ReturnType<typeof createSeries18Source>,
): Promise<IngestError> {
  try {
    await source.fetchReadings(new AbortController().signal);
  } catch (error) {
    assert.ok(error instanceof IngestError);
    return error;
  }
  assert.fail("expected IngestError");
}
