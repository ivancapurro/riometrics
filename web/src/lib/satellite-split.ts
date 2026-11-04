import {
  SATELLITE_KEY_STEP_PERCENT,
  SATELLITE_SPLIT_MAX_PERCENT,
  SATELLITE_SPLIT_MIN_PERCENT,
} from "./constants";

export type HorizontalRect = {
  left: number;
  width: number;
};

export function splitAfterKey(key: string, split: number): number | null {
  switch (key) {
    case "ArrowLeft":
    case "ArrowDown":
      return clampSplit(split - SATELLITE_KEY_STEP_PERCENT);
    case "ArrowRight":
    case "ArrowUp":
      return clampSplit(split + SATELLITE_KEY_STEP_PERCENT);
    case "Home":
      return SATELLITE_SPLIT_MIN_PERCENT;
    case "End":
      return SATELLITE_SPLIT_MAX_PERCENT;
    default:
      return null;
  }
}

export function splitAtPoint(clientX: number, rect: HorizontalRect): number | null {
  if (rect.width <= 0) {
    return null;
  }
  const ratio = (clientX - rect.left) / rect.width;
  return clampSplit(Math.round(ratio * SATELLITE_SPLIT_MAX_PERCENT));
}

function clampSplit(percent: number): number {
  return Math.min(SATELLITE_SPLIT_MAX_PERCENT, Math.max(SATELLITE_SPLIT_MIN_PERCENT, percent));
}
