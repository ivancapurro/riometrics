import { expect, test } from "vitest";

import { SITE_ORIGIN } from "../lib/constants";
import robots from "./robots";

test("allows all user agents on / and points to sitemap.xml without special-case bots", () => {
  const result = robots();

  expect(result).toEqual({
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${SITE_ORIGIN}/sitemap.xml`,
  });
  expect(JSON.stringify(result)).not.toContain("Google-Extended");
});
