import { describe, expect, test } from "vitest";

import { TREND_HIDE_TEXT, TREND_SHOW_TEXT } from "./constants";
import {
  DEFAULT_TREND_VISIBILITY,
  nextTrendVisibility,
  type TrendVisibility,
  trendToggleLabel,
} from "./trend-visibility";

describe("trend visibility", () => {
  test("the trend starts shown", () => {
    expect(DEFAULT_TREND_VISIBILITY).toBe("shown");
  });

  test.each<[TrendVisibility, TrendVisibility]>([
    ["shown", "hidden"],
    ["hidden", "shown"],
  ])("pressing the toggle moves from %s to %s", (current, expected) => {
    expect(nextTrendVisibility(current)).toBe(expected);
  });
});

describe("trend toggle label", () => {
  test("while the trend is shown the button offers to hide it", () => {
    expect(trendToggleLabel("shown")).toBe(TREND_HIDE_TEXT);
    expect(TREND_HIDE_TEXT).toBe("Ocultar tendencia");
  });

  test("while the trend is hidden the button offers to show it", () => {
    expect(trendToggleLabel("hidden")).toBe(TREND_SHOW_TEXT);
    expect(TREND_SHOW_TEXT).toBe("Mostrar tendencia");
  });
});
