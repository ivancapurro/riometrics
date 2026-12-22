import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { requireCity } from "../../test/builders";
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
import { HISTORY_ERROR_TEXT, INA_UNAVAILABLE_TEXT } from "../constants";
import { seriesHistoryUrl } from "../ina-urls";
import { isRecord } from "../prefectura";
import { CURRENT_HEIGHT_QUERY } from "../river-queries";
import { MCP_CARD_HISTORY_WAIT_MS } from "./mcp-constants";
import type { McpEndpoint } from "./mcp-endpoint";
import { MCP_APPS_EXTENSION, RIVER_CARD_MIME_TYPE, RIVER_CARD_URI } from "./river-card-resource";

const HISTORY_URL = seriesHistoryUrl(requireCity(MCP_CITY).seriesId, MCP_NOW);
const HEIGHT_CALL = {
  method: "tools/call",
  params: { name: CURRENT_HEIGHT_QUERY, arguments: { ciudad: MCP_CITY } },
};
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

describe("a slow history", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("does not hold the height for longer than the wait", async () => {
    const { endpoint } = river(async (url) =>
      url === HISTORY_URL ? await new Promise<Response>(() => undefined) : answerFromSources(url),
    );

    const pending = askHeight(endpoint);
    await vi.advanceTimersByTimeAsync(MCP_CARD_HISTORY_WAIT_MS);
    const result = await pending;

    expect(answerText(result)).toMatchObject({ altura_m: 7.31 });
    expect(cardOf(result)).toMatchObject({ grafico: null });
  });
});
