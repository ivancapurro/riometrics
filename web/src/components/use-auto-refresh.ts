"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { RIVER_REFRESH_INTERVAL_MS } from "../lib/constants";

export type LoadKind = "initial" | "refresh";

export type RefreshQueue = {
  attempt: number;
  loadKind: LoadKind;
  beginLoad: () => void;
  finishLoad: () => void;
  cancelLoad: () => void;
  requestRefresh: () => void;
  requestRetry: () => void;
};

type QueueState = {
  attempt: number;
  kind: LoadKind;
  scopeKey: string;
};

const VISIBLE_DOCUMENT_STATE: DocumentVisibilityState = "visible";

export function useAutoRefreshTrigger(onRefresh: (() => void) | null): void {
  useEffect(() => {
    if (onRefresh === null) {
      return;
    }
    const handleVisibilityChange = (): void => {
      if (document.visibilityState === VISIBLE_DOCUMENT_STATE) {
        onRefresh();
      }
    };
    const intervalId = window.setInterval(onRefresh, RIVER_REFRESH_INTERVAL_MS);
    window.addEventListener("focus", onRefresh);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", onRefresh);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [onRefresh]);
}

export function useAutoRefreshTick(): number {
  const [tick, setTick] = useState(0);
  const bump = useCallback(() => {
    setTick((current) => current + 1);
  }, []);
  useAutoRefreshTrigger(bump);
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
  const lastTickRef = useRef(input.refreshTick ?? 0);
  const lastScopeRef = useRef(input.scopeKey);

  useEffect(() => {
    const scopeChanged = lastScopeRef.current !== input.scopeKey;
    lastScopeRef.current = input.scopeKey;
    if (scopeChanged) {
      actions.cancelLoad();
      if (input.refreshTick !== undefined) {
        lastTickRef.current = input.refreshTick;
      }
      return;
    }
    if (input.refreshTick !== undefined && input.refreshTick !== lastTickRef.current) {
      lastTickRef.current = input.refreshTick;
      actions.requestRefresh();
    }
  }, [input.refreshTick, input.scopeKey, actions]);

  return { attempt: state.attempt, loadKind, ...actions };
}

type QueueActions = Omit<RefreshQueue, "attempt" | "loadKind">;

function useQueueActions(
  setState: (update: (current: QueueState) => QueueState) => void,
): QueueActions {
  const inFlightRef = useRef(false);
  const scheduledRef = useRef(false);
  const pendingRef = useRef(false);

  const beginLoad = useCallback(() => {
    scheduledRef.current = false;
    inFlightRef.current = true;
  }, []);

  const finishLoad = useCallback(() => {
    inFlightRef.current = false;
    if (!pendingRef.current) {
      return;
    }
    pendingRef.current = false;
    scheduledRef.current = true;
    setState((current) => ({ ...current, attempt: current.attempt + 1, kind: "refresh" }));
  }, [setState]);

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
    () => ({ beginLoad, finishLoad, cancelLoad, requestRefresh, requestRetry }),
    [beginLoad, finishLoad, cancelLoad, requestRefresh, requestRetry],
  );
}

export function startQueuedLoad(input: {
  attempt: number;
  queue: Pick<RefreshQueue, "beginLoad" | "finishLoad" | "cancelLoad">;
  run: (signal: AbortSignal) => Promise<void>;
}): () => void {
  const controller = new AbortController();
  input.queue.beginLoad();
  // Callers pass settled run() wrappers; cleanup aborts controller and resets queue flags.
  void input.run(controller.signal).finally(() => {
    if (!controller.signal.aborted) {
      input.queue.finishLoad();
    }
  });
  return () => {
    controller.abort(new DOMException(`Attempt ${input.attempt} superseded`, "AbortError"));
    input.queue.cancelLoad();
  };
}

export function keepReadyOnRefresh<
  TCurrent extends { kind: string },
  TNext extends { kind: string },
>(input: { current: TCurrent; next: TNext; loadKind: LoadKind }): TCurrent | TNext {
  if (
    input.loadKind === "refresh" &&
    input.next.kind === "unavailable" &&
    input.current.kind === "ready"
  ) {
    return input.current;
  }
  return input.next;
}
