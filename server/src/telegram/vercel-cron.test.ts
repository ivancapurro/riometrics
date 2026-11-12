import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

describe("server/vercel.json", () => {
  test("keeps one daily cron at 17:00 UTC and does not enable git deploys", () => {
    const config = JSON.parse(readFileSync(new URL("../../vercel.json", import.meta.url), "utf8"));

    expect(config.git.deploymentEnabled).toBe(false);
    expect(config.crons).toEqual([{ path: "/api/cron/telegram", schedule: "0 17 * * *" }]);
  });
});
