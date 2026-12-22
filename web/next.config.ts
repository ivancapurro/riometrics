import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const webRoot = fileURLToPath(new URL(".", import.meta.url));

const nextConfig: NextConfig = {
  reactStrictMode: true,
  outputFileTracingIncludes: {
    "/": ["./src/lib/satellite-data.generated.json"],
    "/ciudad/[slug]": ["./src/lib/satellite-data.generated.json"],
  },
  turbopack: {
    root: webRoot,
  },
};

export default nextConfig;
