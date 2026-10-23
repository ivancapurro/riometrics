import assert from "node:assert/strict";
import { test } from "node:test";
import type { FetchLike } from "../src/ina/types.ts";
import { IngestError } from "../src/ingest/errors.ts";
import {
  createSeries18Source,
  parseSeries18Body,
  quoteValorNumbers,
} from "../src/ingest/ina-source.ts";

test("quoteValorNumbers keeps the original decimal digits", () => {
  const body = '[{"series_id":18,"timestart":"2026-10-20T03:00:00.000Z","valor":4.10}]';
  const quoted = quoteValorNumbers(body);
  assert.match(quoted, /"valor":"4.10"/);
  const [reading] = parseSeries18Body(body);
  assert.equal(reading?.level, "4.10");
  assert.equal(reading?.seriesId, 18);
  assert.equal(reading?.stationId, 18);
  assert.equal(reading?.source, "INA");
  assert.equal(reading?.observedAt, "2026-10-20T03:00:00.000Z");
});

test("parseSeries18Body rejects a payload that is not an array", () => {
  assert.throws(() => parseSeries18Body('{"valor":1}'), IngestError);
});

test("createSeries18Source fetches series 18 and passes the abort signal", async () => {
  const urls: string[] = [];
  let sawSignal = false;
  const fetchImpl: FetchLike = async (input, init) => {
    urls.push(input);
    sawSignal = init.signal !== undefined && init.signal !== null;
    const body = '[{"series_id":18,"timestart":"2026-10-20T03:00:00.000Z","valor":3.62}]';
    return new Response(body, { status: 200 });
  };
  const source = createSeries18Source({
    range: { timestart: "2026-10-01", timeend: "2026-10-22" },
    fetch: fetchImpl,
  });

  const readings = await source.fetchReadings(new AbortController().signal);

  assert.equal(sawSignal, true);
  assert.equal(urls.length, 1);
  assert.match(urls[0] ?? "", /series\/18\/observaciones/);
  assert.match(urls[0] ?? "", /timestart=2026-10-01/);
  assert.match(urls[0] ?? "", /timeend=2026-10-22/);
  assert.equal(readings[0]?.level, "3.62");
});

test("createSeries18Source reports the HTTP status and not the body", async () => {
  const fetchImpl: FetchLike = async () => new Response("secret-body", { status: 503 });
  const source = createSeries18Source({
    range: { timestart: "2026-10-01", timeend: "2026-10-22" },
    fetch: fetchImpl,
  });

  await assert.rejects(
    () => source.fetchReadings(new AbortController().signal),
    (error: unknown) => {
      assert.ok(error instanceof IngestError);
      assert.match(error.message, /503/);
      assert.equal(error.message.includes("secret-body"), false);
      return true;
    },
  );
});
