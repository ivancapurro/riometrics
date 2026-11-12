import { ALERT_CENTIMETERS, EVACUATION_CENTIMETERS } from "./constants.js";
import type { RiverLevelName } from "./types.js";

export function levelOf(centimeters: number): RiverLevelName {
  if (centimeters >= EVACUATION_CENTIMETERS) {
    return "evacuation";
  }
  if (centimeters >= ALERT_CENTIMETERS) {
    return "alert";
  }
  return "normal";
}
