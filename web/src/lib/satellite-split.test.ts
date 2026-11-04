import { describe, expect, test } from "vitest";

import { splitAfterKey, splitAtPoint } from "./satellite-split";

const STEP = 5;
const RECT = { left: 100, width: 200 };

describe("the split from the keyboard", () => {
  test("the arrow keys move the split by one step", () => {
    expect(splitAfterKey("ArrowRight", 50)).toBe(50 + STEP);
    expect(splitAfterKey("ArrowLeft", 50)).toBe(50 - STEP);
  });

  test("Up and Down move it the same way as Right and Left", () => {
    expect(splitAfterKey("ArrowUp", 50)).toBe(55);
    expect(splitAfterKey("ArrowDown", 50)).toBe(45);
  });

  test("Home goes to the left end and End to the right end", () => {
    expect(splitAfterKey("Home", 37)).toBe(0);
    expect(splitAfterKey("End", 37)).toBe(100);
  });

  test("a step never goes past either end", () => {
    expect(splitAfterKey("ArrowLeft", 2)).toBe(0);
    expect(splitAfterKey("ArrowRight", 98)).toBe(100);
  });

  test("keys the slider does not use return null", () => {
    expect(splitAfterKey("a", 50)).toBeNull();
    expect(splitAfterKey("Tab", 50)).toBeNull();
  });
});

describe("the split from the pointer", () => {
  test("the pointer at the left edge is 0 and at the right edge is 100", () => {
    expect(splitAtPoint(RECT.left, RECT)).toBe(0);
    expect(splitAtPoint(RECT.left + RECT.width, RECT)).toBe(100);
  });

  test("the split follows the pointer across the frame", () => {
    expect(splitAtPoint(RECT.left + RECT.width / 4, RECT)).toBe(25);
    expect(splitAtPoint(RECT.left + (RECT.width * 3) / 4, RECT)).toBe(75);
  });

  test("a pointer past either edge clamps to the end", () => {
    expect(splitAtPoint(RECT.left - 40, RECT)).toBe(0);
    expect(splitAtPoint(RECT.left + RECT.width + 40, RECT)).toBe(100);
  });

  test("a frame with no width gives no split", () => {
    expect(splitAtPoint(10, { left: 0, width: 0 })).toBeNull();
  });
});
