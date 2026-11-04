import { ALERT_LEVEL_LABEL, EVACUATION_LEVEL_LABEL } from "./constants";
import { formatHeightMeters } from "./height-centimeters";
import { siglaLabel } from "./siglas";
import type { CityLevels } from "./types";

const NO_LEVEL_FLOOR_CM = 0;

export function formatReferenceLevelsLine(levels: CityLevels | null): string | null {
  if (levels === null) {
    return null;
  }
  const alert = formatHeightMeters(levels.alertCm);
  const evacuation = formatHeightMeters(levels.evacuationCm);
  return `${ALERT_LEVEL_LABEL} ${alert}; ${EVACUATION_LEVEL_LABEL} ${evacuation}. Fuente: ${siglaLabel("INA")}.`;
}

/** The chart's vertical scale reaches at least the evacuation level, when the city has one. */
export function chartFloorCm(levels: CityLevels | null): number {
  return levels?.evacuationCm ?? NO_LEVEL_FLOOR_CM;
}
