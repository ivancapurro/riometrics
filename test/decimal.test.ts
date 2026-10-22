import assert from "node:assert/strict";
import { test } from "node:test";

import { isLevelInRange, levelHundredths, parseLevel } from "../src/ingest/decimal.ts";

test("parseLevel accepts numeric(5,2) text and rejects anything else", () => {
  assert.equal(parseLevel("1.50"), "1.50");
  assert.equal(parseLevel("1.5"), "1.5");
  assert.equal(parseLevel("0"), "0");
  assert.equal(parseLevel("-2"), "-2");
  assert.equal(parseLevel("15.00"), "15.00");
  assert.equal(parseLevel("999.99"), "999.99");
  assert.equal(parseLevel(""), null);
  assert.equal(parseLevel("1e2"), null);
  assert.equal(parseLevel("NaN"), null);
  assert.equal(parseLevel("01.50"), null);
  assert.equal(parseLevel("+1.50"), null);
  assert.equal(parseLevel("1.234"), null);
  assert.equal(parseLevel(" 1.50"), null);
  assert.equal(parseLevel("1.50 "), null);
});

test("levelHundredths compares decimal text without using a float", () => {
  assert.equal(levelHundredths("1.5"), levelHundredths("1.50"));
  assert.equal(levelHundredths("-2"), -200n);
  assert.equal(levelHundredths("15.00"), 1500n);
  assert.equal(levelHundredths("1e2"), null);
});

test("isLevelInRange includes -2 and 15 and rejects the next hundredth", () => {
  assert.equal(isLevelInRange("-2"), true);
  assert.equal(isLevelInRange("-2.00"), true);
  assert.equal(isLevelInRange("15"), true);
  assert.equal(isLevelInRange("15.00"), true);
  assert.equal(isLevelInRange("-2.01"), false);
  assert.equal(isLevelInRange("15.01"), false);
  assert.equal(isLevelInRange("1.234"), false);
});
