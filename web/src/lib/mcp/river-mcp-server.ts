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
  CURRENT_HEIGHT_QUERY,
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
import { answerWithCard, failureWithCard } from "./river-card-answer";
import { MCP_APPS_EXTENSION, RIVER_CARD_LINK, registerRiverCard } from "./river-card-resource";
import { type ToolRequest, textResult } from "./tool-answer";

export type RiverMcpServerDeps = {
  fetch: FetchLike;
  now: () => Date;
  reportFailure: (errorName: string) => void;
  finishLater: (work: Promise<unknown>) => void;
};

type RemoteTool = {
  query: RiverQuery;
  inputSchema: StandardSchemaWithJSON;
  answer: (request: ToolRequest) => Promise<CallToolResult>;
  /** What the caller gets when `answer` breaks in a way nobody expected. */
  failure: () => CallToolResult;
  meta?: Record<string, unknown>;
};

const CITY_ARGUMENT = "ciudad";
const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

/** Nothing changes while the server runs. */
const CAPABILITIES = {
  tools: { listChanged: false },
  resources: { listChanged: false },
  extensions: { [MCP_APPS_EXTENSION]: {} },
};

/** Compiled once: the SDK asks for a new server on every request. */
const REMOTE_TOOLS: readonly RemoteTool[] = RIVER_QUERIES.map(remoteTool);

/**
 * The same queries, names and answers as the page's WebMCP tools (specs/020-webmcp). The current
 * height also brings a card, for chats that can show one.
 */
export function createRiverMcpServer(deps: RiverMcpServerDeps): McpServer {
  const server = new McpServer(
    { name: MCP_SERVER_NAME, title: MCP_SERVER_TITLE, version: MCP_SERVER_VERSION },
    { instructions: MCP_INSTRUCTIONS, capabilities: CAPABILITIES },
  );
  for (const tool of REMOTE_TOOLS) {
    const { name, title, description } = tool.query;
    server.registerTool(
      name,
      {
        title,
        description,
        inputSchema: tool.inputSchema,
        annotations: { title, ...READ_ONLY },
        _meta: tool.meta,
      },
      async (input: unknown) => await answerTool(tool, input, deps),
    );
  }
  registerRiverCard(server);
  return server;
}

function remoteTool(query: RiverQuery): RemoteTool {
  const inputSchema = fromJsonSchema(remoteInputSchema(query.inputSchema));
  if (query.name === CURRENT_HEIGHT_QUERY) {
    return {
      query,
      inputSchema,
      answer: answerWithCard,
      failure: failureWithCard,
      meta: RIVER_CARD_LINK,
    };
  }
  return {
    query,
    inputSchema,
    answer: async (request) => textResult(await query.run(request.query)),
    failure: () => textResult({ error: MCP_FAILURE_TEXT }),
  };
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
  tool: RemoteTool,
  input: unknown,
  deps: RiverMcpServerDeps,
): Promise<CallToolResult> {
  const reportFailure = (error: unknown) =>
    deps.reportFailure(error instanceof Error ? error.name : typeof error);
  try {
    return await tool.answer({
      query: { input, deps: queryDeps(deps) },
      reportFailure,
      finishLater: deps.finishLater,
    });
  } catch (error) {
    reportFailure(error);
    return tool.failure();
  }
}

function queryDeps({ fetch, now }: RiverMcpServerDeps): RiverQueryDeps {
  return { fetch, now, timeoutMs: SERVER_FETCH_TIMEOUT_MS, readPage: noOpenPage };
}

/** A page that never loaded: every query goes to the sources. */
function noOpenPage(): PageRiver {
  return { city: defaultCity(), view: loadingPageView(), prefectura: { kind: "loading" } };
}
