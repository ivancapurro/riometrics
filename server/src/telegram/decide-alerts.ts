import { DISCREPANCY_THRESHOLD_CM, STATE_VERSION } from "./constants.js";
import { crossingKind, crossingStillHolds } from "./crossing.js";
import { levelOf } from "./levels.js";
import {
  assembleMessage,
  correctionSentence,
  crossingSentence,
  discrepancyMessage,
  lateReadingDate,
  stateSentence,
  trendSentence,
} from "./messages.js";
import { decideTrend, observeTrend, type TrendObservation } from "./trend.js";
import type {
  CrossingKind,
  DailyReading,
  DecideAlertsInput,
  DecideAlertsResult,
  DecideDiscrepancyInput,
  DiscrepancyDecision,
  NoticeKind,
  StoredNotice,
  TelegramAlertState,
} from "./types.js";

type AlertMessage = {
  key: string;
  text: string;
};

type Draft = {
  messages: AlertMessage[];
  next: TelegramAlertState | null;
};

type RunContext = {
  previous: TelegramAlertState;
  readings: readonly DailyReading[];
  latest: DailyReading;
  today: string;
  correction: DailyReading | null;
};

export function decideAlerts(input: DecideAlertsInput): DecideAlertsResult {
  const readings = onePerDay(input.readings);
  const latest = readings.at(-1) ?? null;
  if (latest === null) {
    return publish(input.previous, { messages: [], next: input.previous });
  }
  if (input.previous === null) {
    return publish(null, firstRun(readings, latest, input.today));
  }
  const context = runContext({ previous: input.previous, readings, latest, today: input.today });
  return publish(input.previous, nextRun(context), context);
}

export function decideDiscrepancy(input: DecideDiscrepancyInput): DiscrepancyDecision | null {
  const latestIna = onePerDay(input.readings).at(-1) ?? null;
  if (latestIna === null || input.prefecturaReading === null) {
    return null;
  }
  if (latestIna.calendarDate !== input.prefecturaReading.calendarDate) {
    return null;
  }
  if (input.notifiedDate === latestIna.calendarDate) {
    return null;
  }
  const diffCm = Math.abs(latestIna.centimeters - input.prefecturaReading.centimeters);
  if (diffCm <= DISCREPANCY_THRESHOLD_CM) {
    return null;
  }
  return {
    calendarDate: latestIna.calendarDate,
    message: discrepancyMessage({
      calendarDate: latestIna.calendarDate,
      inaCentimeters: latestIna.centimeters,
      prefecturaCentimeters: input.prefecturaReading.centimeters,
    }),
  };
}

function firstRun(readings: readonly DailyReading[], latest: DailyReading, today: string): Draft {
  const trend = decideTrend({
    established: null,
    pending: null,
    observed: observeTrend(readings, latest),
    mode: "first-run",
  });
  return {
    messages: [{ key: "state", text: aboutLatest(latest, today, [stateSentence(latest)]) }],
    next: {
      version: STATE_VERSION,
      latestReading: latest,
      establishedTrend: trend.established,
      pendingTrend: null,
      lastNotice: noticeOf("state", latest),
      delivered: null,
    },
  };
}

function nextRun(context: RunContext): Draft {
  if (context.latest.calendarDate < context.previous.latestReading.calendarDate) {
    return correctionOnly(context);
  }
  if (context.latest.calendarDate === context.previous.latestReading.calendarDate) {
    return sameDay(context);
  }
  return newDay(context);
}

function sameDay(context: RunContext): Draft {
  const recomputed = recomputedKind(context);
  if (unchangedDay(context, recomputed)) {
    return { messages: [], next: context.previous };
  }
  return {
    messages: sameDayMessages(context, recomputed),
    next: withDiscrepancyDate(
      {
        ...context.previous,
        latestReading: context.latest,
        lastNotice: sameDayNotice(context, recomputed),
      },
      context.previous.discrepancyDate,
    ),
  };
}

