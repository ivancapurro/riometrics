import { STALE_WARNING_LEAD, STALE_WARNING_TAIL } from "./constants";

export function formatStaleWarning(_calendarDate: string): string {
  return `${STALE_WARNING_LEAD}: ${STALE_WARNING_TAIL}`;
}
