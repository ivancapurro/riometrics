import { formatDayMonth } from "./calendar-date";
import { STALE_WARNING_LEAD, STALE_WARNING_TAIL } from "./constants";

export function formatStaleWarning(calendarDate: string): string {
  const day = formatDayMonth(calendarDate);
  return `${STALE_WARNING_LEAD}: la última lectura del INA es del ${day}. ${STALE_WARNING_TAIL}`;
}
