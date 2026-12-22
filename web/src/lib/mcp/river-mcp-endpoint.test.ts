import { describe, expect, test } from "vitest";

import { rawObservation, rawSeries, readNovember3ForecastFixture } from "../../test/builders";
import {
  CITIES,
  INA_CALIBRADOS_PATH,
  INA_UNAVAILABLE_TEXT,
  PREFECTURA_API_PATH,
  PREFECTURA_SOURCE,
} from "../constants";
import { isRecord } from "../prefectura";
import { RIVER_QUERIES } from "../river-queries";
import type { FetchLike } from "../types";
import {
  MCP_FAILURE_TEXT,
  MCP_INSTRUCTIONS,
  MCP_MAX_BODY_BYTES,
  MCP_SOURCE_FRESH_MS,
} from "./mcp-constants";
import type { McpEndpoint } from "./mcp-endpoint";
import { createRiverMcpEndpoint } from "./river-mcp-endpoint";

const ENDPOINT_URL = "https://riometrics.vercel.app/mcp";
const NOW = new Date("2026-11-03T15:00:00.000Z");
const PASO = "paso-de-la-patria";
const CURRENT_HEIGHT = "consultar_altura_actual";
const HISTORY = "consultar_historial_altura";
const LATEST_REVISION = "2026-07-28";
const EARLIER_REVISIONS = ["2025-03-26", "2025-06-18", "2025-11-25"];
const NOTICE = "No es una alerta oficial.";
const SECRET_BODY = "UPSTREAM_SECRET_SENTINEL";

type River = {
  endpoint: McpEndpoint;
  requested: string[];
  advance: (ms: number) => void;
};

function river(respond: (url: string) => Response = answerFromSources): River {
  const requested: string[] = [];
  let nowMs = NOW.getTime();
  const fetch: FetchLike = async (url) => {
    requested.push(url);
    return respond(url);
  };
  const endpoint = createRiverMcpEndpoint({
    fetch,
    now: () => new Date(nowMs),
    reportFailure: () => undefined,
  });
  return {
    endpoint,
    requested,
    advance: (ms) => {
      nowMs += ms;
    },
  };
}

function answerFromSources(url: string): Response {
  if (url.endsWith(PREFECTURA_API_PATH)) {
    return new Response(prefecturaBody());
  }
  if (url.includes(INA_CALIBRADOS_PATH)) {
    return new Response(readNovember3ForecastFixture());
  }
  return new Response(
    rawSeries([
      rawObservation({ timestart: "2026-11-02T03:00:00.000Z", valorText: "7.35" }),
      rawObservation({ timestart: "2026-11-03T03:00:00.000Z", valorText: "7.27" }),
    ]),
  );
}

function prefecturaBody(): string {
  return JSON.stringify({
    source: PREFECTURA_SOURCE,
    stations: {
      [PASO]: {
        height_m: 7.31,
        observed_at_art: "2026-11-03T11:00:00-03:00",
        prefectura_id: "120",
      },
    },
    gauges: {
      itati: {
        height_m: 7.6,
        estado: "BAJA",
        variation_m: -0.03,
        observed_at_art: "2026-11-03T11:00:00-03:00",
      },
    },
  });
}

function sourcesDown(): Response {
  return new Response(SECRET_BODY, { status: 503 });
}

type Message = { method: string; params?: Record<string, unknown> };

function earlierRequest(message: Message, headers: Record<string, string> = {}): Request {
  return new Request(ENDPOINT_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      ...headers,
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, ...message }),
  });
}

/** The 2026-07-28 revision has no handshake: each request carries its version and client. */
function latestRequest(message: Message, name?: string): Request {
  const meta = {
    "io.modelcontextprotocol/protocolVersion": LATEST_REVISION,
    "io.modelcontextprotocol/clientInfo": { name: "test", version: "1.0.0" },
    "io.modelcontextprotocol/clientCapabilities": {},
  };
  return earlierRequest(
    { method: message.method, params: { ...message.params, _meta: meta } },
    {
      "mcp-protocol-version": LATEST_REVISION,
      "mcp-method": message.method,
      ...(name === undefined ? {} : { "mcp-name": name }),
    },
  );
}

