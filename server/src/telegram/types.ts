import type { DailyReading } from "../ina/types.js";

export type { DailyReading };

export type RiverLevelName = "normal" | "alert" | "evacuation";

export type TrendDirection = "rise" | "fall" | "level";

export type CrossingKind =
  | "entry-alert"
  | "entry-evacuation"
  | "exit-to-alert"
  | "exit-to-normal"
  | "exit-evacuation-to-normal";

export type NoticeKind = "state" | "trend" | CrossingKind;

export type StoredNotice = {
  kind: NoticeKind;
  calendarDate: string;
  centimeters: number;
};

export type TrendStreak = {
  direction: TrendDirection;
  count: number;
};

export type DeliveredMarkers = {
  readingAt: string;
  keys: readonly string[];
};

export type TelegramAlertState = {
  version: 1;
  latestReading: DailyReading;
  establishedTrend: TrendDirection | null;
  pendingTrend: TrendStreak | null;
  lastNotice: StoredNotice | null;
  delivered: DeliveredMarkers | null;
  discrepancyDate?: string | null;
};

export type DecideAlertsInput = {
  previous: TelegramAlertState | null;
  readings: readonly DailyReading[];
  today: string;
};

export type DecideAlertsResult = {
  messages: readonly string[];
  messageKeys: readonly string[];
  messageCheckpoints: readonly (TelegramAlertState | null)[];
  next: TelegramAlertState | null;
  changed: boolean;
};

export type DecideDiscrepancyInput = {
  readings: readonly DailyReading[];
  prefecturaReading: DailyReading | null;
  notifiedDate?: string | null;
};

export type DiscrepancyDecision = {
  calendarDate: string;
  message: string;
};

export type LoadedAlertState = {
  state: TelegramAlertState | null;
  version: string | null;
  /** True when a stored state existed but could not be read (corrupt JSON or old schema). */
  recovered?: boolean;
};

export type SaveAlertStateInput = {
  state: TelegramAlertState;
  expectedVersion: string | null;
  signal: AbortSignal;
};

export type AlertStateStore = {
  load(signal: AbortSignal): Promise<LoadedAlertState>;
  save(input: SaveAlertStateInput): Promise<string>;
};
