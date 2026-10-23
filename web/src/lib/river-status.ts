import { ALERT_HEIGHT_CM, EVACUATION_HEIGHT_CM } from "./constants";
import { heightCentimeters, parseHeightCentimeters } from "./height-centimeters";
import type { RiverStatusLabel } from "./types";

export function riverStatus(level: string | number): RiverStatusLabel {
  const centimeters =
    typeof level === "string" ? parseHeightCentimeters(level) : heightCentimeters(level);
  return statusFromCentimeters(centimeters);
}

function statusFromCentimeters(centimeters: number): RiverStatusLabel {
  if (centimeters < ALERT_HEIGHT_CM) {
    return "Normal";
  }
  if (centimeters < EVACUATION_HEIGHT_CM) {
    return "Alerta";
  }
  return "Evacuación";
}