async function resultOf(response: Response): Promise<Record<string, unknown>> {
  const text = await response.text();
  const json = response.headers.get("content-type")?.includes("text/event-stream")
    ? eventData(text)
    : text;
  const message: unknown = JSON.parse(json);
  if (!isRecord(message) || !isRecord(message.result)) {
    throw new Error(`Expected a JSON-RPC result, got ${json}`);
  }
  return message.result;
}

function eventData(events: string): string {
  const line = events.split("\n").find((entry) => entry.startsWith("data: "));
  if (line === undefined) {
    throw new Error(`Expected an event with data, got ${events}`);
  }
  return line.slice("data: ".length);
}

type ToolAnswer = { isError: unknown; text: string };

async function callTool(
  endpoint: McpEndpoint,
  name: string,
  input: Record<string, unknown>,
): Promise<ToolAnswer> {
  const params = { name, arguments: input };
  const result = await resultOf(
    await endpoint(latestRequest({ method: "tools/call", params }, name)),
  );
  const content = Array.isArray(result.content) ? result.content[0] : undefined;
  if (!isRecord(content) || typeof content.text !== "string") {
    throw new Error("Expected a text answer");
  }
  return { isError: result.isError, text: content.text };
}

describe("the tools", () => {
  test("are the page's four queries, read-only, and ask for the city", async () => {
    const { endpoint, requested } = river();

    const { tools } = await resultOf(await endpoint(latestRequest({ method: "tools/list" })));

    expect(tools).toEqual(
      RIVER_QUERIES.map((query) =>
        expect.objectContaining({
          name: query.name,
          title: query.title,
          description: query.description,
          inputSchema: expect.objectContaining({
            required: ["ciudad"],
            additionalProperties: false,
            properties: expect.objectContaining({
              ciudad: {
                type: "string",
                enum: CITIES.map((city) => city.slug),
                description: "Ciudad a consultar.",
              },
            }),
          }),
          annotations: expect.objectContaining({ readOnlyHint: true, destructiveHint: false }),
        }),
      ),
    );
    expect(requested).toEqual([]);
  });

  test.each(EARLIER_REVISIONS)(
    "a client on revision %s can start and call one",
    async (version) => {
      const { endpoint } = river();
      const clientInfo = { name: "test", version: "1.0.0" };

      const started = await resultOf(
        await endpoint(
          earlierRequest({
            method: "initialize",
            params: { protocolVersion: version, capabilities: {}, clientInfo },
          }),
        ),
      );
      const called = await resultOf(
        await endpoint(
          earlierRequest(
            { method: "tools/call", params: { name: CURRENT_HEIGHT, arguments: { ciudad: PASO } } },
            { "mcp-protocol-version": version },
          ),
        ),
      );

      expect(started).toMatchObject({ protocolVersion: version, instructions: MCP_INSTRUCTIONS });
      expect(called.isError).toBe(false);
    },
  );
});

