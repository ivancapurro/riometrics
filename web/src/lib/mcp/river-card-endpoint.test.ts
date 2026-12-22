import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { rawObservation, rawSeries, requireCity } from "../../test/builders";
import { deferredResponse, hang } from "../../test/fetch-stubs";
import {
  answerFromSources,
  earlierRequest,
  latestRequest,
  MCP_CITY,
  MCP_NOW,
  resultOf,
  river,
  SECRET_BODY,
  sourcesDown,
} from "../../test/river-mcp";
import {
  CITY_OFFICIAL_REFERRAL_TEXT,
  HISTORY_EMPTY_PERIOD_TEXT,
  HISTORY_ERROR_TEXT,
  INA_UNAVAILABLE_TEXT,
  PREFECTURA_API_PATH,
  SERVER_FETCH_TIMEOUT_MS,
  UNOFFICIAL_NOTICE_TEXT,
} from "../constants";
import { seriesHistoryUrl, seriesObservationsUrl } from "../ina-urls";
import { isRecord } from "../prefectura";
import { loadingPageView } from "../river-page-view";
import { CURRENT_HEIGHT_QUERY, type RiverQueryDeps } from "../river-queries";
import { MCP_CARD_HISTORY_WAIT_MS, MCP_FAILURE_TEXT, MCP_SOURCE_REST_MS } from "./mcp-constants";
import type { McpEndpoint } from "./mcp-endpoint";
import { CHART_MISMATCH_TEXT } from "./river-card";
import { answerWithCard } from "./river-card-answer";
import { MCP_APPS_EXTENSION, RIVER_CARD_MIME_TYPE, RIVER_CARD_URI } from "./river-card-resource";
import { createRiverMcpEndpoint } from "./river-mcp-endpoint";

const HISTORY_URL = seriesHistoryUrl(requireCity(MCP_CITY).seriesId, MCP_NOW);
const HEIGHT_URL = seriesObservationsUrl(requireCity(MCP_CITY).seriesId, MCP_NOW);
const HISTORY_QUERY = "consultar_historial_altura";
const HEIGHT_CALL = {
  method: "tools/call",
  params: { name: CURRENT_HEIGHT_QUERY, arguments: { ciudad: MCP_CITY } },
};
const DAYS_BEFORE_THE_PERIOD = 40;
const READ_CARD = { method: "resources/read", params: { uri: RIVER_CARD_URI } };
const CARD_LINK = expect.objectContaining({ ui: { resourceUri: RIVER_CARD_URI } });

async function askHeight(endpoint: McpEndpoint): Promise<Record<string, unknown>> {
  return await resultOf(await endpoint(latestRequest(HEIGHT_CALL, CURRENT_HEIGHT_QUERY)));
}

function answerText(result: Record<string, unknown>): unknown {
  const [content]: unknown[] = Array.isArray(result.content) ? result.content : [];
  if (!isRecord(content) || typeof content.text !== "string") {
    throw new Error("Expected a text answer");
  }
  return JSON.parse(content.text);
}

function cardOf(result: Record<string, unknown>): Record<string, unknown> | null {
  const { structuredContent } = result;
  const card = isRecord(structuredContent) ? structuredContent.tarjeta : undefined;
  return isRecord(card) ? card : null;
}

describe("finding the card", () => {
  test("only the current height names it", async () => {
    const { endpoint } = river();

    const { tools } = await resultOf(await endpoint(latestRequest({ method: "tools/list" })));

    const withCard = (Array.isArray(tools) ? tools : []).filter((tool) => isRecord(tool._meta));
    expect(withCard).toEqual([
      expect.objectContaining({ name: CURRENT_HEIGHT_QUERY, _meta: CARD_LINK }),
    ]);
  });

  test("a client that starts is told that the server has cards", async () => {
    const { endpoint } = river();
    const params = {
      protocolVersion: "2025-11-25",
      capabilities: {},
      clientInfo: { name: "test", version: "1.0.0" },
    };

    const started = await resultOf(
      await endpoint(earlierRequest({ method: "initialize", params })),
    );

    expect(started.capabilities).toMatchObject({
      resources: {},
      extensions: { [MCP_APPS_EXTENSION]: {} },
    });
  });

  test.each([
    { revision: "2025", request: earlierRequest(READ_CARD) },
    { revision: "2026-07-28", request: latestRequest(READ_CARD, RIVER_CARD_URI) },
  ])("a client on revision $revision reads it without asking the sources", async ({ request }) => {
    const { endpoint, requested } = river();

    const { contents } = await resultOf(await endpoint(request));

    expect(contents).toEqual([
      {
        uri: RIVER_CARD_URI,
        mimeType: RIVER_CARD_MIME_TYPE,
        text: expect.stringMatching(/^<!DOCTYPE html>[\s\S]*ui\/initialize[\s\S]*<\/html>\n$/),
        _meta: { ui: { csp: {}, prefersBorder: false } },
      },
    ]);
    expect(requested).toEqual([]);
  });
});

