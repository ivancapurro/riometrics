import { BlobPreconditionFailedError, get, put } from "@vercel/blob";
import {
  BLOB_ACCESS_PRIVATE,
  BLOB_CACHE_MAX_AGE_SECONDS,
  BLOB_STATE_PATHNAME,
} from "./constants.js";
import { AlertStateError, StateConflictError } from "./errors.js";
import { parseAlertState } from "./state-json.js";
import type {
  AlertStateStore,
  LoadedAlertState,
  SaveAlertStateInput,
  TelegramAlertState,
} from "./types.js";

const CORRUPT_ALERT_STATE_LOG = "Stored alert state is unusable";
const MISSING_ETAG_MESSAGE = "Stored alert state is missing ETag";

export function createVercelBlobStateStore(token: string): AlertStateStore {
  return {
    async load(signal) {
      return await loadState(token, signal);
    },
    async save(input) {
      return await saveState(token, input);
    },
  };
}

async function loadState(token: string, signal: AbortSignal): Promise<LoadedAlertState> {
  const result = await get(BLOB_STATE_PATHNAME, {
    access: BLOB_ACCESS_PRIVATE,
    token,
    abortSignal: signal,
    useCache: false,
  });
  if (result === null) {
    return { state: null, version: null };
  }
  const state =
    result.stream === null ? null : readStoredState(await new Response(result.stream).text());
  const version = requireEtag(result.blob.etag);
  if (state === null) {
    return { state: null, version, recovered: true };
  }
  return { state, version };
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

async function saveState(token: string, input: SaveAlertStateInput): Promise<string> {
  try {
    const result = await put(
      BLOB_STATE_PATHNAME,
      JSON.stringify(input.state),
      putOptions(token, input),
    );
    return requireEtag(result.etag);
  } catch (error) {
    if (error instanceof BlobPreconditionFailedError) {
      throw new StateConflictError({ cause: error });
    }
    throw error;
  }
}

function putOptions(token: string, input: SaveAlertStateInput) {
  const base = {
    access: BLOB_ACCESS_PRIVATE,
    token,
    abortSignal: input.signal,
    addRandomSuffix: false,
    contentType: "application/json",
    cacheControlMaxAge: BLOB_CACHE_MAX_AGE_SECONDS,
  };
  if (input.expectedVersion !== null) {
    return { ...base, allowOverwrite: true, ifMatch: requireEtag(input.expectedVersion) };
  }
  return { ...base, allowOverwrite: false };
}

function requireEtag(etag: string | undefined): string {
  if (typeof etag !== "string" || etag.length === 0) {
    throw new AlertStateError(MISSING_ETAG_MESSAGE);
  }
  return etag;
}
