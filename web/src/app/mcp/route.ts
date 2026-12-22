import { after } from "next/server";

import { createRiverMcpEndpoint } from "../../lib/mcp/river-mcp-endpoint";

/** The INA gets two tries of 8 s each. Next needs this value written out. */
export const maxDuration = 30;

/** Only POST: MCP without sessions has nothing to serve on GET or DELETE, so Next answers 405. */
export const POST = createRiverMcpEndpoint({
  fetch: async (input, init) => await globalThis.fetch(input, init),
  now: () => new Date(),
  reportFailure: (errorName) => {
    console.warn(`MCP request failed: ${errorName}`);
  },
  finishLater: (work) => after(work),
});
