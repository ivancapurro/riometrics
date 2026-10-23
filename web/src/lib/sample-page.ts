import { instantAtArt } from "./art-time";
import type { MorningReading, Verification } from "./types";

const SAMPLE_CALENDAR_DATE = "2026-10-22";
const SAMPLE_HOUR_ART = 22;
const SAMPLE_MINUTE_ART = 0;
const SAMPLE_CHECK_HOUR_ART = 15;
const SAMPLE_CHECK_MINUTE_ART = 17;

/** Fixed example clock so the page shows the PO scenario, not the server clock. */
export const SAMPLE_NOW = instantAtArt(SAMPLE_CALENDAR_DATE, SAMPLE_HOUR_ART, SAMPLE_MINUTE_ART);

export const SAMPLE_READING: MorningReading = {
  height: "7,77",
  calendarDate: SAMPLE_CALENDAR_DATE,
};

export const SAMPLE_VERIFICATION: Verification = {
  at: instantAtArt(SAMPLE_CALENDAR_DATE, SAMPLE_CHECK_HOUR_ART, SAMPLE_CHECK_MINUTE_ART),
  outcome: "succeeded",
};
