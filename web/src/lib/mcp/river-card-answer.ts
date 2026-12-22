import type { CallToolResult } from "@modelcontextprotocol/server";

import { type QueryFailure, queryCurrentHeight, queryHistory } from "../river-queries";
import type { CurrentHeightAnswer, HistoryAnswer } from "../river-query-answers";
import { MCP_CARD_HISTORY_WAIT_MS } from "./mcp-constants";
import { buildRiverCard, type RiverCard } from "./river-card";
import { RIVER_CARD_LINK } from "./river-card-resource";
import { type ToolRequest, textResult } from "./tool-answer";

type SettledHistory = PromiseSettledResult<HistoryAnswer | QueryFailure>;

/**
 * The height's own text answer, plus the card for chats that can show one. The height never
 * depends on the card: with no history, or with a bug in the card, the text still goes out.
 */
export async function answerWithCard(request: ToolRequest): Promise<CallToolResult> {
  const pendingHistory = Promise.allSettled([queryHistory(request.query)]);
  const height = await queryCurrentHeight(request.query);
  if ("error" in height) {
    return { ...textResult(height), structuredContent: height, _meta: RIVER_CARD_LINK };
  }
  const settled = await settledWithin(pendingHistory, MCP_CARD_HISTORY_WAIT_MS);
  const history = readableHistory(settled?.[0], request);
  return {
    ...textResult(height),
    structuredContent: { ...height, tarjeta: cardOrNull(height, history, request) },
    _meta: RIVER_CARD_LINK,
  };
}

function cardOrNull(
  height: CurrentHeightAnswer,
  history: HistoryAnswer | null,
  { reportFailure }: ToolRequest,
): RiverCard | null {
  try {
    return buildRiverCard({ height, history });
  } catch (error) {
    reportFailure(error);
    return null;
  }
}

function readableHistory(
  settled: SettledHistory | undefined,
  { reportFailure }: ToolRequest,
): HistoryAnswer | null {
  if (settled === undefined) {
    return null;
  }
  if (settled.status === "rejected") {
    reportFailure(settled.reason);
    return null;
  }
  return "error" in settled.value ? null : settled.value;
}

async function settledWithin<Value>(work: Promise<Value>, waitMs: number): Promise<Value | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const expired = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), waitMs);
  });
  try {
    return await Promise.race([work, expired]);
  } finally {
    clearTimeout(timer);
  }
}
