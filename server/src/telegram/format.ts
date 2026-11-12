import { CENTIMETERS_PER_METER } from "../ina/constants.js";

export { calendarDaysBetween, formatDayMonth } from "../ina/calendar-date.js";

export function formatMeters(centimeters: number): string {
  const absolute = Math.abs(centimeters);
  const whole = Math.trunc(absolute / CENTIMETERS_PER_METER);
  const fraction = String(absolute % CENTIMETERS_PER_METER).padStart(2, "0");
  const sign = centimeters < 0 ? "-" : "";
  return `${sign}${whole},${fraction}`;
}
