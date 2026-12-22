import {
  type CallToolResult,
  fromJsonSchema,
  McpServer,
  type StandardSchemaWithJSON,
} from "@modelcontextprotocol/server";

import { defaultCity } from "../cities";
import { SERVER_FETCH_TIMEOUT_MS } from "../constants";
import { isRecord } from "../prefectura";
import { loadingPageView } from "../river-page-view";
import {
  type PageRiver,
  RIVER_QUERIES,
  type RiverQuery,
  type RiverQueryDeps,
} from "../river-queries";
import type { FetchLike } from "../types";
import {
  MCP_CITY_DESCRIPTION,
  MCP_FAILURE_TEXT,
  MCP_INSTRUCTIONS,
  MCP_SERVER_NAME,
  MCP_SERVER_TITLE,
  MCP_SERVER_VERSION,
} from "./mcp-constants";

export type RiverMcpServerDeps = {
  fetch: FetchLike;
  now: () => Date;
  reportFailure: (errorName: string) => void;
};

type RemoteTool = {
  query: RiverQuery;
  inputSchema: StandardSchemaWithJSON;
};

const CITY_ARGUMENT = "ciudad";
const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

/** Compiled once: the SDK asks for a new server on every request. */
const REMOTE_TOOLS: readonly RemoteTool[] = RIVER_QUERIES.map((query) => ({
  query,
  inputSchema: fromJsonSchema(remoteInputSchema(query.inputSchema)),
}));

/** The same queries, names and answers as the page's WebMCP tools (specs/020-webmcp). */
export function createRiverMcpServer(deps: RiverMcpServerDeps): McpServer {
  const server = new McpServer(
    { name: MCP_SERVER_NAME, title: MCP_SERVER_TITLE, version: MCP_SERVER_VERSION },
    { instructions: MCP_INSTRUCTIONS, capabilities: { tools: { listChanged: false } } },
  );
  for (const { query, inputSchema } of REMOTE_TOOLS) {
    const { name, title, description } = query;
    server.registerTool(
      name,
      { title, description, inputSchema, annotations: { title, ...READ_ONLY } },
      async (input: unknown) => await answerTool(query, input, deps),
    );
  }
  return server;
}

/** With no open page there is no city to fall back on, so the caller has to name one. */
function remoteInputSchema(schema: RiverQuery["inputSchema"]): Record<string, unknown> {
  const properties = isRecord(schema.properties) ? schema.properties : {};
  const city = isRecord(properties[CITY_ARGUMENT]) ? properties[CITY_ARGUMENT] : {};
  return {
    ...schema,
    properties: {
      ...properties,
      [CITY_ARGUMENT]: { ...city, description: MCP_CITY_DESCRIPTION },
    },
    required: [CITY_ARGUMENT],
  };
}

async function answerTool(
  query: RiverQuery,
  input: unknown,
  deps: RiverMcpServerDeps,
): Promise<CallToolResult> {
  try {
    return toResult(await query.run({ input, deps: queryDeps(deps) }));
  } catch (error) {
    deps.reportFailure(error instanceof Error ? error.name : typeof error);
    return toResult({ error: MCP_FAILURE_TEXT });
  }
}

function queryDeps({ fetch, now }: RiverMcpServerDeps): RiverQueryDeps {
  return { fetch, now, timeoutMs: SERVER_FETCH_TIMEOUT_MS, readPage: noOpenPage };
}

/** A page that never loaded: every query goes to the sources. */
function noOpenPage(): PageRiver {
  return { city: defaultCity(), view: loadingPageView(), prefectura: { kind: "loading" } };
}

function toResult(answer: object): CallToolResult {
  return {
    content: [{ type: "text", text: JSON.stringify(answer) }],
    isError: "error" in answer,
  };
}
