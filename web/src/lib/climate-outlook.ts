import { parseCalendarDate } from "./calendar-date";
import { CLIMATE_OUTLOOK_ITEMS, type ClimateOutlookItem } from "./constants";

const DAY_MONTH_YEAR_PAD_LENGTH = 2;
const DAY_MONTH_YEAR_PAD = "0";

export function formatDayMonthYear(isoDate: string): string {
  const { year, month, day } = parseCalendarDate(isoDate);
  const dayText = String(day).padStart(DAY_MONTH_YEAR_PAD_LENGTH, DAY_MONTH_YEAR_PAD);
  const monthText = String(month).padStart(DAY_MONTH_YEAR_PAD_LENGTH, DAY_MONTH_YEAR_PAD);
  return `${dayText}/${monthText}/${year}`;
}

export function climateIssuedLine(item: ClimateOutlookItem): string {
  return `Emitido el ${formatDayMonthYear(item.issuedOn)}.`;
}

export function climateOutlookTexts(): string[] {
  return CLIMATE_OUTLOOK_ITEMS.flatMap((item) => [item.source, item.summary, item.linkText]);
}
