import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const webRoot = fileURLToPath(new URL(".", import.meta.url));

/** `VERCEL_ENV` value of every deployment that is not production, dev included. */
const PREVIEW_ENVIRONMENT = "preview";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  headers: async () => (process.env.VERCEL_ENV === PREVIEW_ENVIRONMENT ? [noIndexRule()] : []),
  outputFileTracingIncludes: {
    "/": ["./src/lib/satellite-data.generated.json"],
    "/ciudad/[slug]": ["./src/lib/satellite-data.generated.json"],
    "/mcp": [
      "./src/lib/mcp/card/*",
      "./src/fonts/barlow-condensed-latin-600-normal.woff2",
      "./src/fonts/barlow-condensed-latin-700-normal.woff2",
    ],
  },
  turbopack: {
    root: webRoot,
  },
};

/**
 * Vercel adds this header to its own preview URLs, but not to a domain assigned to a Git branch,
 * which is how dev is published (docs/OPERATIONS.md).
 */
function noIndexRule() {
  return {
    source: "/:path*",
    headers: [{ key: "X-Robots-Tag", value: "noindex" }],
  };
}

export default nextConfig;
