export const NUMBER_UNIT_SEPARATOR = "\u00A0";

export function formatNumberUnit(amount: number | string, unit: string): string {
  return `${amount}${NUMBER_UNIT_SEPARATOR}${unit}`;
}
