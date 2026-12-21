// @vitest-environment happy-dom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode, useEffect } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { RIVER_REFRESH_COOLDOWN_MS, RIVER_REFRESH_INTERVAL_MS } from "../lib/constants";
import { restoreDocumentVisibility, setDocumentVisibility } from "../test/document-visibility";
import {
  keepReadyOnRefresh,
  type LoadKind,
  type RefreshQueue,
  useAutoRefreshTick,
  useAutoRefreshTrigger,
  useRefreshQueue,
} from "./use-auto-refresh";

type QueueRecord = {
  loadKind: LoadKind;
};

const PREVIOUS_HEIGHT_CM = 721;
const NEXT_HEIGHT_CM = 755;

function TriggerHarness({
  onRefresh,
  nowMs,
}: {
  onRefresh: (() => void) | null;
  nowMs?: () => number;
}) {
  useAutoRefreshTrigger(onRefresh, nowMs);
  return <div data-testid="trigger-harness" />;
}

function TickHarness() {
  const tick = useAutoRefreshTick();
  return <span data-testid="tick-value">{tick}</span>;
}

function QueueHarness({
  scopeKey,
  refreshTick,
  onRender,
  onQueue,
}: {
  scopeKey: string;
  refreshTick?: number;
  onRender?: (record: QueueRecord) => void;
  onQueue?: (queue: RefreshQueue) => void;
}) {
  const queue = useRefreshQueue({ scopeKey, refreshTick });
  onRender?.({ loadKind: queue.loadKind });
  useEffect(() => {
    onQueue?.(queue);
  });
  return (
    <div>
      <span data-testid="queue-kind">{queue.loadKind}</span>
    </div>
  );
}

type RunHandle = {
  signal: AbortSignal;
  resolve: () => void;
};

function startDeferredRun(queue: RefreshQueue): { handle: RunHandle; cleanup: () => void } {
  let resolve!: () => void;
  let signal!: AbortSignal;
  const cleanupLoad = queue.startLoad((captured) => {
    signal = captured;
    return new Promise<void>((done) => {
      resolve = done;
    });
  });
  return { handle: { signal, resolve }, cleanup: cleanupLoad };
}

type TrackedRun = {
  signal: AbortSignal;
  resolve: () => void;
  loadKind: LoadKind;
};

function EffectHarness({
  scopeKey,
  refreshTick,
  onRun,
}: {
  scopeKey: string;
  refreshTick?: number;
  onRun: (run: TrackedRun) => void;
}) {
  const { loadKind, startLoad } = useRefreshQueue({ scopeKey, refreshTick });
  useEffect(() => {
    return startLoad((signal) => {
      return new Promise<void>((resolve) => {
        onRun({ signal, resolve, loadKind });
      });
    });
  }, [loadKind, onRun, startLoad]);
  return <span data-testid="tracker-kind">{loadKind}</span>;
}

function RetryHarness({
  refreshTick,
  onQueue,
  onRun,
}: {
  refreshTick: number;
  onQueue: (queue: RefreshQueue) => void;
  onRun: (run: { signal: AbortSignal; loadKind: LoadKind }) => void;
}) {
  const queue = useRefreshQueue({ scopeKey: "paso", refreshTick });
  useEffect(() => {
    onQueue(queue);
  });
  useEffect(() => {
    return queue.startLoad((signal) => {
      onRun({ signal, loadKind: queue.loadKind });
      return new Promise<void>(() => undefined);
    });
  }, [onRun, queue.loadKind, queue.startLoad]);
  return <span data-testid="retry-kind">{queue.loadKind}</span>;
}