function newDay(context: RunContext): Draft {
  const observed = observeTrend(context.readings, context.latest);
  const trend = decideTrend({
    established: context.previous.establishedTrend,
    pending: context.previous.pendingTrend,
    observed,
    mode: "later",
  });
  const kind = crossingKind(baselineCentimeters(context), context.latest.centimeters);
  return {
    messages: newDayMessages({ context, kind, observed, trendNotify: trend.notify }),
    next: withDiscrepancyDate(
      {
        version: STATE_VERSION,
        latestReading: context.latest,
        establishedTrend: trend.established,
        pendingTrend: trend.pending,
        lastNotice: newDayNotice(context, kind, trend.notify),
        delivered: null,
      },
      context.previous.discrepancyDate,
    ),
  };
}

function sameDayMessages(context: RunContext, recomputed: CrossingKind | null): AlertMessage[] {
  const messages: AlertMessage[] = [];
  pushCorrection(messages, context, shouldAnnounceSameDay(context, recomputed));
  if (shouldAnnounceSameDay(context, recomputed)) {
    const sentence = crossingSentence(recomputed, context.latest, null);
    messages.push({
      key: recomputed,
      text: aboutLatest(context.latest, context.today, [sentence]),
    });
  }
  return messages;
}

type NewDayFacts = {
  context: RunContext;
  kind: CrossingKind | null;
  observed: TrendObservation | null;
  trendNotify: TrendObservation | null;
};

function newDayMessages(facts: NewDayFacts): AlertMessage[] {
  const messages: AlertMessage[] = [];
  pushCorrection(messages, facts.context, facts.kind !== null);
  pushCrossing(messages, facts);
  pushTrend(messages, facts);
  return messages;
}

function pushCrossing(messages: AlertMessage[], facts: NewDayFacts): void {
  if (facts.kind === null) {
    return;
  }
  const sentence = crossingSentence(facts.kind, facts.context.latest, facts.observed);
  messages.push({
    key: facts.kind,
    text: aboutLatest(facts.context.latest, facts.context.today, [sentence]),
  });
}

function pushTrend(messages: AlertMessage[], facts: NewDayFacts): void {
  if (facts.kind !== null || facts.trendNotify === null) {
    return;
  }
  const sentence = trendSentence(facts.context.latest, facts.trendNotify);
  messages.push({
    key: "trend",
    text: aboutLatest(facts.context.latest, facts.context.today, [sentence]),
  });
}

function pushCorrection(
  messages: AlertMessage[],
  context: RunContext,
  withCrossing: boolean,
): void {
  if (context.correction === null) {
    return;
  }
  messages.push({
    key: "correction",
    text: aboutLatest(context.latest, context.today, [
      correctionSentence(context.correction, context.latest, withCrossing),
    ]),
  });
}

function aboutLatest(latest: DailyReading, today: string, body: readonly string[]): string {
  return assembleMessage({
    centimeters: latest.centimeters,
    level: levelOf(latest.centimeters),
    body,
    lateDate: lateReadingDate(latest.calendarDate, today),
  });
}

function correctionOnly(context: RunContext): Draft {
  if (context.correction === null) {
    return { messages: [], next: context.previous };
  }
  const messages: AlertMessage[] = [];
  pushCorrection(messages, context, false);
  return {
    messages,
    next: withDiscrepancyDate(
      { ...context.previous, lastNotice: noticeAfterCorrection(context) },
      context.previous.discrepancyDate,
    ),
  };
}

function publish(
  previous: TelegramAlertState | null,
  draft: Draft,
  context: RunContext | null = null,
): DecideAlertsResult {
  return {
    messages: draft.messages.map((message) => message.text),
    messageKeys: draft.messages.map((message) => message.key),
    messageCheckpoints: messageCheckpoints(draft.messages, context),
    next: draft.next,
    changed: fingerprint(previous) !== fingerprint(draft.next),
  };
}

