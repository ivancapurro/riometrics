import type { CallToolResult } from "@modelcontextprotocol/server";

import { CITY_OFFICIAL_REFERRAL_TEXT, UNOFFICIAL_NOTICE_TEXT } from "../constants";
import { type CitySnapshot, loadCitySnapshot } from "../load-city-snapshot";
import { queryCurrentHeight, queryHistory, type SnapshotLoader } from "../river-queries";
import type { CurrentHeightAnswer, HistoryAnswer } from "../river-query-answers";
import { MCP_CARD_HISTORY_WAIT_MS, MCP_FAILURE_TEXT } from "./mcp-constants";
import { buildRiverCard, type RiverCard } from "./river-card";
import { RIVER_CARD_LINK } from "./river-card-resource";
import { type ToolRequest, textResult } from "./tool-answer";

/**
 * The height's own text answer, plus the card for chats that can show one. The height never
 * depends on the card: with no history, or with a bug in the card, the text still goes out.
 */
export async function answerWithCard(received: ToolRequest): Promise<CallToolResult> {
  const request = asOneQuestion(received);
  const cancellation = new AbortController();
  const pendingHeight = queryCurrentHeight(request.query);
  const pendingHistory = historyForCard(request, cancellation.signal);
  try {
    const height = await pendingHeight;
    if ("error" in height) {
      return { ...textResult(height), structuredContent: height, _meta: RIVER_CARD_LINK };
    }
    const history = await arrivedWithin(pendingHistory, MCP_CARD_HISTORY_WAIT_MS);
    return {
      ...textResult(height),
      structuredContent: { ...height, tarjeta: cardOrNull(height, history, request) },
      _meta: RIVER_CARD_LINK,
    };
  } finally {
    cancellation.abort();
    await pendingHistory; // Ends at once when cancelled: no work goes on after the answer.
  }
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

/**
 * Both queries read the same clock, so they ask for the same days, and the same snapshot, so the
 * current height is read from the sources and parsed once.
 */
function asOneQuestion(request: ToolRequest): ToolRequest {
  const { query } = request;
  const instant = query.deps.now();
  const loadSnapshot = loadOnce(query.deps.loadSnapshot ?? loadCitySnapshot);
  return {
    ...request,
    query: { ...query, deps: { ...query.deps, now: () => instant, loadSnapshot } },
  };
}

/** For one question, which names one city. The height asks first, so no one can cancel it. */
function loadOnce(load: SnapshotLoader): SnapshotLoader {
  let loading: Promise<CitySnapshot> | undefined;
  return async (deps) => {
    loading ??= load(deps);
    return await loading;
  };
}

/** Null with no history, whether it failed or was cancelled. It never rejects. */
async function historyForCard(
  { query, reportFailure }: ToolRequest,
  signal: AbortSignal,
): Promise<HistoryAnswer | null> {
  try {
    const history = await queryHistory({ ...query, signal });
    return "error" in history ? null : history;
  } catch (error) {
    if (!signal.aborted || error !== signal.reason) {
      reportFailure(error);
    }
    return null;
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
