import type { CallToolResult } from "@modelcontextprotocol/server";

import type { RiverQueryRequest } from "../river-queries";

export type ToolRequest = {
  query: RiverQueryRequest;
  reportFailure: (error: unknown) => void;
  /** Keeps the server alive for work that goes on after the answer. */
  finishLater: (work: Promise<unknown>) => void;
};

export function textResult(answer: object): CallToolResult {
  return {
    content: [{ type: "text", text: JSON.stringify(answer) }],
    isError: "error" in answer,
  };
}
