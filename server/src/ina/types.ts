export type SeriesReading = {
  centimeters: number;
  observedAtUtc: string;
  calendarDate: string;
};

export type DailyReading = {
  calendarDate: string;
  centimeters: number;
};
