import { describe, expect, test } from "vitest";

import {
  answerFromSources,
  earlierRequest,
  latestRequest,
  MCP_CITY,
  resultOf,
  river,
  SECRET_BODY,
  sourcesDown,
} from "../../test/river-mcp";
import { CITIES, INA_UNAVAILABLE_TEXT, PREFECTURA_SOURCE } from "../constants";
import { isRecord } from "../prefectura";
import { RIVER_QUERIES } from "../river-queries";
import {
  MCP_FAILURE_TEXT,
  MCP_INSTRUCTIONS,
  MCP_MAX_BODY_BYTES,
  MCP_SOURCE_FRESH_MS,
} from "./mcp-constants";
import type { McpEndpoint } from "./mcp-endpoint";
import { createRiverMcpEndpoint } from "./river-mcp-endpoint";

const CURRENT_HEIGHT = "consultar_altura_actual";
const HISTORY = "consultar_historial_altura";
const EARLIER_REVISIONS = ["2025-03-26", "2025-06-18", "2025-11-25"];
/** The INA for the height, the INA for the card's chart, and Prefectura. */
const SOURCES_PER_HEIGHT = 3;
const NOTICE = "No es una alerta oficial.";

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
            {
              method: "tools/call",
              params: { name: CURRENT_HEIGHT, arguments: { ciudad: MCP_CITY } },
            },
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

    const answer = await callTool(endpoint, CURRENT_HEIGHT, { ciudad: MCP_CITY });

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

      const answer = await callTool(endpoint, name, { ciudad: MCP_CITY });

      expect(answer.isError).toBe(false);
      expect(answer.text).toContain(NOTICE);
    },
  );

  test("says there is no data, and gives no height, when both sources fail", async () => {
    const { endpoint } = river(sourcesDown);

    const answer = await callTool(endpoint, CURRENT_HEIGHT, { ciudad: MCP_CITY });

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

    const answer = await callTool(endpoint, CURRENT_HEIGHT, { ciudad: MCP_CITY });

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
      finishLater: () => undefined,
    });

    const answer = await callTool(endpoint, CURRENT_HEIGHT, { ciudad: MCP_CITY });

    expect(answer).toEqual({ isError: true, text: JSON.stringify({ error: MCP_FAILURE_TEXT }) });
    expect(failures).toEqual(["RangeError"]);
  });
});

describe("abuse", () => {
  test("many questions reach the sources once while the answers are fresh", async () => {
    const { endpoint, requested, advance } = river();
    const ask = () => callTool(endpoint, CURRENT_HEIGHT, { ciudad: MCP_CITY });

    await Promise.all(Array.from({ length: 30 }, ask));
    const whileFresh = requested.length;
    advance(MCP_SOURCE_FRESH_MS);
    await ask();

    expect(whileFresh).toBe(SOURCES_PER_HEIGHT);
    expect(requested).toHaveLength(2 * SOURCES_PER_HEIGHT);
  });

  test.each([
    { reason: "no city", input: {} },
    { reason: "a city outside the catalog", input: { ciudad: "../admin" } },
    { reason: "an unknown argument", input: { ciudad: MCP_CITY, url: "https://example.test" } },
    { reason: "a period the page does not offer", input: { ciudad: MCP_CITY, dias: 9999 } },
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
