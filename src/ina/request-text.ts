import { INA_MAX_BYTES } from "./constants.ts";
import { InaRequestError } from "./errors.ts";
import type { FetchLike } from "./types.ts";

const TRANSIENT_STATUSES: ReadonlySet<number> = new Set([408, 429, 500, 502, 503, 504]);
const EXCERPT_CHARS = 200;

export type RequestTextOptions = {
  fetch: FetchLike;
  userAgent: string;
  timeoutMs: number;
  maxRetries: number;
  retryDelayMs: number;
  maxBytes?: number;
  signal?: AbortSignal;
};

export type TextResponse = {
  status: number;
  text: string;
};

type Attempt =
  | { kind: "response"; status: number; text: string }
  | { kind: "error"; error: unknown };

export async function requestText(url: string, options: RequestTextOptions): Promise<TextResponse> {
  const attempts = options.maxRetries + 1;
  let failure: unknown;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (attempt > 0) {
      await pause(options.retryDelayMs, options.signal);
    }
    const outcome = await oneAttempt(url, options);
    if (outcome.kind === "error" && options.signal?.aborted === true) {
      throw failedRequest(attempt + 1, outcome.error);
    }
    const returned = responseToReturn(outcome, attempt, attempts);
    if (returned !== undefined) {
      return returned;
    }
    failure = attemptFailure(outcome);
  }
  if (failure instanceof InaRequestError) {
    throw failure;
  }
  throw failedRequest(attempts, failure);
}

export function responseExcerpt(text: string): string {
  return text.trim().slice(0, EXCERPT_CHARS);
}

async function oneAttempt(url: string, options: RequestTextOptions): Promise<Attempt> {
  try {
    const response = await options.fetch(url, requestInit(options));
    const text = await readLimited(response, options.maxBytes ?? INA_MAX_BYTES);
    return { kind: "response", status: response.status, text };
  } catch (error) {
    if (error instanceof InaRequestError) {
      throw error;
    }
    return { kind: "error", error };
  }
}

function responseToReturn(
  outcome: Attempt,
  attempt: number,
  attempts: number,
): TextResponse | undefined {
  if (outcome.kind === "error") {
    return undefined;
  }
  if (isTransient(outcome.status) && attempt + 1 < attempts) {
    return undefined;
  }
  return { status: outcome.status, text: outcome.text };
}

function attemptFailure(outcome: Attempt): unknown {
  if (outcome.kind === "response") {
    return new InaRequestError(`INA responded with HTTP ${outcome.status}`, {
      status: outcome.status,
    });
  }
  return outcome.error;
}

function requestInit(options: RequestTextOptions): RequestInit {
  return {
    method: "GET",
    headers: {
      accept: "application/json",
      "user-agent": options.userAgent,
    },
    signal: attemptSignal(options),
  };
}

function attemptSignal(options: RequestTextOptions): AbortSignal {
  const timeout = AbortSignal.timeout(options.timeoutMs);
  if (options.signal === undefined) {
    return timeout;
  }
  return AbortSignal.any([options.signal, timeout]);
}

function isTransient(status: number): boolean {
  return TRANSIENT_STATUSES.has(status);
}

async function pause(ms: number, signal: AbortSignal | undefined): Promise<void> {
  if (signal?.aborted === true) {
    throw failedRequest(1, signal.reason);
  }
  if (ms <= 0) {
    return;
  }
  try {
    await wait(ms, signal);
  } catch (error) {
    throw failedRequest(1, error);
  }
}

async function wait(ms: number, signal: AbortSignal | undefined): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

async function readLimited(response: Response, maxBytes: number): Promise<string> {
  const declared = declaredLength(response);
  if (declared !== null && declared > maxBytes) {
    throw sizeError();
  }
  const reader = response.body?.getReader();
  if (reader === undefined) {
    return await readWhole(response, maxBytes);
  }
  return await readStream(reader, maxBytes);
}

async function readWhole(response: Response, maxBytes: number): Promise<string> {
  const text = await response.text();
  if (new TextEncoder().encode(text).byteLength > maxBytes) {
    throw sizeError();
  }
  return text;
}

async function readStream(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  maxBytes: number,
): Promise<string> {
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done || value === undefined) {
      break;
    }
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw sizeError();
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(concatBytes(chunks, total));
}

function declaredLength(response: Response): number | null {
  const header = response.headers.get("content-length");
  if (header === null || !/^\d+$/.test(header)) {
    return null;
  }
  return digits(header);
}

function digits(value: string): number {
  let parsed = 0;
  for (const char of value) {
    parsed = parsed * 10 + (char.charCodeAt(0) - 48);
  }
  return parsed;
}

function concatBytes(chunks: readonly Uint8Array[], total: number): Uint8Array {
  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

function sizeError(): InaRequestError {
  return new InaRequestError("INA response exceeds the size limit");
}

function failedRequest(attempts: number, cause: unknown): InaRequestError {
  const attemptsLabel = attempts === 1 ? "1 attempt" : `${attempts} attempts`;
  return new InaRequestError(`INA request failed after ${attemptsLabel}`, { cause });
}
