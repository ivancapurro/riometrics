import react from "@vitejs/plugin-react";
import { defaultExclude, defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx", "src/**/*.test.js"],
    exclude: [
      ...defaultExclude,
      "src/lib/static-export.test.ts",
      "src/app/mcp/route.production.test.ts",
    ],
  },
});
