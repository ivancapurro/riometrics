import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const webRoot = fileURLToPath(new URL(".", import.meta.url));

const nextConfig: NextConfig = {
  reactStrictMode: true,
  turbopack: {
    root: webRoot,
  },
};

export default nextConfig;
