import { ALLOWED_ORIGINS } from "./constants.js";

type ResponseHeaderOptions = {
  origin?: string | null;
  cacheControl: string;
  allowGetOnly?: boolean;
};

export function buildResponseHeaders(options: ResponseHeaderOptions): Headers {
  const headers = new Headers();
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", options.cacheControl);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Vary", "Origin");

  if (options.origin && (ALLOWED_ORIGINS as readonly string[]).includes(options.origin)) {
    headers.set("Access-Control-Allow-Origin", options.origin);
    headers.set("Access-Control-Allow-Methods", "GET");
  }

  if (options.allowGetOnly) {
    headers.set("Allow", "GET");
  }

  return headers;
}
