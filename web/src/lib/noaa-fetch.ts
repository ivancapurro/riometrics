import { NOAA_TIMEOUT_MS } from "./constants";
import { NoaaHttpError } from "./errors";
import type { FetchLike } from "./types";

export type NoaaFetchDeps = {
  fetch: FetchLike;
};

export async function readNoaaText(url: string, deps: NoaaFetchDeps): Promise<string> {
  const response = await deps.fetch(url, { signal: AbortSignal.timeout(NOAA_TIMEOUT_MS) });
  if (!response.ok) {
    throw new NoaaHttpError(url, response.status);
  }
  return await response.text();
}