describe("the height's answer", () => {
  test("brings the card beside the same text as before", async () => {
    const { endpoint } = river();

    const result = await askHeight(endpoint);

    const text = answerText(result);
    expect(text).toMatchObject({ altura_m: 7.31 });
    expect(text).not.toHaveProperty("tarjeta");
    expect(result.structuredContent).toMatchObject({ altura_m: 7.31 });
    expect(cardOf(result)).toMatchObject({ grafico: { lineas: [expect.any(String)] } });
    expect(result._meta).toEqual(CARD_LINK);
  });

  test("keeps the height, with no chart, when the history fails", async () => {
    const { endpoint, failures } = river((url) =>
      url === HISTORY_URL ? sourcesDown() : answerFromSources(url),
    );

    const result = await askHeight(endpoint);

    expect(result.isError).toBe(false);
    expect(answerText(result)).toMatchObject({ altura_m: 7.31 });
    expect(cardOf(result)).toMatchObject({ grafico: null, sin_grafico: HISTORY_ERROR_TEXT });
    expect(failures).toEqual([]);
  });

  test("has an error and no card when both sources fail", async () => {
    const { endpoint } = river(sourcesDown);

    const result = await askHeight(endpoint);

    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({ error: INA_UNAVAILABLE_TEXT });
    expect(cardOf(result)).toBeNull();
    expect(JSON.stringify(result)).not.toContain(SECRET_BODY);
  });
});

describe("two INA answers that were renewed apart", () => {
  test("give the height with no chart, instead of a line that ends at another height", async () => {
    const morning = rawObservation({ timestart: "2026-11-03T12:00:00.000Z", valorText: "7.27" });
    const noon = rawObservation({ timestart: "2026-11-03T15:00:00.000Z", valorText: "7.40" });
    let historyBody: string | null = null;
    const { endpoint, advance } = river((url) => {
      if (url.endsWith(PREFECTURA_API_PATH)) {
        return sourcesDown();
      }
      if (url === HISTORY_URL) {
        return historyBody === null ? sourcesDown() : new Response(historyBody);
      }
      return new Response(rawSeries([morning]));
    });
    await askHeight(endpoint);
    historyBody = rawSeries([morning, noon]);
    advance(MCP_SOURCE_REST_MS);

    const result = await askHeight(endpoint);

    expect(answerText(result)).toMatchObject({ altura_m: 7.27 });
    expect(cardOf(result)).toMatchObject({ grafico: null, sin_grafico: CHART_MISMATCH_TEXT });
  });

  test("give no chart either when the height is from before the chart's period", async () => {
    const observed = new Date(MCP_NOW);
    observed.setUTCDate(observed.getUTCDate() - DAYS_BEFORE_THE_PERIOD);
    const body = rawSeries([
      rawObservation({ timestart: observed.toISOString(), valorText: "7.27" }),
    ]);
    const { endpoint } = river((url) =>
      url.endsWith(PREFECTURA_API_PATH) ? sourcesDown() : new Response(body),
    );

    const result = await askHeight(endpoint);

    expect(answerText(result)).toMatchObject({ altura_m: 7.27, dato_viejo: true });
    expect(cardOf(result)).toMatchObject({
      grafico: null,
      sin_grafico: HISTORY_EMPTY_PERIOD_TEXT,
    });
  });
});

