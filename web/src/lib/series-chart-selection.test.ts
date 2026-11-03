import { describe, expect, test } from "vitest";

import { dateAfterKey, dateNearestX } from "./series-chart-selection";

const DATES = ["2026-10-18", "2026-10-19", "2026-10-21"];

describe("dateAfterKey", () => {
  test("ArrowRight from nothing selects the first point", () => {
    expect(dateAfterKey({ key: "ArrowRight", selectedDate: null, dates: DATES })).toBe(
      "2026-10-18",
    );
  });

  test("ArrowLeft from nothing selects the last point", () => {
    expect(dateAfterKey({ key: "ArrowLeft", selectedDate: null, dates: DATES })).toBe("2026-10-21");
  });

  test("ArrowRight moves to the next day and Enter keeps the current point", () => {
    expect(dateAfterKey({ key: "ArrowRight", selectedDate: "2026-10-18", dates: DATES })).toBe(
      "2026-10-19",
    );
    expect(dateAfterKey({ key: "Enter", selectedDate: "2026-10-19", dates: DATES })).toBe(
      "2026-10-19",
    );
  });

  test("ArrowUp moves to a newer day and ArrowDown moves to an older day", () => {
    expect(dateAfterKey({ key: "ArrowUp", selectedDate: "2026-10-18", dates: DATES })).toBe(
      "2026-10-19",
    );
    expect(dateAfterKey({ key: "ArrowDown", selectedDate: "2026-10-19", dates: DATES })).toBe(
      "2026-10-18",
    );
  });

  test("ArrowDown on the oldest day and ArrowUp on the newest day stay put", () => {
    expect(dateAfterKey({ key: "ArrowDown", selectedDate: "2026-10-18", dates: DATES })).toBe(
      "2026-10-18",
    );
    expect(dateAfterKey({ key: "ArrowUp", selectedDate: "2026-10-21", dates: DATES })).toBe(
      "2026-10-21",
    );
  });

  test("a key that does not choose a point is ignored", () => {
    expect(dateAfterKey({ key: "a", selectedDate: null, dates: DATES })).toBeNull();
  });
});

describe("dateNearestX", () => {
  test("picks the point closest to the pointer", () => {
    const points = [
      { date: "2026-10-18", x: 10 },
      { date: "2026-10-22", x: 80 },
    ];

    expect(dateNearestX(points, 70)).toBe("2026-10-22");
    expect(dateNearestX([], 70)).toBeNull();
  });
});