describe("an answer", () => {
  test("has the page's height with its source, ART time, levels, staleness and notice", async () => {
    const { endpoint } = river();

    const answer = await callTool(endpoint, CURRENT_HEIGHT, { ciudad: PASO });

    expect(answer.isError).toBe(false);
    expect(JSON.parse(answer.text)).toMatchObject({
      ciudad: "Paso de la Patria",
      altura_m: 7.31,
      fecha: "2026-11-03",
      hora_art: "11:00",
      fuente: PREFECTURA_SOURCE,
      nivel_alerta_m: 6.5,
      nivel_evacuacion_m: 7,
      dato_viejo: false,
      aviso: expect.stringContaining(NOTICE),
    });
  });

  test.each(RIVER_QUERIES.map((query) => query.name))(
    "%s works with no open page",
    async (name) => {
      const { endpoint } = river();

      const answer = await callTool(endpoint, name, { ciudad: PASO });

      expect(answer.isError).toBe(false);
      expect(answer.text).toContain(NOTICE);
    },
  );

  test("says there is no data, and gives no height, when both sources fail", async () => {
    const { endpoint } = river(sourcesDown);

    const answer = await callTool(endpoint, CURRENT_HEIGHT, { ciudad: PASO });

    expect(answer.isError).toBe(true);
    expect(JSON.parse(answer.text)).toMatchObject({
      error: INA_UNAVAILABLE_TEXT,
      aviso: expect.stringContaining(NOTICE),
    });
    expect(answer.text).not.toContain("altura_m");
    expect(answer.text).not.toContain(SECRET_BODY);
  });

  test("marks the reading as old when the sources stopped publishing", async () => {
    const { endpoint, advance } = river();
    const threeDaysMs = 3 * 24 * 60 * 60 * 1_000;
    advance(threeDaysMs);

    const answer = await callTool(endpoint, CURRENT_HEIGHT, { ciudad: PASO });

    expect(JSON.parse(answer.text)).toMatchObject({
      dato_viejo: true,
      aviso_dato_viejo: expect.stringContaining("Dato viejo"),
    });
  });

  test("hides an unexpected error from the caller and reports only its name", async () => {
    const failures: string[] = [];
    const endpoint = createRiverMcpEndpoint({
      fetch: async (url) => answerFromSources(url),
      now: () => {
        throw new RangeError(SECRET_BODY);
      },
      reportFailure: (errorName) => failures.push(errorName),
    });

    const answer = await callTool(endpoint, CURRENT_HEIGHT, { ciudad: PASO });

    expect(answer).toEqual({ isError: true, text: JSON.stringify({ error: MCP_FAILURE_TEXT }) });
    expect(failures).toEqual(["RangeError"]);
  });
});

describe("abuse", () => {
  test("many questions reach the sources once while the answers are fresh", async () => {
    const { endpoint, requested, advance } = river();
    const ask = () => callTool(endpoint, CURRENT_HEIGHT, { ciudad: PASO });

    await Promise.all(Array.from({ length: 30 }, ask));
    const whileFresh = requested.length;
    advance(MCP_SOURCE_FRESH_MS);
    await ask();

    expect(whileFresh).toBe(2);
    expect(requested).toHaveLength(4);
  });

  test.each([
    { reason: "no city", input: {} },
    { reason: "a city outside the catalog", input: { ciudad: "../admin" } },
    { reason: "an unknown argument", input: { ciudad: PASO, url: "https://example.test" } },
    { reason: "a period the page does not offer", input: { ciudad: PASO, dias: 9999 } },
  ])("refuses $reason without asking the sources", async ({ input }) => {
    const { endpoint, requested } = river();

    const answer = await callTool(endpoint, HISTORY, input);

    expect(answer.isError).toBe(true);
    expect(requested).toEqual([]);
  });

  test("refuses a body over the size limit", async () => {
    const { endpoint } = river();
    const padding = "x".repeat(MCP_MAX_BODY_BYTES);

    const response = await endpoint(earlierRequest({ method: "ping", params: { padding } }));

    expect(response.status).toBe(413);
  });

  test.each([
    { origin: "null", status: 403 },
    { origin: "file://", status: 403 },
    { origin: "https://claude.ai", status: 200 },
  ])(
    "answers $status to the origin $origin, with no CORS permission",
    async ({ origin, status }) => {
      const { endpoint } = river();

      const response = await endpoint(earlierRequest({ method: "tools/list" }, { origin }));

      expect(response.status).toBe(status);
      expect(response.headers.get("access-control-allow-origin")).toBeNull();
    },
  );

  test("keeps no stream open for a caller that wants to listen", async () => {
    const { endpoint } = river();
    const params = { notifications: { toolsListChanged: true } };

    const response = await endpoint(latestRequest({ method: "subscriptions/listen", params }));

    expect(response.headers.get("content-type")).toContain("application/json");
    expect(await response.text()).toContain("Subscription limit reached");
  });
});
