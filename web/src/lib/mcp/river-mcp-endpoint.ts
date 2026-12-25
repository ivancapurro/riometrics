import { SERVER_FETCH_MAX_BYTES } from "../constants";
import type { FetchLike } from "../types";
import { MCP_SOURCE_FRESH_MS, MCP_SOURCE_REST_MS } from "./mcp-constants";
import { createMcpEndpoint, type McpEndpoint } from "./mcp-endpoint";
import { createRiverMcpServer } from "./river-mcp-server";
import { createUpstreamCache } from "./upstream-cache";

export type RiverMcpEndpointDeps = {
  fetch: FetchLike;
  now: () => Date;
  reportFailure: (errorName: string) => void;
  finishLater: (work: Promise<unknown>) => void;
};

/** One endpoint per instance: every question it gets shares the same upstream answers. */
export function createRiverMcpEndpoint(deps: RiverMcpEndpointDeps): McpEndpoint {
  const { now, reportFailure, finishLater } = deps;
  const fetch = createUpstreamCache({
    fetch: deps.fetch,
    now,
    freshMs: MCP_SOURCE_FRESH_MS,
    failureRestMs: MCP_SOURCE_REST_MS,
    maxBytes: SERVER_FETCH_MAX_BYTES,
  });
  return createMcpEndpoint({
    createServer: () => createRiverMcpServer({ fetch, now, reportFailure, finishLater }),
    reportFailure,
  });
}
