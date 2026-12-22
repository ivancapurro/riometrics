import { artCalendarDate } from "../ina/art-time.js";
import type { DailyReading } from "../ina/types.js";
import { decideAlerts, decideDiscrepancy } from "./decide-alerts.js";
import { StateConflictError } from "./errors.js";
import type {
  AlertStateStore,
  DecideAlertsResult,
  DeliveredMarkers,
  LoadedAlertState,
  TelegramAlertState,
} from "./types.js";

const STATE_CONFLICT_LOG = "Telegram alert run skipped: state updated by another run";
const STATE_REBASELINE_LOG =
  "Telegram alert state was unusable: saved a new baseline without posting";
export const STATE_REBASELINE_PRIVATE_TEXT =
  "Aviso interno: el estado de los avisos no se pudo leer. Guardé la lectura de hoy como nueva base y no publiqué nada en el canal.";

export type SendText = (text: string, signal: AbortSignal) => Promise<void>;

export type AlertDelivery = {
  key: string;
  text: string;
  checkpoint?: TelegramAlertState | null;
};

export type RunTelegramDeps = {
  store: AlertStateStore;
  fetchIna: (signal: AbortSignal) => Promise<readonly DailyReading[]>;
  /** Absent when the public channel is switched off: the state advances and nothing is posted. */
  send?: SendText;
  fetchPrefectura?: (signal: AbortSignal) => Promise<DailyReading | null>;
  sendPrivate?: SendText;
  now: () => Date;
  signal: AbortSignal;
};

export type DeliverAlertsInput = {
  messages: readonly AlertDelivery[];
  previous: TelegramAlertState | null;
  version: string | null;
  next: TelegramAlertState | null;
  reading: DailyReading | null;
  send: SendText;
  store: AlertStateStore;
  signal: AbortSignal;
};

export type RunTelegramResult = {
  sent: number;
};

type DeliveryProgress = {
  keys: readonly string[];
  checkpoint: TelegramAlertState | null;
  state: TelegramAlertState | null;
  version: string | null;
  sent: number;
};

type DeliveryOutcome = {
  sent: number;
  state: TelegramAlertState | null;
  version: string | null;
  conflicted: boolean;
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
  if (loaded.recovered === true) {
    return await saveRecoveredBaseline({ deps, decision, version: loaded.version });
  }
  const outcome = await deliverAlertsWithState(deliveryFor(decision, loaded, deps));
  if (!outcome.conflicted) {
    await maybeNotifyDiscrepancy({
      deps,
      readings,
      state: outcome.state,
      version: outcome.version,
    });
  }
  return { sent: outcome.sent };
}

// A stored state that cannot be read would look like a first run and post the day's
// state message again. Save the new baseline as already delivered instead, and tell
// only the private chat.
async function saveRecoveredBaseline(input: {
  deps: RunTelegramDeps;
  decision: DecideAlertsResult;
  version: string | null;
}): Promise<RunTelegramResult> {
  const { deps, decision, version } = input;
  if (decision.next === null) {
    return { sent: 0 };
  }
  const readingAt = readingMarkerAt(decision.next.latestReading);
  try {
    await deps.store.save({
      state: { ...decision.next, delivered: markers(readingAt, decision.messageKeys) },
      expectedVersion: version,
      signal: deps.signal,
    });
  } catch (error) {
    if (error instanceof StateConflictError) {
      console.warn(STATE_CONFLICT_LOG);
      return { sent: 0 };
    }
    throw error;
  }
  console.warn(STATE_REBASELINE_LOG);
  if (deps.sendPrivate !== undefined) {
    await deps.sendPrivate(STATE_REBASELINE_PRIVATE_TEXT, deps.signal);
  }
  return { sent: 0 };
}

export async function deliverAlerts(input: DeliverAlertsInput): Promise<number> {
  const outcome = await deliverAlertsWithState(input);
  return outcome.sent;
}

async function deliverAlertsWithState(input: DeliverAlertsInput): Promise<DeliveryOutcome> {
  const readingAt = input.reading === null ? null : readingMarkerAt(input.reading);
  const pending = pendingMessages(input.messages, input.previous, readingAt);
  const progress: DeliveryProgress = {
    keys: keysFor(input.previous, readingAt),
    checkpoint: input.previous,
    state: input.previous,
    version: input.version,
    sent: 0,
  };
  try {
    if (pending.length === 0) {
      await saveIdle({ input, readingAt, progress });
      return { sent: 0, state: progress.state, version: progress.version, conflicted: false };
    }
    await deliverPending({ input, pending, readingAt, progress });
    return {
      sent: progress.sent,
      state: progress.state,
      version: progress.version,
      conflicted: false,
    };
  } catch (error) {
    if (error instanceof StateConflictError) {
      console.warn(STATE_CONFLICT_LOG);
      return {
        sent: progress.sent,
        state: progress.state,
        version: progress.version,
        conflicted: true,
      };
    }
    throw error;
  }
}

