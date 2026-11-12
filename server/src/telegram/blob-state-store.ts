import { get, put } from "@vercel/blob";
import {
  BLOB_ACCESS_PRIVATE,
  BLOB_CACHE_MAX_AGE_SECONDS,
  BLOB_STATE_PATHNAME,
} from "./constants.js";
import { AlertStateError } from "./errors.js";
import { parseAlertState } from "./state-json.js";
import type { AlertStateStore, TelegramAlertState } from "./types.js";

const CORRUPT_ALERT_STATE_LOG = "Stored alert state is unusable";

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
  return readStoredState(await new Response(result.stream).text());
}

function readStoredState(text: string): TelegramAlertState | null {
  try {
    return parseAlertState(text);
  } catch (error) {
    if (error instanceof AlertStateError) {
      console.error(CORRUPT_ALERT_STATE_LOG);
      return null;
    }
    throw error;
  }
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