describe("an unexpected error", () => {
  test("reaches the card with its notice, and keeps the text of always", async () => {
    const failures: string[] = [];
    const endpoint = createRiverMcpEndpoint({
      fetch: async (url) => answerFromSources(url),
      now: () => {
        throw new RangeError(SECRET_BODY);
      },
      reportFailure: (errorName) => failures.push(errorName),
      finishLater: () => undefined,
    });

    const result = await askHeight(endpoint);

    expect(answerText(result)).toEqual({ error: MCP_FAILURE_TEXT });
    expect(result.structuredContent).toEqual({
      error: MCP_FAILURE_TEXT,
      aviso: `${UNOFFICIAL_NOTICE_TEXT} ${CITY_OFFICIAL_REFERRAL_TEXT}`,
    });
    expect(result._meta).toEqual(CARD_LINK);
    expect(failures).toEqual(["RangeError"]);
  });
});

describe("a slow history", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("does not hold the height for longer than the wait", async () => {
    const { endpoint, unfinished } = river(async (url, signal) =>
      url === HISTORY_URL ? await hang(signal) : answerFromSources(url),
    );

    const pending = askHeight(endpoint);
    await vi.advanceTimersByTimeAsync(MCP_CARD_HISTORY_WAIT_MS);
    const result = await pending;

    expect(answerText(result)).toMatchObject({ altura_m: 7.31 });
    expect(cardOf(result)).toMatchObject({ grafico: null, sin_grafico: HISTORY_ERROR_TEXT });
    expect(unfinished).toHaveLength(1);
  });

  test("goes on after the answer, and the next question has its chart", async () => {
    const late = deferredResponse();
    const historySignals: (AbortSignal | null | undefined)[] = [];
    const { endpoint, unfinished } = river(async (url, signal) => {
      if (url !== HISTORY_URL) {
        return answerFromSources(url);
      }
      historySignals.push(signal);
      return await late.promise;
    });
    const first = askHeight(endpoint);
    await vi.advanceTimersByTimeAsync(MCP_CARD_HISTORY_WAIT_MS);
    await first;
    late.resolve(answerFromSources(HISTORY_URL));
    await Promise.all(unfinished);

    const second = await askHeight(endpoint);

    expect(cardOf(second)).toMatchObject({ grafico: { lineas: [expect.any(String)] } });
    expect(historySignals.map((signal) => signal?.aborted)).toEqual([false]);
  });

  test("ends at its own time limits when the INA never answers", async () => {
    const historySignals: (AbortSignal | null | undefined)[] = [];
    const { endpoint, unfinished, failures } = river(async (url, signal) => {
      if (url !== HISTORY_URL) {
        return answerFromSources(url);
      }
      historySignals.push(signal);
      return await hang(signal);
    });
    const pending = askHeight(endpoint);
    await vi.advanceTimersByTimeAsync(MCP_CARD_HISTORY_WAIT_MS);
    await pending;

    await vi.advanceTimersByTimeAsync(2 * SERVER_FETCH_TIMEOUT_MS);
    await Promise.all(unfinished);

    expect(historySignals.map((signal) => signal?.aborted)).toEqual([true, true]);
    expect(failures).toEqual([]);
  });

  test("still reports a bug that shows up after the answer", async () => {
    const broken = new RangeError(SECRET_BODY);
    const reported: unknown[] = [];
    const unfinished: Promise<unknown>[] = [];
    const late = deferredResponse();
    const clock = new Date(MCP_NOW);
    const pending = answerWithCard({
      query: {
        input: { ciudad: MCP_CITY },
        deps: {
          ...closedPage(),
          now: () => clock,
          fetch: async (url) => (url === HISTORY_URL ? await late.promise : answerFromSources(url)),
        },
      },
      reportFailure: (error) => reported.push(error),
      finishLater: (work) => unfinished.push(work),
    });
    await vi.advanceTimersByTimeAsync(MCP_CARD_HISTORY_WAIT_MS);
    const result = await pending;
    vi.spyOn(clock, "getTime").mockImplementation(() => {
      throw broken;
    });
    late.resolve(answerFromSources(HISTORY_URL));
    await Promise.all(unfinished);

    expect(answerText(result)).toMatchObject({ altura_m: 7.31 });
    expect(reported).toEqual([broken]);
  });

  test("does not break the answer when the server cannot stay alive for it", async () => {
    const refused = new Error("outside a request");
    const reported: unknown[] = [];

    const pending = answerWithCard({
      query: {
        input: { ciudad: MCP_CITY },
        deps: {
          ...closedPage(),
          fetch: async (url, { signal }) =>
            url === HISTORY_URL ? await hang(signal) : answerFromSources(url),
        },
      },
      reportFailure: (error) => reported.push(error),
      finishLater: () => {
        throw refused;
      },
    });
    await vi.advanceTimersByTimeAsync(MCP_CARD_HISTORY_WAIT_MS);

    expect(answerText(await pending)).toMatchObject({ altura_m: 7.31 });
    expect(reported).toEqual([refused]);
  });

  test("goes on for another question that still waits for it", async () => {
    const late = deferredResponse();
    const { endpoint, requested } = river(async (url) =>
      url === HISTORY_URL ? await late.promise : answerFromSources(url),
    );
    const first = askHeight(endpoint);
    await vi.advanceTimersByTimeAsync(MCP_CARD_HISTORY_WAIT_MS - 1_000);
    const second = askHeight(endpoint);
    await vi.advanceTimersByTimeAsync(1_000);
    const withoutChart = await first;
    late.resolve(answerFromSources(HISTORY_URL));

    const withChart = await second;

    expect(cardOf(withoutChart)).toMatchObject({ grafico: null });
    expect(cardOf(withChart)).toMatchObject({ grafico: { lineas: [expect.any(String)] } });
    expect(requested.filter((url) => url === HISTORY_URL)).toHaveLength(1);
  });
});

