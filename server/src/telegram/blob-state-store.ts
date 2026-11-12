import { get, put } from "@vercel/blob";
import {
  BLOB_ACCESS_PRIVATE,
  BLOB_CACHE_MAX_AGE_SECONDS,
  BLOB_STATE_PATHNAME,
} from "./constants.js";
import { parseAlertState } from "./state-json.js";
import type { AlertStateStore, TelegramAlertState } from "./types.js";

export function createVercelBlobStateStore(token: string): AlertStateStore {
  return {
    async load(signal) {
      return await loadState(token, signal);
    },
    async save(state, signal) {
      await saveState(token, state, signal);
    },
  };
}

async function loadState(token: string, signal: AbortSignal): Promise<TelegramAlertState | null> {
  const result = await get(BLOB_STATE_PATHNAME, {
    access: BLOB_ACCESS_PRIVATE,
    token,
    abortSignal: signal,
    useCache: false,
  });
  if (result === null || result.stream === null) {
    return null;
  }
  return parseAlertState(await new Response(result.stream).text());
}

async function saveState(
  token: string,
  state: TelegramAlertState,
  signal: AbortSignal,
): Promise<void> {
  await put(BLOB_STATE_PATHNAME, JSON.stringify(state), {
    access: BLOB_ACCESS_PRIVATE,
    token,
    abortSignal: signal,
    allowOverwrite: true,
    addRandomSuffix: false,
    contentType: "application/json",
    cacheControlMaxAge: BLOB_CACHE_MAX_AGE_SECONDS,
  });
}
