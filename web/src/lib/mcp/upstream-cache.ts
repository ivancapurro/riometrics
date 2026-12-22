import { readCappedBytes } from "../read-capped-body";
import type { FetchLike } from "../types";

export type UpstreamCacheDeps = {
  fetch: FetchLike;
  now: () => Date;
  freshMs: number;
  /** How long a source rests after failing twice in a row. */
  failureRestMs: number;
  maxBytes: number;
};

type StoredResponse = {
  status: number;
  bytes: Uint8Array<ArrayBuffer>;
};

type CacheEntry = {
  outcome: Promise<StoredResponse>;
  /** Infinity while the request is on its way, so simultaneous questions share it. */
  reusableUntilMs: number;
  failures: number;
};

const PENDING = Number.POSITIVE_INFINITY;
/** One failure stays retryable: the INA loader retries once on its own. */
const FAILURES_BEFORE_REST = 2;

/**
 * A fetch that keeps each source's answer for `freshMs`, in this instance's memory.
 * It never hands out an older answer: past `freshMs` it asks the source again and waits.
 */
export function createUpstreamCache(deps: UpstreamCacheDeps): FetchLike {
  const entries = new Map<string, CacheEntry>();
  return async (url, init) => {
    const nowMs = deps.now().getTime();
    const reusable = reusableEntry(entries.get(url), nowMs);
    if (reusable !== null) {
      return toResponse(await reusable.outcome);
    }
    const entry = startEntry(deps, { url, init, previous: entries.get(url) });
    dropExpired(entries, nowMs - deps.failureRestMs);
    entries.set(url, entry);
    return toResponse(await entry.outcome);
  };
}

function reusableEntry(entry: CacheEntry | undefined, nowMs: number): CacheEntry | null {
  return entry !== undefined && nowMs < entry.reusableUntilMs ? entry : null;
}

type StartInput = {
  url: string;
  init: RequestInit;
  previous: CacheEntry | undefined;
};

function startEntry(deps: UpstreamCacheDeps, input: StartInput): CacheEntry {
  const failures = input.previous?.failures ?? 0;
  const entry: CacheEntry = {
    outcome: requestUpstream(deps, input),
    reusableUntilMs: PENDING,
    failures: failures >= FAILURES_BEFORE_REST ? 0 : failures,
  };
  void settleEntry(entry, deps); // Runs beside the caller, who awaits `outcome` itself.
  return entry;
}

async function requestUpstream(
  deps: UpstreamCacheDeps,
  input: StartInput,
): Promise<StoredResponse> {
  const response = await deps.fetch(input.url, input.init);
  const bytes = await readCappedBytes(response, deps.maxBytes);
  return { status: response.status, bytes: new Uint8Array(bytes) };
}

async function settleEntry(entry: CacheEntry, deps: UpstreamCacheDeps): Promise<void> {
  const succeeded = await isSuccess(entry.outcome);
  const nowMs = deps.now().getTime();
  if (succeeded) {
    entry.failures = 0;
    entry.reusableUntilMs = nowMs + deps.freshMs;
    return;
  }
  entry.failures += 1;
  entry.reusableUntilMs =
    entry.failures >= FAILURES_BEFORE_REST ? nowMs + deps.failureRestMs : nowMs;
}

async function isSuccess(outcome: Promise<StoredResponse>): Promise<boolean> {
  try {
    const stored = await outcome;
    return isOkStatus(stored.status);
  } catch {
    // The caller gets this same rejection from `outcome` and handles it there.
    return false;
  }
}

function isOkStatus(status: number): boolean {
  return status >= 200 && status < 300;
}

function dropExpired(entries: Map<string, CacheEntry>, beforeMs: number): void {
  for (const [url, entry] of entries) {
    if (entry.reusableUntilMs < beforeMs) {
      entries.delete(url);
    }
  }
}

function toResponse(stored: StoredResponse): Response {
  return new Response(stored.bytes, { status: stored.status });
}
