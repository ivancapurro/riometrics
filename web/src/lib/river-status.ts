import { STATUS_ALERT_TEXT, STATUS_BELOW_TEXT, STATUS_EVACUATION_TEXT } from "./constants";
import { heightCentimeters, parseHeightCentimeters } from "./height-centimeters";
import type { CityLevels, RiverStatus } from "./types";

export function riverStatus(level: string | number, levels: CityLevels | null): RiverStatus | null {
  const centimeters =
    typeof level === "string" ? parseHeightCentimeters(level) : heightCentimeters(level);
  if (levels === null) {
    return null;
  }
  return statusFromCentimeters(centimeters, levels);
}

function statusFromCentimeters(centimeters: number, levels: CityLevels): RiverStatus {
  if (centimeters >= levels.evacuationCm) {
    return { level: "evacuation", label: STATUS_EVACUATION_TEXT };
  }
  if (centimeters >= levels.alertCm) {
    return { level: "alert", label: STATUS_ALERT_TEXT };
  }
  return { level: "below", label: STATUS_BELOW_TEXT };
}
