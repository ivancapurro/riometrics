"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { RIVER_REFRESH_COOLDOWN_MS, RIVER_REFRESH_INTERVAL_MS } from "../lib/constants";

export type LoadKind = "initial" | "refresh";
export type QueuedLoadStarter = (run: (signal: AbortSignal) => Promise<void>) => () => void;

export type RefreshQueue = {
  loadKind: LoadKind;
  startLoad: QueuedLoadStarter;
  requestRefresh: () => void;
  requestRetry: () => void;
};

type QueueState = {
  attempt: number;
  kind: LoadKind;
  scopeKey: string;
};

type InternalQueueActions = {
  beginLoad: () => void;
  finishLoad: (runScopeKey: string) => void;
  abortLoad: () => void;
  cancelLoad: () => void;
  requestRefresh: () => void;
  requestRetry: () => void;
};

const VISIBLE_DOCUMENT_STATE: DocumentVisibilityState = "visible";

function defaultNowMs(): number {
  return Date.now();
}

export function useAutoRefreshTrigger(
  onRefresh: (() => void) | null,
  nowMs: () => number = defaultNowMs,
): void {
  const onRefreshRef = useRef(onRefresh);
  const nowMsRef = useRef(nowMs);
  const lastTriggeredAtRef = useRef<number | null>(null);
  const enabled = onRefresh !== null;

  useEffect(() => {
    onRefreshRef.current = onRefresh;
    nowMsRef.current = nowMs;
  }, [onRefresh, nowMs]);

  useEffect(() => {
    if (!enabled) {
      lastTriggeredAtRef.current = null;
      return;
    }
    const trigger = (): void => {
      const callback = onRefreshRef.current;
      if (callback === null) {
        return;
      }
      const now = nowMsRef.current();
      const lastTriggeredAt = lastTriggeredAtRef.current;
      if (lastTriggeredAt !== null) {
        const elapsed = now - lastTriggeredAt;
        if (elapsed >= 0 && elapsed < RIVER_REFRESH_COOLDOWN_MS) {
          return;
        }
      }
      lastTriggeredAtRef.current = now;
      callback();
    };
    const handleVisibleTrigger = (): void => {
      if (document.visibilityState === VISIBLE_DOCUMENT_STATE) {
        trigger();
      }
    };
    const intervalId = window.setInterval(handleVisibleTrigger, RIVER_REFRESH_INTERVAL_MS);
    window.addEventListener("focus", handleVisibleTrigger);
    document.addEventListener("visibilitychange", handleVisibleTrigger);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", handleVisibleTrigger);
      document.removeEventListener("visibilitychange", handleVisibleTrigger);
    };
  }, [enabled]);
}

export function useAutoRefreshTick(nowMs: () => number = defaultNowMs): number {
  const [tick, setTick] = useState(0);
  const bump = useCallback(() => {
    setTick((current) => current + 1);
  }, []);
  useAutoRefreshTrigger(bump, nowMs);
  return tick;
}

export function useRefreshQueue(input: { scopeKey: string; refreshTick?: number }): RefreshQueue {
  const [state, setState] = useState<QueueState>(() => ({
    attempt: 0,
    kind: "initial",
    scopeKey: input.scopeKey,
  }));
  if (state.scopeKey !== input.scopeKey) {
    setState({ attempt: state.attempt, kind: "initial", scopeKey: input.scopeKey });
  }
  const loadKind: LoadKind = state.scopeKey === input.scopeKey ? state.kind : "initial";

  const actions = useQueueActions(setState);
  const lastTickRef = useRef<number | undefined>(input.refreshTick);
  const lastScopeRef = useRef(input.scopeKey);

  useEffect(() => {
    const scopeChanged = lastScopeRef.current !== input.scopeKey;
    lastScopeRef.current = input.scopeKey;
    if (scopeChanged) {
      actions.cancelLoad();
      lastTickRef.current = input.refreshTick;
      return;
    }
    const previousTick = lastTickRef.current;
    lastTickRef.current = input.refreshTick;
    if (
      previousTick !== undefined &&
      input.refreshTick !== undefined &&
      input.refreshTick !== previousTick
    ) {
      actions.requestRefresh();
    }
  }, [input.refreshTick, input.scopeKey, actions]);

  const { attempt, scopeKey } = state;
  const startLoad: QueuedLoadStarter = useCallback(
    (run) => runQueuedAttempt({ attempt, scopeKey, actions, run }),
    [attempt, scopeKey, actions],
  );

  return {
    loadKind,
    startLoad,
    requestRefresh: actions.requestRefresh,
    requestRetry: actions.requestRetry,
  };
}

