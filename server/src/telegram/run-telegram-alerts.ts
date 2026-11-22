import { artCalendarDate } from "../ina/art-time.js";
import type { DailyReading } from "../ina/types.js";
import { decideAlerts } from "./decide-alerts.js";
import type {
  AlertStateStore,
  DecideAlertsResult,
  DeliveredMarkers,
  TelegramAlertState,
} from "./types.js";

export type AlertDelivery = {
  key: string;
  text: string;
  checkpoint?: TelegramAlertState | null;
};

export type RunTelegramDeps = {
  store: AlertStateStore;
  fetchIna: (signal: AbortSignal) => Promise<readonly DailyReading[]>;
  send: (text: string, signal: AbortSignal) => Promise<void>;
  now: () => Date;
  signal: AbortSignal;
};

export type DeliverAlertsInput = {
  messages: readonly AlertDelivery[];
  previous: TelegramAlertState | null;
  next: TelegramAlertState | null;
  reading: DailyReading | null;
  send: (text: string, signal: AbortSignal) => Promise<void>;
  store: AlertStateStore;
  signal: AbortSignal;
};

export type RunTelegramResult = {
  sent: number;
};

export function readingMarkerAt(reading: DailyReading): string {
  return `${reading.calendarDate}T00:00:00.000Z#${reading.centimeters}`;
}

export async function runTelegramAlerts(deps: RunTelegramDeps): Promise<RunTelegramResult> {
  const previous = await deps.store.load(deps.signal);
  const readings = await deps.fetchIna(deps.signal);
  const decision = decideAlerts({ previous, readings, today: artCalendarDate(deps.now()) });
  const sent = await deliverAlerts(deliveryFrom(decision, previous, deps));
  return { sent };
}

export async function deliverAlerts(input: DeliverAlertsInput): Promise<number> {
  const readingAt = input.reading === null ? null : readingMarkerAt(input.reading);
  const pending = pendingMessages(input.messages, input.previous, readingAt);
  let keys = keysFor(input.previous, readingAt);
  let checkpoint = input.previous;
  let sent = 0;
  for (let index = 0; index < pending.length; index += 1) {
    const message = pending[index];
    if (message === undefined) {
      continue;
    }
    keys = [...keys, message.key];
    checkpoint = message.checkpoint ?? checkpoint;
    const base = index === pending.length - 1 ? (input.next ?? checkpoint) : checkpoint;
    await saveMarker({ input, base, readingAt, keys });
    await input.send(message.text, input.signal);
    sent += 1;
  }
  if (pending.length === 0) {
    await saveIdle(input, readingAt, keys);
  }
  return sent;
}

function deliveryFrom(
  decision: DecideAlertsResult,
  previous: TelegramAlertState | null,
  deps: RunTelegramDeps,
): DeliverAlertsInput {
  const reading = decision.next?.latestReading ?? previous?.latestReading ?? null;
  return {
    messages: decision.messageKeys.map((key, index) => ({
      key,
      text: decision.messages[index] ?? "",
      checkpoint: decision.messageCheckpoints[index] ?? null,
    })),
    previous,
    next: decision.next,
    reading,
    send: deps.send,
    store: deps.store,
    signal: deps.signal,
  };
}

async function saveMarker(progress: {
  input: DeliverAlertsInput;
  base: TelegramAlertState | null;
  readingAt: string | null;
  keys: readonly string[];
}): Promise<void> {
  const delivered = markers(progress.readingAt, progress.keys);
  if (progress.base === null || delivered === null) {
    return;
  }
  await progress.input.store.save({ ...progress.base, delivered }, progress.input.signal);
}

async function saveIdle(
  input: DeliverAlertsInput,
  readingAt: string | null,
  keys: readonly string[],
): Promise<void> {
  if (input.next === null) {
    return;
  }
  const delivered = markers(readingAt, keys);
  if (!idleChanged(input.previous, input.next, delivered)) {
    return;
  }
  await input.store.save({ ...input.next, delivered }, input.signal);
}

function idleChanged(
  previous: TelegramAlertState | null,
  next: TelegramAlertState,
  delivered: DeliveredMarkers | null,
): boolean {
  if (previous === null) {
    return true;
  }
  return domainChanged(previous, next) || !sameMarkers(previous.delivered, delivered);
}

function sameMarkers(left: DeliveredMarkers | null, right: DeliveredMarkers | null): boolean {
  if (left === null || right === null) {
    return left === right;
  }
  return left.readingAt === right.readingAt && left.keys.join("\n") === right.keys.join("\n");
}

function pendingMessages(
  messages: readonly AlertDelivery[],
  previous: TelegramAlertState | null,
  readingAt: string | null,
): AlertDelivery[] {
  const sent = new Set(keysFor(previous, readingAt));
  return messages.filter((message) => !sent.has(message.key));
}

function keysFor(state: TelegramAlertState | null, readingAt: string | null): string[] {
  if (state?.delivered == null || readingAt === null || state.delivered.readingAt !== readingAt) {
    return [];
  }
  return [...state.delivered.keys];
}

function markers(readingAt: string | null, keys: readonly string[]): DeliveredMarkers | null {
  if (readingAt === null || keys.length === 0) {
    return null;
  }
  return { readingAt, keys };
}

function domainChanged(previous: TelegramAlertState, next: TelegramAlertState): boolean {
  return (
    previous.latestReading.calendarDate !== next.latestReading.calendarDate ||
    previous.latestReading.centimeters !== next.latestReading.centimeters ||
    previous.establishedTrend !== next.establishedTrend ||
    previous.pendingTrend?.direction !== next.pendingTrend?.direction ||
    previous.pendingTrend?.count !== next.pendingTrend?.count ||
    previous.lastNotice?.kind !== next.lastNotice?.kind ||
    previous.lastNotice?.calendarDate !== next.lastNotice?.calendarDate ||
    previous.lastNotice?.centimeters !== next.lastNotice?.centimeters
  );
}
