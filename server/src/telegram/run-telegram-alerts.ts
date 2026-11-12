import { artCalendarDate } from "../ina/art-time.js";
import type { DailyReading } from "../ina/types.js";
import { decideAlerts } from "./decide-alerts.js";
import type { AlertStateStore, DecideAlertsResult } from "./types.js";

export type RunTelegramDeps = {
  store: AlertStateStore;
  fetchIna: (signal: AbortSignal) => Promise<readonly DailyReading[]>;
  send: (text: string, signal: AbortSignal) => Promise<void>;
  now: () => Date;
  signal: AbortSignal;
};

export type RunTelegramResult = {
  sent: number;
};

export async function runTelegramAlerts(deps: RunTelegramDeps): Promise<RunTelegramResult> {
  const previous = await deps.store.load(deps.signal);
  const readings = await deps.fetchIna(deps.signal);
  const decision = decideAlerts({ previous, readings, today: artCalendarDate(deps.now()) });
  await deliver(decision.messages, deps);
  await persist(decision, deps);
  return { sent: decision.messages.length };
}

async function deliver(messages: readonly string[], deps: RunTelegramDeps): Promise<void> {
  for (const text of messages) {
    await deps.send(text, deps.signal);
  }
}

async function persist(decision: DecideAlertsResult, deps: RunTelegramDeps): Promise<void> {
  if (!decision.changed || decision.next === null) {
    return;
  }
  await deps.store.save(decision.next, deps.signal);
}