function messageCheckpoints(
  messages: readonly AlertMessage[],
  context: RunContext | null,
): readonly (TelegramAlertState | null)[] {
  const first = messages[0];
  if (context === null || messages.length < 2 || first?.key !== "correction") {
    return messages.map(() => null);
  }
  return [correctionCheckpoint(context), ...messages.slice(1).map(() => null)];
}

function correctionCheckpoint(context: RunContext): TelegramAlertState {
  const latestReading =
    context.latest.calendarDate > context.previous.latestReading.calendarDate
      ? baselineReading(context)
      : context.previous.latestReading;
  return withDiscrepancyDate(
    { ...context.previous, latestReading, lastNotice: null },
    context.previous.discrepancyDate,
  );
}

function runContext(input: Omit<RunContext, "correction">): RunContext {
  return { ...input, correction: correctionReading(input.previous, input.readings) };
}

// Only void a crossing when the revised reading no longer meets its threshold;
// an old entry-alert revised into evacuation while latest stays in alert is
// ignored because announcements follow the current level of the latest reading.
function correctionReading(
  previous: TelegramAlertState,
  readings: readonly DailyReading[],
): DailyReading | null {
  const notice = previous.lastNotice;
  if (notice === null || !isCrossingKind(notice.kind)) {
    return null;
  }
  const current = findDate(readings, notice.calendarDate);
  if (current === null || current.centimeters === notice.centimeters) {
    return null;
  }
  if (crossingStillHolds(notice.kind, current.centimeters)) {
    return null;
  }
  return current;
}

function recomputedKind(context: RunContext): CrossingKind | null {
  const prior = readingBefore(context.readings, context.latest.calendarDate);
  if (prior === null) {
    return null;
  }
  return crossingKind(prior.centimeters, context.latest.centimeters);
}

function noticeReplaced(
  notice: StoredNotice | null,
  latest: DailyReading,
  recomputed: CrossingKind | null,
): boolean {
  if (
    notice === null ||
    notice.calendarDate !== latest.calendarDate ||
    !isCrossingKind(notice.kind)
  ) {
    return false;
  }
  return recomputed !== notice.kind;
}

function unchangedDay(context: RunContext, recomputed: CrossingKind | null): boolean {
  return (
    !shouldAnnounceSameDay(context, recomputed) &&
    context.correction === null &&
    sameReading(context.previous.latestReading, context.latest)
  );
}

function sameDayNotice(context: RunContext, recomputed: CrossingKind | null): StoredNotice | null {
  if (shouldAnnounceSameDay(context, recomputed)) {
    return noticeOf(recomputed, context.latest);
  }
  if (noticeReplaced(context.previous.lastNotice, context.latest, recomputed)) {
    return recomputed === null ? null : noticeOf(recomputed, context.latest);
  }
  if (context.correction !== null) {
    return noticeAfterCorrection(context);
  }
  return retarget(context.previous.lastNotice, context.latest);
}

function noticeAfterCorrection(context: RunContext): StoredNotice | null {
  const notice = context.previous.lastNotice;
  if (
    context.correction === null ||
    notice === null ||
    levelOf(context.latest.centimeters) === "normal"
  ) {
    return null;
  }
  return { ...notice, centimeters: context.correction.centimeters };
}

function shouldAnnounceSameDay(
  context: RunContext,
  recomputed: CrossingKind | null,
): recomputed is CrossingKind {
  if (recomputed === null || !levelsChanged(context)) {
    return false;
  }
  return announcedKind(context) !== recomputed;
}

function levelsChanged(context: RunContext): boolean {
  const stored = levelOf(context.previous.latestReading.centimeters);
  return stored !== levelOf(context.latest.centimeters);
}

