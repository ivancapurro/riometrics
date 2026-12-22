type ResponseHeaderOptions = {
  cacheControl: string;
  allowGetOnly?: boolean;
};

// The data is public and requests carry no credentials, so every caller gets the
// same response. Echoing an allowlisted Origin needed `Vary: Origin`, and the CDN
// keys its cache on Vary: a request with any new Origin value skipped the cache
// and reached Prefectura or Neon.
export function buildResponseHeaders(options: ResponseHeaderOptions): Headers {
  const headers = new Headers();
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", options.cacheControl);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Access-Control-Allow-Origin", "*");
  headers.set("Access-Control-Allow-Methods", "GET");

  if (options.allowGetOnly) {
    headers.set("Allow", "GET");
  }

  return headers;
}
