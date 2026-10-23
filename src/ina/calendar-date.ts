const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isRealCalendarDate(value: string): boolean {
  const match = DATE_ONLY.exec(value);
  const year = digits(match?.[1]);
  const month = digits(match?.[2]);
  const day = digits(match?.[3]);
  if (year === null || month === null || day === null) {
    return false;
  }
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day
  );
}

function digits(value: string | undefined): number | null {
  if (value === undefined || !/^\d+$/.test(value)) {
    return null;
  }
  let parsed = 0;
  for (const char of value) {
    parsed = parsed * 10 + (char.charCodeAt(0) - 48);
  }
  return parsed;
}