function announcedKind(context: RunContext): NoticeKind | null {
  const notice = context.previous.lastNotice;
  if (notice === null || notice.calendarDate !== context.latest.calendarDate) {
    return null;
  }
  return notice.kind;
}

function newDayNotice(
  context: RunContext,
  kind: CrossingKind | null,
  trendNotify: TrendObservation | null,
): StoredNotice | null {
  if (kind !== null) {
    return noticeOf(kind, context.latest);
  }
  if (trendNotify !== null) {
    return noticeOf("trend", context.latest);
  }
  if (context.correction !== null) {
    return noticeAfterCorrection(context);
  }
  return context.previous.lastNotice;
}

function retarget(notice: StoredNotice | null, latest: DailyReading): StoredNotice | null {
  if (notice === null || notice.calendarDate !== latest.calendarDate) {
    return notice;
  }
  return { ...notice, centimeters: latest.centimeters };
}

function noticeOf(kind: NoticeKind, reading: DailyReading): StoredNotice {
  return { kind, calendarDate: reading.calendarDate, centimeters: reading.centimeters };
}

function baselineCentimeters(context: RunContext): number {
  return baselineReading(context).centimeters;
}

function baselineReading(context: RunContext): DailyReading {
  const stored = context.previous.latestReading;
  if (levelOf(context.latest.centimeters) !== "normal") {
    return stored;
  }
  return correctedStoredReading(context.correction, stored) ?? stored;
}

function correctedStoredReading(
  correction: DailyReading | null,
  stored: DailyReading,
): DailyReading | null {
  if (correction !== null && correction.calendarDate === stored.calendarDate) {
    return correction;
  }
  return null;
}

function findDate(readings: readonly DailyReading[], date: string): DailyReading | null {
  return readings.find((reading) => reading.calendarDate === date) ?? null;
}

function readingBefore(readings: readonly DailyReading[], date: string): DailyReading | null {
  let prior: DailyReading | null = null;
  for (const reading of readings) {
    if (
      reading.calendarDate < date &&
      (prior === null || reading.calendarDate > prior.calendarDate)
    ) {
      prior = reading;
    }
  }
  return prior;
}

function sameReading(left: DailyReading, right: DailyReading): boolean {
  return left.calendarDate === right.calendarDate && left.centimeters === right.centimeters;
}

function onePerDay(readings: readonly DailyReading[]): DailyReading[] {
  const byDate = new Map<string, DailyReading>();
  for (const reading of readings) {
    byDate.set(reading.calendarDate, reading);
  }
  return [...byDate.values()].sort(byDateAscending);
}

function byDateAscending(left: DailyReading, right: DailyReading): number {
  return left.calendarDate.localeCompare(right.calendarDate);
}

function isCrossingKind(kind: NoticeKind): kind is CrossingKind {
  switch (kind) {
    case "entry-alert":
    case "entry-evacuation":
    case "exit-to-alert":
    case "exit-to-normal":
    case "exit-evacuation-to-normal":
      return true;
    case "state":
    case "trend":
      return false;
    default: {
      const unexpected: never = kind;
      throw new Error(`Unexpected notice: ${String(unexpected)}`);
    }
  }
}

function withDiscrepancyDate(
  state: TelegramAlertState,
  discrepancyDate: string | null | undefined,
): TelegramAlertState {
  if (discrepancyDate === undefined) {
    return state;
  }
  return { ...state, discrepancyDate };
}

function fingerprint(state: TelegramAlertState | null): string {
  if (state === null) {
    return "null";
  }
  return JSON.stringify([
    state.version,
    state.latestReading.calendarDate,
    state.latestReading.centimeters,
    state.establishedTrend,
    state.pendingTrend?.direction ?? null,
    state.pendingTrend?.count ?? null,
    state.lastNotice?.kind ?? null,
    state.lastNotice?.calendarDate ?? null,
    state.lastNotice?.centimeters ?? null,
    state.discrepancyDate ?? null,
  ]);
}
