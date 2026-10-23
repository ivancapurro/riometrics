import { expect, test } from "vitest";

import nextConfig from "../../next.config";

test("next build exports a fully static site", () => {
  expect(nextConfig.output).toBe("export");
});
