import { isCalendarDate as isValidCalendarDate } from "../ina/calendar-date.js";
import type { DailyReading } from "../ina/types.js";
import { STATE_VERSION } from "./constants.js";
import { AlertStateError } from "./errors.js";
import type {
  DeliveredMarkers,
  NoticeKind,
  StoredNotice,
  TelegramAlertState,
  TrendDirection,
  TrendStreak,
} from "./types.js";

export function parseAlertState(text: string): TelegramAlertState {
  const value = parseJson(text);
  if (!isAlertState(value)) {
    throw new AlertStateError("Stored alert state is invalid");
  }
  return { ...value, delivered: value.delivered ?? null };
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    throw new AlertStateError("Stored alert state is not JSON", { cause: error });
  }
}

function isAlertState(value: unknown): value is TelegramAlertState {
  if (!isRecord(value) || value.version !== STATE_VERSION) {
    return false;
  }
  return (
    isReading(value.latestReading) &&
    isTrend(value.establishedTrend) &&
    isPending(value.pendingTrend) &&
    isNotice(value.lastNotice) &&
    isDelivered(value.delivered) &&
    isOptionalCalendarDate(value.discrepancyDate)
  );
}

function isOptionalCalendarDate(value: unknown): value is string | null | undefined {
  return value === undefined || value === null || isCalendarDate(value);
}

function isDelivered(value: unknown): value is DeliveredMarkers | null | undefined {
  if (value === undefined || value === null) {
    return true;
  }
  return isRecord(value) && typeof value.readingAt === "string" && isKeyList(value.keys);
}

function isKeyList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((key) => typeof key === "string");
}

function isReading(value: unknown): value is DailyReading {
  return isRecord(value) && isCalendarDate(value.calendarDate) && isCentimeters(value.centimeters);
}

function isTrend(value: unknown): value is TrendDirection | null {
  return value === null || isDirection(value);
}

function isPending(value: unknown): value is TrendStreak | null {
  if (value === null) {
    return true;
  }
  return isRecord(value) && isDirection(value.direction) && isPositiveInt(value.count);
}

function isNotice(value: unknown): value is StoredNotice | null {
  if (value === null) {
    return true;
  }
  return (
    isRecord(value) &&
    isNoticeKind(value.kind) &&
    isCalendarDate(value.calendarDate) &&
    isCentimeters(value.centimeters)
  );
}

function isNoticeKind(value: unknown): value is NoticeKind {
  return (
    value === "state" ||
    value === "trend" ||
    value === "entry-alert" ||
    value === "entry-evacuation" ||
    value === "exit-to-alert" ||
    value === "exit-to-normal" ||
    value === "exit-evacuation-to-normal"
  );
}

function isDirection(value: unknown): value is TrendDirection {
  return value === "rise" || value === "fall" || value === "level";
}

function isCalendarDate(value: unknown): value is string {
  return typeof value === "string" && isValidCalendarDate(value);
}

function isCentimeters(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value);
}

function isPositiveInt(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
