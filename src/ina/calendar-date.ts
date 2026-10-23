import { parseDigits } from "../parse-digits.ts";

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isRealCalendarDate(value: string): boolean {
  const match = DATE_ONLY.exec(value);
  const year = parseDigits(match?.[1]);
  const month = parseDigits(match?.[2]);
  const day = parseDigits(match?.[3]);
  if (year === null || month === null || day === null) {
    return false;
  }
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day
  );
}