afterEach(() => {
  cleanup();
  restoreDocumentVisibility();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("useAutoRefreshTrigger", () => {
  test("fires callback on interval, window focus, and visible visibilitychange after cooldown", async () => {
    // Arrange
    vi.useFakeTimers();
    setDocumentVisibility("visible");
    const onRefresh = vi.fn();
    render(<TriggerHarness onRefresh={onRefresh} />);

    // Act / Assert: interval
    await act(async () => {
      await vi.advanceTimersByTimeAsync(RIVER_REFRESH_INTERVAL_MS);
    });
    expect(onRefresh).toHaveBeenCalledTimes(1);

    // Act / Assert: focus after cooldown
    await act(async () => {
      await vi.advanceTimersByTimeAsync(RIVER_REFRESH_COOLDOWN_MS);
    });
    fireEvent.focus(window);
    expect(onRefresh).toHaveBeenCalledTimes(2);

    // Act / Assert: visible visibilitychange after cooldown
    await act(async () => {
      await vi.advanceTimersByTimeAsync(RIVER_REFRESH_COOLDOWN_MS);
    });
    document.dispatchEvent(new Event("visibilitychange"));
    expect(onRefresh).toHaveBeenCalledTimes(3);
  });

  test("suppresses duplicate triggers within the cooldown window", async () => {
    // Arrange
    vi.useFakeTimers();
    setDocumentVisibility("visible");
    const onRefresh = vi.fn();
    render(<TriggerHarness onRefresh={onRefresh} />);

    // Act: visibilitychange followed immediately by focus
    document.dispatchEvent(new Event("visibilitychange"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(RIVER_REFRESH_COOLDOWN_MS - 1);
    });
    fireEvent.focus(window);

    // Assert: single wave within cooldown
    expect(onRefresh).toHaveBeenCalledTimes(1);

    // Act: once cooldown elapses, focus triggers again
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    fireEvent.focus(window);

    // Assert
    expect(onRefresh).toHaveBeenCalledTimes(2);
  });

  test("skips interval refreshes, focus, and visibilitychange while the document is hidden", async () => {
    // Arrange
    vi.useFakeTimers();
    setDocumentVisibility("hidden");
    const onRefresh = vi.fn();
    render(<TriggerHarness onRefresh={onRefresh} />);

    // Act
    await act(async () => {
      await vi.advanceTimersByTimeAsync(RIVER_REFRESH_INTERVAL_MS);
    });
    fireEvent.focus(window);
    document.dispatchEvent(new Event("visibilitychange"));

    // Assert
    expect(onRefresh).not.toHaveBeenCalled();
  });

  test("allows refresh after a backward wall-clock jump", () => {
    // Arrange
    setDocumentVisibility("visible");
    const initialClockMs = 10_000;
    const backwardClockMs = 5_000;
    let currentMs = initialClockMs;
    const onRefresh = vi.fn();
    render(<TriggerHarness onRefresh={onRefresh} nowMs={() => currentMs} />);

    // Act
    fireEvent.focus(window);
    currentMs = backwardClockMs;
    fireEvent.focus(window);

    // Assert
    expect(onRefresh).toHaveBeenCalledTimes(2);
  });

  test("does nothing when callback is null", async () => {
    // Arrange
    vi.useFakeTimers();
    setDocumentVisibility("visible");
    const setIntervalSpy = vi.spyOn(window, "setInterval");
    const addWindowListener = vi.spyOn(window, "addEventListener");
    const addDocListener = vi.spyOn(document, "addEventListener");

    // Act
    render(<TriggerHarness onRefresh={null} />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(RIVER_REFRESH_INTERVAL_MS);
    });
    fireEvent.focus(window);
    document.dispatchEvent(new Event("visibilitychange"));

    // Assert
    expect(setIntervalSpy).not.toHaveBeenCalled();
    expect(addWindowListener).not.toHaveBeenCalledWith("focus", expect.any(Function));
    expect(addDocListener).not.toHaveBeenCalledWith("visibilitychange", expect.any(Function));
  });

  test("clears interval and removes listeners on unmount", async () => {
    // Arrange
    vi.useFakeTimers();
    setDocumentVisibility("visible");
    const onRefresh = vi.fn();
    const { unmount } = render(<TriggerHarness onRefresh={onRefresh} />);

    // Act
    unmount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(RIVER_REFRESH_INTERVAL_MS);
    });
    fireEvent.focus(window);
    document.dispatchEvent(new Event("visibilitychange"));

    // Assert
    expect(onRefresh).not.toHaveBeenCalled();
  });
});

describe("useAutoRefreshTick", () => {
  test("starts at zero and increments on trigger events", () => {
    // Arrange
    render(<TickHarness />);
    expect(screen.getByTestId("tick-value").textContent).toBe("0");

    // Act
    fireEvent.focus(window);

    // Assert
    expect(screen.getByTestId("tick-value").textContent).toBe("1");
  });
});

