import assert from "node:assert/strict";
import { test } from "node:test";

import { isLevelInRange, isLevelText, levelHundredths } from "../src/ingest/decimal.ts";

const ACCEPTED = [
  { name: "two fractional digits", level: "1.50" },
  { name: "one fractional digit", level: "1.5" },
  { name: "zero", level: "0" },
  { name: "the lower bound", level: "-2" },
  { name: "the upper bound with cents", level: "15.00" },
  { name: "a wide value the range check rejects later", level: "999.99" },
] as const;

const REJECTED = [
  { name: "an empty string", level: "" },
  { name: "an exponent", level: "1e2" },
  { name: "NaN", level: "NaN" },
  { name: "a leading zero", level: "01.50" },
  { name: "a plus sign", level: "+1.50" },
  { name: "three fractional digits", level: "1.234" },
  { name: "a leading space", level: " 1.50" },
  { name: "a trailing space", level: "1.50 " },
] as const;

for (const { name, level } of ACCEPTED) {
  test(`isLevelText accepts ${name}`, () => {
    assert.equal(isLevelText(level), true);
  });
}

for (const { name, level } of REJECTED) {
  test(`isLevelText rejects ${name}`, () => {
    assert.equal(isLevelText(level), false);
    assert.equal(levelHundredths(level), null);
  });
}

test("levelHundredths treats 1.5 and 1.50 as the same hundredths", () => {
  assert.equal(levelHundredths("1.5"), levelHundredths("1.50"));
});

test("levelHundredths reads the inclusive bounds as hundredths", () => {
  assert.equal(levelHundredths("-2"), -200n);
  assert.equal(levelHundredths("15.00"), 1500n);
});

test("isLevelInRange includes -2", () => {
  assert.equal(isLevelInRange("-2"), true);
});

test("isLevelInRange includes -2.00", () => {
  assert.equal(isLevelInRange("-2.00"), true);
});

test("isLevelInRange includes 15", () => {
  assert.equal(isLevelInRange("15"), true);
});

test("isLevelInRange includes 15.00", () => {
  assert.equal(isLevelInRange("15.00"), true);
});

test("isLevelInRange rejects -2.01", () => {
  assert.equal(isLevelInRange("-2.01"), false);
});

test("isLevelInRange rejects 15.01", () => {
  assert.equal(isLevelInRange("15.01"), false);
});

test("isLevelInRange rejects three fractional digits", () => {
  assert.equal(isLevelInRange("1.234"), false);
});
