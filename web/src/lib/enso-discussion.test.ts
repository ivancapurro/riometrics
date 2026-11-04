import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { parseEnsoDiscussion } from "./enso-discussion";
import { NoaaPayloadError } from "./errors";

const DISCUSSION_FIXTURE = "noaa-ensodisc-2026-11-04.shtml";
const SYNOPSIS_CHANCE = "(remaining greater than an 83&#37; chance)";
const ISSUE_DATE = "8 October 2026";

function fixtureText(name: string): string {
  return readFileSync(new URL(`../test/fixtures/${name}`, import.meta.url), "utf8");
}

function discussionFixture(): string {
  return fixtureText(DISCUSSION_FIXTURE);
}

describe("NOAA's ENSO discussion, as published on 4/11/2026", () => {
  test("reads the alert status name, with its accent", () => {
    expect(parseEnsoDiscussion(discussionFixture()).statusName).toBe("El Niño Advisory");
  });

  test("reads the issue date, the chance and the season end in the first synopsis sentence", () => {
    const discussion = parseEnsoDiscussion(discussionFixture());

    expect(discussion.issuedOn).toEqual({ day: 8, month: 10, year: 2026 });
    expect(discussion.outlook).toEqual({ percent: 83, endMonth: 3, endYear: 2027 });
  });

  test("reads the date of the next discussion", () => {
    expect(parseEnsoDiscussion(discussionFixture()).nextOn).toEqual({
      day: 12,
      month: 11,
      year: 2026,
    });
  });
});

describe("NOAA's ENSO discussion, with a page changed for each case", () => {
  test("a synopsis without a percentage keeps the status and leaves the outlook out", () => {
    const html = discussionFixture().replace(SYNOPSIS_CHANCE, "(remaining likely)");

    const discussion = parseEnsoDiscussion(html);

    expect(discussion.statusName).toBe("El Niño Advisory");
    expect(discussion.outlook).toBeNull();
  });

  test("a next date that is missing leaves nextOn null and keeps the rest", () => {
    const html = discussionFixture().replace(
      "is scheduled for 12 November 2026",
      "is not scheduled yet",
    );

    const discussion = parseEnsoDiscussion(html);

    expect(discussion.nextOn).toBeNull();
    expect(discussion.issuedOn).toEqual({ day: 8, month: 10, year: 2026 });
  });

  test("a page without the status line fails with a payload error", () => {
    const html = discussionFixture().replace("ENSO Alert System Status: ", "Estado: ");

    expect(() => parseEnsoDiscussion(html)).toThrow(NoaaPayloadError);
  });

  test("a page without an issue date fails with a payload error", () => {
    const html = discussionFixture().replace(ISSUE_DATE, "sin fecha");

    expect(() => parseEnsoDiscussion(html)).toThrow(NoaaPayloadError);
  });
});
