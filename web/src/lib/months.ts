const MONTHS: readonly { english: string; spanish: string }[] = [
  { english: "January", spanish: "enero" },
  { english: "February", spanish: "febrero" },
  { english: "March", spanish: "marzo" },
  { english: "April", spanish: "abril" },
  { english: "May", spanish: "mayo" },
  { english: "June", spanish: "junio" },
  { english: "July", spanish: "julio" },
  { english: "August", spanish: "agosto" },
  { english: "September", spanish: "septiembre" },
  { english: "October", spanish: "octubre" },
  { english: "November", spanish: "noviembre" },
  { english: "December", spanish: "diciembre" },
];

export const ENGLISH_MONTH_PATTERN = MONTHS.map((month) => month.english).join("|");

/** The 1-based month number of an English month name as NOAA writes it, or null. */
export function monthNumberFromEnglish(name: string | undefined): number | null {
  const index = MONTHS.findIndex((month) => month.english === name);
  return index === -1 ? null : index + 1;
}

export function spanishMonthName(month: number): string {
  const entry = MONTHS[month - 1];
  if (entry === undefined) {
    throw new RangeError(`Mes fuera de rango: ${month}`);
  }
  return entry.spanish;
}