describe("a height with no data", () => {
  test("does not take the history from another question that waits for it", async () => {
    const late = deferredResponse();
    const { endpoint, requested } = river(async (url) =>
      url === HISTORY_URL ? await late.promise : sourcesDown(),
    );
    const historyCall = {
      method: "tools/call",
      params: { name: HISTORY_QUERY, arguments: { ciudad: MCP_CITY } },
    };
    const history = endpoint(latestRequest(historyCall, HISTORY_QUERY));

    const height = await askHeight(endpoint);
    late.resolve(answerFromSources(HISTORY_URL));
    const historyResult = await resultOf(await history);

    expect(height.isError).toBe(true);
    expect(historyResult.isError).toBe(false);
    expect(requested.filter((url) => url === HISTORY_URL)).toHaveLength(1);
  });

  test("stops its history before it answers", async () => {
    const histories: (AbortSignal | null | undefined)[] = [];
    const { endpoint, failures, unfinished } = river(async (url, signal) => {
      if (url !== HISTORY_URL) {
        return sourcesDown();
      }
      histories.push(signal);
      return await hang(signal);
    });

    const result = await askHeight(endpoint);

    expect(result.structuredContent).toMatchObject({ error: INA_UNAVAILABLE_TEXT });
    expect(histories.map((signal) => signal?.aborted)).toEqual([true]);
    expect(unfinished).toEqual([]);
    expect(failures).toEqual([]);
  });

  test("still reports a bug in the history that nobody expected", async () => {
    const broken = new RangeError(SECRET_BODY);
    const reported: unknown[] = [];

    const result = await answerWithCard({
      query: {
        input: cityWithBrokenDays(broken),
        deps: { ...closedPage(), fetch: async () => sourcesDown() },
      },
      reportFailure: (error) => reported.push(error),
      finishLater: () => undefined,
    });

    expect(result.isError).toBe(true);
    expect(reported).toEqual([broken]);
  });
});

describe("the height and its history", () => {
  test("read the current height once between the two", async () => {
    const requested: string[] = [];

    const result = await answerWithCard({
      query: {
        input: { ciudad: MCP_CITY },
        deps: {
          ...closedPage(),
          fetch: async (url) => {
            requested.push(url);
            return answerFromSources(url);
          },
        },
      },
      reportFailure: () => undefined,
      finishLater: () => undefined,
    });

    expect(cardOf(result)).toMatchObject({ grafico: { lineas: [expect.any(String)] } });
    expect(requested.filter((url) => url === HEIGHT_URL)).toHaveLength(1);
    expect(requested.filter((url) => url.endsWith(PREFECTURA_API_PATH))).toHaveLength(1);
  });
});

function closedPage(): Pick<RiverQueryDeps, "now" | "readPage"> {
  return {
    now: () => MCP_NOW,
    readPage: () => ({
      city: requireCity(MCP_CITY),
      view: loadingPageView(),
      prefectura: { kind: "loading" },
    }),
  };
}

/** Only the history reads the days, so only the history breaks. */
function cityWithBrokenDays(broken: Error): object {
  return {
    ciudad: MCP_CITY,
    get dias(): number {
      throw broken;
    },
  };
}
