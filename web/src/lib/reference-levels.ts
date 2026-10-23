import { ALERT_HEIGHT_CM, EVACUATION_HEIGHT_CM, REFERENCE_SOURCE } from "./constants";
import { formatHeightMeters } from "./height-centimeters";

export function formatReferenceLevelsLine(): string {
  const alert = formatHeightMeters(ALERT_HEIGHT_CM);
  const evacuation = formatHeightMeters(EVACUATION_HEIGHT_CM);
  return `Alerta ${alert} · Evacuación ${evacuation} (fuente: ${REFERENCE_SOURCE})`;
}
