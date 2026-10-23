export type RiverStatusLabel = "Normal" | "Alerta" | "Evacuación";

export type MorningReading = {
  height: string | number;
  calendarDate: string;
};

export type VerificationOutcome = "succeeded" | "failed" | "no-new-rows" | "rejected-rows";

export type Verification = {
  at: Date;
  outcome: VerificationOutcome;
};

export type ReadingPageView = {
  kind: "reading";
  heightLabel: string;
  statusLabel: RiverStatusLabel;
  morningReadingLine: string;
  referenceLevelsLine: string;
  verificationLine: string | null;
  staleWarning: string | null;
};

export type EmptyPageView = {
  kind: "empty";
  emptyMessage: string;
  referenceLevelsLine: string;
  verificationLine: string | null;
};

export type RiverPageView = ReadingPageView | EmptyPageView;
