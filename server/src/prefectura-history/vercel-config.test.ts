import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";
import * as ingestEntry from "../../api/prefectura/ingest.js";

type VercelConfig = {
  crons?: Array<{ path: string; schedule: string }>;
  schedules?: Record<
    string,
    {
      schedule?: string;
      timezone?: string;
      jitter?: number;
      function?: string;
    }
  >;
  functions?: Record<
    string,
    {
      experimentalTriggers?: Array<{ type?: string }>;
    }
  >;
};

describe("server/vercel.json and ingest entrypoint", () => {
  test("declares prefectura-ingest schedule and schedule/v1beta trigger while keeping telegram cron", () => {
    // Arrange
    const configPath = resolve(import.meta.dirname, "../../vercel.json");
    const raw = readFileSync(configPath, "utf-8");

    // Act
    const config = JSON.parse(raw) as VercelConfig;

    // Assert
    expect(config.crons).toEqual([
      {
        path: "/api/cron/telegram",
        schedule: "0 17 * * *",
      },
    ]);
    expect(config.schedules?.["prefectura-ingest"]).toEqual({
      schedule: "0 */2 * * *",
      timezone: "America/Argentina/Buenos_Aires",
      jitter: 15,
      function: "api/prefectura/ingest",
    });
    expect(config.functions?.["api/prefectura/ingest.ts"]?.experimentalTriggers).toContainEqual({
      type: "schedule/v1beta",
    });
  });

  test("api/prefectura/ingest.ts exports only POST and default.fetch", () => {
    // Arrange & Act
    const exportNames = Object.keys(ingestEntry).sort();

    // Assert
    expect(exportNames).toEqual(["POST", "default"]);
    expect(typeof ingestEntry.POST).toBe("function");
    expect(typeof ingestEntry.default.fetch).toBe("function");
  });
});
