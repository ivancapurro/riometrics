import {
  createMcpHandler,
  type McpServerFactory,
  type SdkLogger,
} from "@modelcontextprotocol/server";

import { MCP_MAX_BODY_BYTES } from "./mcp-constants";

export type McpEndpointDeps = {
  createServer: McpServerFactory;
  /** Gets the kind of failure only: a message could quote what the caller sent. */
  reportFailure: (errorName: string) => void;
};

export type McpEndpoint = (request: Request) => Promise<Response>;

const FORBIDDEN_STATUS = 403;
const WEB_PROTOCOLS: readonly string[] = ["https:", "http:"];
const SILENT_LOGGER: SdkLogger = { debug: ignore, warn: ignore };

/** Serves MCP over HTTP with no session: both the 2026-07-28 revision and the earlier ones. */
export function createMcpEndpoint(deps: McpEndpointDeps): McpEndpoint {
  const handler = createMcpHandler(deps.createServer, {
    responseMode: "json",
    maxRequestBodySize: MCP_MAX_BODY_BYTES,
    // The tools never change while the server runs, so no caller needs an open stream.
    maxSubscriptions: 0,
    logger: SILENT_LOGGER,
    onerror: (error) => {
      deps.reportFailure(error.name);
    },
  });
  return async (request) => {
    if (!hasValidOrigin(request)) {
      return new Response(null, { status: FORBIDDEN_STATUS });
    }
    return await handler.fetch(request);
  };
}

/**
 * MCP asks servers to refuse an invalid Origin, which protects servers on a private network.
 * This one is public, has no session and changes nothing, so any well-formed web origin is
 * valid. Without CORS headers, a page on another site still cannot read the answer.
 */
function hasValidOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin === null) {
    return true;
  }
  return URL.canParse(origin) && WEB_PROTOCOLS.includes(new URL(origin).protocol);
}

function ignore(): void {}
