import { artCalendarDate } from "../ina/art-time.js";
import type { DailyReading } from "../ina/types.js";
import { decideAlerts } from "./decide-alerts.js";
import { StateConflictError } from "./errors.js";
import type {
  AlertStateStore,
  DecideAlertsResult,
  DeliveredMarkers,
  LoadedAlertState,
  TelegramAlertState,
} from "./types.js";

const STATE_CONFLICT_LOG = "Telegram alert run skipped: state updated by another run";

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
  version: string | null;
  next: TelegramAlertState | null;
  reading: DailyReading | null;
  send: (text: string, signal: AbortSignal) => Promise<void>;
  store: AlertStateStore;
  signal: AbortSignal;
};

export type RunTelegramResult = {
  sent: number;
};

type DeliveryProgress = {
  keys: readonly string[];
  checkpoint: TelegramAlertState | null;
  version: string | null;
  sent: number;
};

export function readingMarkerAt(reading: DailyReading): string {
  return `${reading.calendarDate}T00:00:00.000Z#${reading.centimeters}`;
}

export async function runTelegramAlerts(deps: RunTelegramDeps): Promise<RunTelegramResult> {
  const loaded = await deps.store.load(deps.signal);
  const readings = await deps.fetchIna(deps.signal);
  const decision = decideAlerts({
    previous: loaded.state,
    readings,
    today: artCalendarDate(deps.now()),
  });
  const sent = await deliverAlerts(deliveryFrom(decision, loaded, deps));
  return { sent };
}

export async function deliverAlerts(input: DeliverAlertsInput): Promise<number> {
  const readingAt = input.reading === null ? null : readingMarkerAt(input.reading);
  const pending = pendingMessages(input.messages, input.previous, readingAt);
  const progress: DeliveryProgress = {
    keys: keysFor(input.previous, readingAt),
    checkpoint: input.previous,
    version: input.version,
    sent: 0,
  };
  try {
    if (pending.length === 0) {
      await saveIdle(input, readingAt, progress.keys);
      return 0;
    }
    await deliverPending({ input, pending, readingAt, progress });
    return progress.sent;
  } catch (error) {
    if (error instanceof StateConflictError) {
      console.warn(STATE_CONFLICT_LOG);
      return progress.sent;
    }
    throw error;
  }
}

async function deliverPending(context: {
  input: DeliverAlertsInput;
  pending: readonly AlertDelivery[];
  readingAt: string | null;
  progress: DeliveryProgress;
}): Promise<void> {
  const { input, pending, readingAt, progress } = context;
  for (let index = 0; index < pending.length; index += 1) {
    const message = pending[index];
    if (message === undefined) {
      continue;
    }
    progress.keys = [...progress.keys, message.key];
    progress.checkpoint = message.checkpoint ?? progress.checkpoint;
    const base =
      index === pending.length - 1 ? (input.next ?? progress.checkpoint) : progress.checkpoint;
    progress.version = await saveMarker({
      input,
      base,
      readingAt,
      keys: progress.keys,
      version: progress.version,
    });
    await input.send(message.text, input.signal);
    progress.sent += 1;
  }
}

function deliveryFrom(
  decision: DecideAlertsResult,
  loaded: LoadedAlertState,
  deps: RunTelegramDeps,
): DeliverAlertsInput {
  const reading = decision.next?.latestReading ?? loaded.state?.latestReading ?? null;
  return {
    messages: decision.messageKeys.map((key, index) => ({
      key,
      text: decision.messages[index] ?? "",
      checkpoint: decision.messageCheckpoints[index] ?? null,
    })),
    previous: loaded.state,
    version: loaded.version,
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
  version: string | null;
}): Promise<string | null> {
  const delivered = markers(progress.readingAt, progress.keys);
  if (progress.base === null || delivered === null) {
    return progress.version;
  }
  return await progress.input.store.save({
    state: { ...progress.base, delivered },
    expectedVersion: progress.version,
    signal: progress.input.signal,
  });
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
  await input.store.save({
    state: { ...input.next, delivered },
    expectedVersion: input.version,
    signal: input.signal,
  });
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
