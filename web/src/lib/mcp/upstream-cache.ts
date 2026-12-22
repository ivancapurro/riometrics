import { readCappedBytes } from "../read-capped-body";
import type { FetchLike } from "../types";
import { type JoinRequest, type RequestEnding, shareRequest } from "./shared-request";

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
  join: JoinRequest<StoredResponse>;
  /**
   * Counted from the question, also while the request is on its way. So an instance that slept
   * with a request pending does not hand out an answer from before it slept.
   */
  reusableUntilMs: number;
  failures: number;
};

/** One failure stays retryable: the INA loader retries once on its own. */
const FAILURES_BEFORE_REST = 2;

/**
 * A fetch that keeps each source's answer for `freshMs`, in this instance's memory.
 * It never hands out an older answer: past `freshMs` it asks the source again and waits.
 * Simultaneous questions share one request: a caller that gives up leaves the others waiting.
 */
export function createUpstreamCache(deps: UpstreamCacheDeps): FetchLike {
  const entries = new Map<string, CacheEntry>();
  return async (url, init) => {
    const signal = init.signal ?? undefined;
    signal?.throwIfAborted();
    const nowMs = deps.now().getTime();
    const reusable = reusableEntry(entries.get(url), nowMs);
    if (reusable !== null) {
      return toResponse(await reusable.join(signal));
    }
    const entry = startEntry(deps, { url, init, nowMs, failures: failuresOf(entries.get(url)) });
    dropExpired(entries, nowMs - deps.failureRestMs);
    entries.set(url, entry);
    return toResponse(await entry.join(signal));
  };
}

function reusableEntry(entry: CacheEntry | undefined, nowMs: number): CacheEntry | null {
  return entry !== undefined && nowMs < entry.reusableUntilMs ? entry : null;
}

/** How many failures in a row a new request starts from. After a rest it starts from none. */
function failuresOf(previous: CacheEntry | undefined): number {
  const failures = previous?.failures ?? 0;
  return failures >= FAILURES_BEFORE_REST ? 0 : failures;
}

/** The new entry keeps this, so it holds no reference to the one it replaces and its answer. */
type StartInput = {
  url: string;
  init: RequestInit;
  nowMs: number;
  failures: number;
};

function startEntry(deps: UpstreamCacheDeps, input: StartInput): CacheEntry {
  const entry: CacheEntry = {
    join: shareRequest({
      run: async (signal) => await requestUpstream(deps, input, signal),
      onEnd: (ending) => recordEnding(entry, ending, deps),
    }),
    reusableUntilMs: input.nowMs + deps.freshMs,
    failures: input.failures,
  };
  return entry;
}

async function requestUpstream(
  deps: UpstreamCacheDeps,
  { url, init }: StartInput,
  signal: AbortSignal,
): Promise<StoredResponse> {
  const response = await deps.fetch(url, { ...init, signal });
  const bytes = await readCappedBytes(response, deps.maxBytes);
  return { status: response.status, bytes: new Uint8Array(bytes) };
}

/** Only a good answer stays usable. Two failures in a row also stay, while the source rests. */
function recordEnding(
  entry: CacheEntry,
  ending: RequestEnding<StoredResponse>,
  deps: UpstreamCacheDeps,
): void {
  if (ending.kind === "answered" && isOkStatus(ending.value.status)) {
    entry.failures = 0;
    return;
  }
  if (ending.kind !== "abandoned") {
    entry.failures += 1;
  }
  const nowMs = deps.now().getTime();
  entry.reusableUntilMs =
    entry.failures >= FAILURES_BEFORE_REST ? nowMs + deps.failureRestMs : nowMs;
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
