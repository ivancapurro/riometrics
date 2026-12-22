import type { CallToolResult } from "@modelcontextprotocol/server";

import { CITY_OFFICIAL_REFERRAL_TEXT, UNOFFICIAL_NOTICE_TEXT } from "../constants";
import { type QueryFailure, queryCurrentHeight, queryHistory } from "../river-queries";
import type { CurrentHeightAnswer, HistoryAnswer } from "../river-query-answers";
import { MCP_CARD_HISTORY_WAIT_MS, MCP_FAILURE_TEXT } from "./mcp-constants";
import { buildRiverCard, type RiverCard } from "./river-card";
import { RIVER_CARD_LINK } from "./river-card-resource";
import { type ToolRequest, textResult } from "./tool-answer";

type SettledHistory = PromiseSettledResult<HistoryAnswer | QueryFailure>;

/**
 * The height's own text answer, plus the card for chats that can show one. The height never
 * depends on the card: with no history, or with a bug in the card, the text still goes out.
 */
export async function answerWithCard(received: ToolRequest): Promise<CallToolResult> {
  const request = atOneInstant(received);
  const pendingHistory = settledHistory(request);
  const height = await queryCurrentHeight(request.query);
  if ("error" in height) {
    leaveForLater(pendingHistory, request);
    return { ...textResult(height), structuredContent: height, _meta: RIVER_CARD_LINK };
  }
  const settled = await arrivedWithin(pendingHistory, MCP_CARD_HISTORY_WAIT_MS);
  if (settled === null) {
    leaveForLater(pendingHistory, request);
  }
  const history = settled === null ? null : readableHistory(settled, request);
  return {
    ...textResult(height),
    structuredContent: { ...height, tarjeta: cardOrNull(height, history, request) },
    _meta: RIVER_CARD_LINK,
  };
}

/** The chat opens the card before it knows that the question failed, so the card says it too. */
export function failureWithCard(): CallToolResult {
  const failure = { error: MCP_FAILURE_TEXT };
  return {
    ...textResult(failure),
    structuredContent: {
      ...failure,
      aviso: `${UNOFFICIAL_NOTICE_TEXT} ${CITY_OFFICIAL_REFERRAL_TEXT}`,
    },
    _meta: RIVER_CARD_LINK,
  };
}

/** Both queries read the same clock, so they ask for the same days. */
function atOneInstant(request: ToolRequest): ToolRequest {
  const { query } = request;
  const instant = query.deps.now();
  return { ...request, query: { ...query, deps: { ...query.deps, now: () => instant } } };
}

async function settledHistory({ query }: ToolRequest): Promise<SettledHistory> {
  const [settled] = await Promise.allSettled([queryHistory(query)]);
  return settled;
}

/**
 * The history that nobody waits for is not aborted: other questions may share its request in the
 * upstream cache. It ends with its own timeout, and leaves the chart ready for the next question.
 */
function leaveForLater(
  pendingHistory: Promise<SettledHistory>,
  { finishLater, reportFailure }: ToolRequest,
): void {
  try {
    finishLater(reportRejection(pendingHistory, reportFailure));
  } catch (error) {
    reportFailure(error);
  }
}

async function reportRejection(
  pendingHistory: Promise<SettledHistory>,
  reportFailure: ToolRequest["reportFailure"],
): Promise<void> {
  const settled = await pendingHistory;
  if (settled.status === "rejected") {
    reportFailure(settled.reason);
  }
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
  settled: SettledHistory,
  { reportFailure }: ToolRequest,
): HistoryAnswer | null {
  if (settled.status === "rejected") {
    reportFailure(settled.reason);
    return null;
  }
  return "error" in settled.value ? null : settled.value;
}

async function arrivedWithin<Value>(work: Promise<Value>, waitMs: number): Promise<Value | null> {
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
