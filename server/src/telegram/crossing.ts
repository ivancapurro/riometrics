import { levelOf } from "./levels.js";
import type { CrossingKind, RiverLevelName } from "./types.js";

export function crossingKind(fromCm: number, toCm: number): CrossingKind | null {
  return kindBetween(levelOf(fromCm), levelOf(toCm));
}

function kindBetween(from: RiverLevelName, to: RiverLevelName): CrossingKind | null {
  if (from === to) {
    return null;
  }
  if (to === "evacuation") {
    return "entry-evacuation";
  }
  if (to === "alert" && from === "normal") {
    return "entry-alert";
  }
  return exitKind(from, to);
}

function exitKind(from: RiverLevelName, to: RiverLevelName): CrossingKind | null {
  if (to === "alert" && from === "evacuation") {
    return "exit-to-alert";
  }
  if (to === "normal" && from === "alert") {
    return "exit-to-normal";
  }
  if (to === "normal" && from === "evacuation") {
    return "exit-evacuation-to-normal";
  }
  return null;
}
