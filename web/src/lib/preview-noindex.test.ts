import { afterEach, expect, test, vi } from "vitest";

import nextConfig from "../../next.config";

afterEach(() => {
  vi.unstubAllEnvs();
});

test("a preview deployment asks search engines not to index any page", async () => {
  vi.stubEnv("VERCEL_ENV", "preview");

  const rules = await nextConfig.headers?.();

  expect(rules).toEqual([
    { source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
  ]);
});

test.each(["production", undefined])("VERCEL_ENV %s adds no header", async (environment) => {
  vi.stubEnv("VERCEL_ENV", environment);

  const rules = await nextConfig.headers?.();

  expect(rules).toEqual([]);
});