describe("useRefreshQueue", () => {
  test("deduplicates consecutive requestRefresh calls while a refresh is already scheduled", () => {
    // Arrange
    let latestQueue!: RefreshQueue;
    render(
      <QueueHarness
        scopeKey="paso"
        onQueue={(queue) => {
          latestQueue = queue;
        }}
      />,
    );
    const startLoadRef = latestQueue.startLoad;
    expect(screen.getByTestId("queue-kind").textContent).toBe("initial");

    // Act: call requestRefresh twice before starting the scheduled load
    act(() => {
      latestQueue.requestRefresh();
      latestQueue.requestRefresh();
    });

    // Assert: scheduled state deduplicated to a single transition
    expect(screen.getByTestId("queue-kind").textContent).toBe("refresh");
    expect(latestQueue.startLoad).not.toBe(startLoadRef);
    const afterFirstSchedule = latestQueue.startLoad;
    act(() => {
      latestQueue.requestRefresh();
    });
    expect(latestQueue.startLoad).toBe(afterFirstSchedule);
  });

  test("queues at most one trailing refresh while an active load is in flight", async () => {
    // Arrange
    let latestQueue!: RefreshQueue;
    render(
      <QueueHarness
        scopeKey="paso"
        onQueue={(queue) => {
          latestQueue = queue;
        }}
      />,
    );
    const initialStarter = latestQueue.startLoad;
    const { handle } = startDeferredRun(latestQueue);

    // Act: burst refreshes while initial run is still in flight
    act(() => {
      latestQueue.requestRefresh();
      latestQueue.requestRefresh();
      latestQueue.requestRefresh();
    });

    // Assert: still on initial attempt while in flight
    expect(screen.getByTestId("queue-kind").textContent).toBe("initial");
    expect(latestQueue.startLoad).toBe(initialStarter);

    // Act: settle the in-flight run
    await act(async () => {
      handle.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    // Assert: one trailing refresh transition scheduled
    expect(screen.getByTestId("queue-kind").textContent).toBe("refresh");
    expect(latestQueue.startLoad).not.toBe(initialStarter);

    // Act: run and settle the trailing refresh
    const trailingStarter = latestQueue.startLoad;
    const trailing = startDeferredRun(latestQueue);
    await act(async () => {
      trailing.handle.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    // Assert: no second trailing refresh fired
    expect(latestQueue.startLoad).toBe(trailingStarter);
  });

  test("abort cleanup clears pending refresh so a replacement load does not fire a redundant trailing refresh", async () => {
    // Arrange
    let latestQueue!: RefreshQueue;
    render(
      <QueueHarness
        scopeKey="paso"
        onQueue={(queue) => {
          latestQueue = queue;
        }}
      />,
    );
    const initialStarter = latestQueue.startLoad;
    const first = startDeferredRun(latestQueue);
    act(() => {
      latestQueue.requestRefresh();
    });

    // Act: abort first load, start and settle replacement load
    first.cleanup();
    const replacement = startDeferredRun(latestQueue);
    await act(async () => {
      replacement.handle.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    // Assert: no redundant trailing refresh queued
    expect(first.handle.signal.aborted).toBe(true);
    expect(latestQueue.startLoad).toBe(initialStarter);
  });

  test("a previous scope's finishLoad does not queue a refresh on the new scope", async () => {
    // Arrange
    let latestQueue!: RefreshQueue;
    const onQueue = (queue: RefreshQueue) => {
      latestQueue = queue;
    };
    const { rerender } = render(<QueueHarness scopeKey="A" onQueue={onQueue} />);
    const scopeARun = startDeferredRun(latestQueue);
    act(() => {
      latestQueue.requestRefresh();
    });

    // Act: switch to scope B and resolve scope A's run before cleanup runs
    rerender(<QueueHarness scopeKey="B" onQueue={onQueue} />);
    const scopeBStarter = latestQueue.startLoad;
    await act(async () => {
      scopeARun.handle.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    // Assert: scope B stays initial with unchanged startLoad
    expect(screen.getByTestId("queue-kind").textContent).toBe("initial");
    expect(latestQueue.startLoad).toBe(scopeBStarter);
  });

  test("startLoad cleanup aborts in-flight run with DOMException AbortError and skips trailing refresh", async () => {
    // Arrange
    let latestQueue!: RefreshQueue;
    render(
      <QueueHarness
        scopeKey="paso"
        onQueue={(queue) => {
          latestQueue = queue;
        }}
      />,
    );
    const initialStarter = latestQueue.startLoad;
    const { handle, cleanup: cleanupLoad } = startDeferredRun(latestQueue);
    act(() => {
      latestQueue.requestRefresh();
    });

    // Act: clean up before the run resolves, then resolve it anyway
    cleanupLoad();
    await act(async () => {
      handle.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    // Assert
    expect(handle.signal.aborted).toBe(true);
    expect(handle.signal.reason).toBeInstanceOf(DOMException);
    expect((handle.signal.reason as DOMException).name).toBe("AbortError");
    expect(latestQueue.startLoad).toBe(initialStarter);
    expect(screen.getByTestId("queue-kind").textContent).toBe("initial");
  });

  test("settled cleanup does not clobber scheduled refresh when refreshTick increments in the same commit", async () => {
    // Arrange
    const runs: TrackedRun[] = [];
    const onRun = (run: TrackedRun) => {
      runs.push(run);
    };
    const { rerender } = render(<EffectHarness scopeKey="paso" refreshTick={0} onRun={onRun} />);
    expect(runs).toHaveLength(1);

    // Act: queue a pending refresh by bumping refreshTick while run 1 is in flight
    rerender(<EffectHarness scopeKey="paso" refreshTick={1} onRun={onRun} />);
    expect(runs).toHaveLength(1);

    // Act: settle run 1 (scheduling run 2) and bump refreshTick in the same commit batch
    await act(async () => {
      runs[0]?.resolve();
      await Promise.resolve();
      rerender(<EffectHarness scopeKey="paso" refreshTick={2} onRun={onRun} />);
      await Promise.resolve();
    });

    // Assert: run 1 was not aborted after settling and run 2 executed once without being aborted
    expect(runs).toHaveLength(2);
    expect(runs[0]?.signal.aborted).toBe(false);
    expect(runs[1]?.signal.aborted).toBe(false);
    expect(runs[1]?.loadKind).toBe("refresh");
  });

  test("requestRetry with a simultaneous refreshTick keeps initial loadKind and runs once", () => {
    // Arrange
    let latestQueue!: RefreshQueue;
    const runs: Array<{ signal: AbortSignal; loadKind: LoadKind }> = [];
    const onQueue = (queue: RefreshQueue) => {
      latestQueue = queue;
    };
    const onRun = (run: { signal: AbortSignal; loadKind: LoadKind }) => {
      runs.push(run);
    };

    const { rerender } = render(<RetryHarness refreshTick={0} onQueue={onQueue} onRun={onRun} />);
    expect(runs).toHaveLength(1);

    // Act: batch requestRetry() and a refreshTick increment into one commit
    act(() => {
      latestQueue.requestRetry();
      rerender(<RetryHarness refreshTick={1} onQueue={onQueue} onRun={onRun} />);
    });

    // Assert: initial run aborted, single retry executed with initial loadKind
    expect(runs[0]?.signal.aborted).toBe(true);
    expect(runs).toHaveLength(2);
    expect(runs[1]?.loadKind).toBe("initial");
    expect(runs[1]?.signal.aborted).toBe(false);
  });

  test("triggers refresh only when refreshTick increments, never on initial mount even in StrictMode", () => {
    // Arrange
    const { rerender } = render(
      <StrictMode>
        <QueueHarness scopeKey="paso" refreshTick={0} />
      </StrictMode>,
    );
    expect(screen.getByTestId("queue-kind").textContent).toBe("initial");

    // Act
    rerender(
      <StrictMode>
        <QueueHarness scopeKey="paso" refreshTick={1} />
      </StrictMode>,
    );

    // Assert
    expect(screen.getByTestId("queue-kind").textContent).toBe("refresh");
  });

  test("transitioning refreshTick from undefined to a number on the same scope does not trigger a spurious refresh", () => {
    // Arrange
    const { rerender } = render(<QueueHarness scopeKey="paso" />);
    expect(screen.getByTestId("queue-kind").textContent).toBe("initial");

    // Act: enable refreshTick starting at a non-zero board tick
    rerender(<QueueHarness scopeKey="paso" refreshTick={5} />);

    // Assert: baseline recorded without refreshing
    expect(screen.getByTestId("queue-kind").textContent).toBe("initial");

    // Act: subsequent increment refreshes normally
    rerender(<QueueHarness scopeKey="paso" refreshTick={6} />);
    expect(screen.getByTestId("queue-kind").textContent).toBe("refresh");
  });

  test("resets loadKind synchronously to initial when scopeKey changes A -> B -> A after a refresh", async () => {
    // Arrange
    let latestQueue!: RefreshQueue;
    const seen: QueueRecord[] = [];
    const { rerender } = render(
      <QueueHarness
        scopeKey="A"
        onRender={(record) => seen.push(record)}
        onQueue={(queue) => {
          latestQueue = queue;
        }}
      />,
    );
    act(() => {
      latestQueue.requestRefresh();
    });
    const runA = startDeferredRun(latestQueue);
    await act(async () => {
      runA.handle.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(screen.getByTestId("queue-kind").textContent).toBe("refresh");
    seen.length = 0;

    // Act: switch A -> B
    rerender(
      <QueueHarness
        scopeKey="B"
        onRender={(record) => seen.push(record)}
        onQueue={(queue) => {
          latestQueue = queue;
        }}
      />,
    );

    // Assert: every render for B saw loadKind === "initial"
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((record) => record.loadKind === "initial")).toBe(true);
    expect(screen.getByTestId("queue-kind").textContent).toBe("initial");

    // Arrange: refresh B, then switch back to A
    act(() => {
      latestQueue.requestRefresh();
    });
    const runB = startDeferredRun(latestQueue);
    await act(async () => {
      runB.handle.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(screen.getByTestId("queue-kind").textContent).toBe("refresh");
    seen.length = 0;

    // Act: switch B -> A
    rerender(
      <QueueHarness
        scopeKey="A"
        onRender={(record) => seen.push(record)}
        onQueue={(queue) => {
          latestQueue = queue;
        }}
      />,
    );

    // Assert: switching back to A also resets synchronously to initial
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((record) => record.loadKind === "initial")).toBe(true);
    expect(screen.getByTestId("queue-kind").textContent).toBe("initial");
  });

  test("changing scopeKey and refreshTick in the same rerender keeps initial loadKind until next tick", () => {
    // Arrange
    const { rerender } = render(<QueueHarness scopeKey="A" refreshTick={0} />);
    expect(screen.getByTestId("queue-kind").textContent).toBe("initial");

    // Act
    rerender(<QueueHarness scopeKey="B" refreshTick={1} />);

    // Assert
    expect(screen.getByTestId("queue-kind").textContent).toBe("initial");

    // Act: a subsequent refreshTick on the new scope does trigger refresh
    rerender(<QueueHarness scopeKey="B" refreshTick={2} />);

    // Assert
    expect(screen.getByTestId("queue-kind").textContent).toBe("refresh");
  });

  test("changing scopeKey clears in-flight and pending state so the next scope refreshes immediately", () => {
    // Arrange
    let latestQueue!: RefreshQueue;
    const { rerender } = render(
      <QueueHarness
        scopeKey="A"
        onQueue={(queue) => {
          latestQueue = queue;
        }}
      />,
    );
    startDeferredRun(latestQueue);
    act(() => {
      latestQueue.requestRefresh();
    });

    // Act: switch scope, then trigger refresh on new scope
    rerender(
      <QueueHarness
        scopeKey="B"
        onQueue={(queue) => {
          latestQueue = queue;
        }}
      />,
    );
    act(() => {
      latestQueue.requestRefresh();
    });

    // Assert: new scope starts immediately instead of queueing behind stale inFlight/pending flags
    expect(screen.getByTestId("queue-kind").textContent).toBe("refresh");
  });

  test("requestRetry clears pending refresh and keeps initial loadKind", async () => {
    // Arrange
    let latestQueue!: RefreshQueue;
    render(
      <QueueHarness
        scopeKey="paso"
        onQueue={(queue) => {
          latestQueue = queue;
        }}
      />,
    );
    const { handle } = startDeferredRun(latestQueue);
    const initialStarter = latestQueue.startLoad;

    // Act
    act(() => {
      latestQueue.requestRefresh();
      latestQueue.requestRetry();
    });

    // Assert
    expect(screen.getByTestId("queue-kind").textContent).toBe("initial");
    expect(latestQueue.startLoad).not.toBe(initialStarter);
    const retryStarter = latestQueue.startLoad;

    // Act: settling the old run does not trigger an extra stale refresh
    await act(async () => {
      handle.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(latestQueue.startLoad).toBe(retryStarter);
  });
});

describe("keepReadyOnRefresh", () => {
  type Panel = { kind: "loading" } | { kind: "ready"; value: number } | { kind: "unavailable" };

  const READY_PREVIOUS: Panel = { kind: "ready", value: PREVIOUS_HEIGHT_CM };
  const READY_NEXT: Panel = { kind: "ready", value: NEXT_HEIGHT_CM };
  const LOADING_PANEL: Panel = { kind: "loading" };
  const UNAVAILABLE_PANEL: Panel = { kind: "unavailable" };

  test("preserves current ready state when a refresh ends unavailable", () => {
    // Arrange / Act
    const kept = keepReadyOnRefresh({
      current: READY_PREVIOUS,
      next: UNAVAILABLE_PANEL,
      loadKind: "refresh",
    });

    // Assert
    expect(kept).toBe(READY_PREVIOUS);
  });

  test.each([
    ["initial load ends unavailable", READY_PREVIOUS, UNAVAILABLE_PANEL, "initial" as LoadKind],
    ["refresh returns a new ready state", READY_PREVIOUS, READY_NEXT, "refresh" as LoadKind],
    ["current state is loading", LOADING_PANEL, UNAVAILABLE_PANEL, "refresh" as LoadKind],
  ])("replaces current state when %s", (_case, current, next, loadKind) => {
    // Arrange / Act
    const result = keepReadyOnRefresh({ current, next, loadKind });

    // Assert
    expect(result).toBe(next);
  });
});