async function maybeNotifyDiscrepancy(input: {
  deps: RunTelegramDeps;
  readings: readonly DailyReading[];
  state: TelegramAlertState | null;
  version: string | null;
}): Promise<void> {
  const { deps, readings, state, version } = input;
  if (deps.sendPrivate === undefined || deps.fetchPrefectura === undefined) {
    return;
  }
  const prefecturaReading = await safeFetchPrefectura(deps.fetchPrefectura, deps.signal);
  const discrepancy = decideDiscrepancy({
    readings,
    prefecturaReading,
    notifiedDate: state?.discrepancyDate,
  });
  if (discrepancy === null || state === null) {
    return;
  }
  const savedVersion = await saveDiscrepancyState({
    store: deps.store,
    state: { ...state, discrepancyDate: discrepancy.calendarDate },
    expectedVersion: version,
    signal: deps.signal,
  });
  if (savedVersion === null) {
    return;
  }
  await deps.sendPrivate(discrepancy.message, deps.signal);
}

async function safeFetchPrefectura(
  fetchPrefectura: (signal: AbortSignal) => Promise<DailyReading | null>,
  signal: AbortSignal,
): Promise<DailyReading | null> {
  try {
    return await fetchPrefectura(signal);
  } catch (error) {
    if (signal.aborted) {
      throw error;
    }
    return null;
  }
}

async function saveDiscrepancyState(input: {
  store: AlertStateStore;
  state: TelegramAlertState;
  expectedVersion: string | null;
  signal: AbortSignal;
}): Promise<string | null> {
  try {
    return await input.store.save({
      state: input.state,
      expectedVersion: input.expectedVersion,
      signal: input.signal,
    });
  } catch (error) {
    if (error instanceof StateConflictError) {
      console.warn(STATE_CONFLICT_LOG);
      return null;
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
    await saveMarker({ input, base, readingAt, progress });
    await input.send(message.text, input.signal);
    progress.sent += 1;
  }
}

function deliveryFor(
  decision: DecideAlertsResult,
  loaded: LoadedAlertState,
  deps: RunTelegramDeps,
): DeliverAlertsInput {
  if (deps.send === undefined) {
    return deliveryFrom(silenced(decision, loaded.state), loaded, { ...deps, send: sendNothing });
  }
  return deliveryFrom(decision, loaded, { ...deps, send: deps.send });
}

// The channel never saw the notices of a silent run, so the last notice stays the last one
// it did see. A later correction can then only void a notice that was really posted.
function silenced(
  decision: DecideAlertsResult,
  previous: TelegramAlertState | null,
): DecideAlertsResult {
  const next =
    decision.next === null ? null : { ...decision.next, lastNotice: previous?.lastNotice ?? null };
  return { ...decision, messages: [], messageKeys: [], messageCheckpoints: [], next };
}

async function sendNothing(): Promise<void> {
  // A silent run has no messages, so there is nothing to post.
}

function deliveryFrom(
  decision: DecideAlertsResult,
  loaded: LoadedAlertState,
  deps: RunTelegramDeps & { send: SendText },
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

async function saveMarker(context: {
  input: DeliverAlertsInput;
  base: TelegramAlertState | null;
  readingAt: string | null;
  progress: DeliveryProgress;
}): Promise<void> {
  const { input, base, readingAt, progress } = context;
  const delivered = markers(readingAt, progress.keys);
  if (base === null || delivered === null) {
    return;
  }
  const nextState = { ...base, delivered };
  progress.version = await input.store.save({
    state: nextState,
    expectedVersion: progress.version,
    signal: input.signal,
  });
  progress.state = nextState;
}

async function saveIdle(context: {
  input: DeliverAlertsInput;
  readingAt: string | null;
  progress: DeliveryProgress;
}): Promise<void> {
  const { input, readingAt, progress } = context;
  if (input.next === null) {
    return;
  }
  const delivered = markers(readingAt, progress.keys);
  if (!idleChanged(input.previous, input.next, delivered)) {
    return;
  }
  const nextState = { ...input.next, delivered };
  progress.version = await input.store.save({
    state: nextState,
    expectedVersion: progress.version,
    signal: input.signal,
  });
  progress.state = nextState;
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
    previous.lastNotice?.centimeters !== next.lastNotice?.centimeters ||
    (previous.discrepancyDate ?? null) !== (next.discrepancyDate ?? null)
  );
}
