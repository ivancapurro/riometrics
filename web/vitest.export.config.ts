import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/lib/static-export.test.ts", "src/app/mcp/route.production.test.ts"],
  },
});
