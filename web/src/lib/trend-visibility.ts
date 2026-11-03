import { TREND_HIDE_TEXT, TREND_SHOW_TEXT } from "./constants";

export type TrendVisibility = "shown" | "hidden";

export const DEFAULT_TREND_VISIBILITY: TrendVisibility = "shown";

export function nextTrendVisibility(visibility: TrendVisibility): TrendVisibility {
  return visibility === "shown" ? "hidden" : "shown";
}

export function trendToggleLabel(visibility: TrendVisibility): string {
  return visibility === "shown" ? TREND_HIDE_TEXT : TREND_SHOW_TEXT;
}
