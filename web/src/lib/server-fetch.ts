/** Drops `cache: "no-store"`: with it, Next would render an ISR route on every request. */
export function serverFetch(input: string, init: RequestInit): Promise<Response> {
  const { cache: _cache, ...rest } = init;
  return globalThis.fetch(input, rest);
}