function useQueueActions(
  setState: (update: (current: QueueState) => QueueState) => void,
): InternalQueueActions {
  const inFlightRef = useRef(false);
  const scheduledRef = useRef(false);
  const pendingRef = useRef(false);

  const beginLoad = useCallback(() => {
    scheduledRef.current = false;
    inFlightRef.current = true;
  }, []);

  const finishLoad = useCallback(
    (runScopeKey: string) => {
      inFlightRef.current = false;
      if (!pendingRef.current) {
        return;
      }
      pendingRef.current = false;
      scheduledRef.current = true;
      setState((current) =>
        current.scopeKey !== runScopeKey
          ? current
          : { ...current, attempt: current.attempt + 1, kind: "refresh" },
      );
    },
    [setState],
  );

  const abortLoad = useCallback(() => {
    inFlightRef.current = false;
    pendingRef.current = false;
  }, []);

  const cancelLoad = useCallback(() => {
    inFlightRef.current = false;
    scheduledRef.current = false;
    pendingRef.current = false;
  }, []);

  const requestRefresh = useCallback(() => {
    if (scheduledRef.current) {
      return;
    }
    if (inFlightRef.current) {
      pendingRef.current = true;
      return;
    }
    scheduledRef.current = true;
    setState((current) => ({ ...current, attempt: current.attempt + 1, kind: "refresh" }));
  }, [setState]);

  const requestRetry = useCallback(() => {
    pendingRef.current = false;
    scheduledRef.current = true;
    setState((current) => ({ ...current, attempt: current.attempt + 1, kind: "initial" }));
  }, [setState]);

  return useMemo(
    () => ({ beginLoad, finishLoad, abortLoad, cancelLoad, requestRefresh, requestRetry }),
    [beginLoad, finishLoad, abortLoad, cancelLoad, requestRefresh, requestRetry],
  );
}

function runQueuedAttempt(input: {
  attempt: number;
  scopeKey: string;
  actions: Pick<InternalQueueActions, "beginLoad" | "finishLoad" | "abortLoad">;
  run: (signal: AbortSignal) => Promise<void>;
}): () => void {
  const controller = new AbortController();
  let settled = false;
  input.actions.beginLoad();
  // Callers pass settled run() wrappers; cleanup aborts controller and releases in-flight state.
  void input.run(controller.signal).finally(() => {
    settled = true;
    if (!controller.signal.aborted) {
      input.actions.finishLoad(input.scopeKey);
    }
  });
  return () => {
    if (settled) {
      return;
    }
    controller.abort(new DOMException(`Attempt ${input.attempt} superseded`, "AbortError"));
    input.actions.abortLoad();
  };
}

type ReadyRequirement<TCurrent extends { kind: string }> = "ready" extends TCurrent["kind"]
  ? unknown
  : { readonly __requiresReadyKind: never };

type UnavailableRequirement<TNext extends { kind: string }> = "unavailable" extends TNext["kind"]
  ? unknown
  : { readonly __requiresUnavailableKind: never };

export function keepReadyOnRefresh<
  TCurrent extends { kind: string },
  TNext extends { kind: string },
>(
  input: { current: TCurrent; next: TNext; loadKind: LoadKind } & ReadyRequirement<TCurrent> &
    UnavailableRequirement<TNext>,
): TCurrent | TNext {
  if (
    input.loadKind === "refresh" &&
    input.next.kind === "unavailable" &&
    input.current.kind === "ready"
  ) {
    return input.current;
  }
  return input.next;
}
