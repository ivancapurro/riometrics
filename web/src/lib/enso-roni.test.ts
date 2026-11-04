import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { parseLatestRoni } from "./enso-roni";
import { NoaaPayloadError } from "./errors";

const RONI_FIXTURE = "noaa-roni-2026-11-04.txt";

function roniFixture(): string {
  return readFileSync(new URL(`../test/fixtures/${RONI_FIXTURE}`, import.meta.url), "utf8");
}

describe("NOAA's RONI file, as published on 4/11/2026", () => {
  test("the latest value is the last row, the season ASO 2026", () => {
    expect(parseLatestRoni(roniFixture())).toBe(1.97);
  });
});

describe("RONI rows", () => {
  test("a negative value keeps its sign", () => {
    expect(parseLatestRoni("SEAS   YR  ANOM\nNDJ  2025 -1.20\n")).toBe(-1.2);
  });

  test("a file with no rows fails with a payload error", () => {
    expect(() => parseLatestRoni("SEAS   YR  ANOM\n")).toThrow(NoaaPayloadError);
  });
});
