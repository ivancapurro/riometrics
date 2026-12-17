// @vitest-environment happy-dom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode, useEffect } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { RIVER_REFRESH_INTERVAL_MS } from "../lib/constants";
import {
  keepReadyOnRefresh,
  type LoadKind,
  type RefreshQueue,
  startQueuedLoad,
  useAutoRefreshTick,
  useAutoRefreshTrigger,
  useRefreshQueue,
} from "./use-auto-refresh";

type QueueRecord = {
  attempt: number;
  loadKind: LoadKind;
};

const ORIGINAL_VISIBILITY_DESCRIPTOR = Object.getOwnPropertyDescriptor(document, "visibilityState");

function TriggerHarness({ onRefresh }: { onRefresh: (() => void) | null }) {
  useAutoRefreshTrigger(onRefresh);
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
  onRender?.({ attempt: queue.attempt, loadKind: queue.loadKind });
  useEffect(() => {
    onQueue?.(queue);
  });
  return (
    <div>
      <span data-testid="queue-attempt">{queue.attempt}</span>
      <span data-testid="queue-kind">{queue.loadKind}</span>
    </div>
  );
}

function setDocumentVisibility(state: DocumentVisibilityState): void {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    value: state,
  });
}

function restoreDocumentVisibility(): void {
  if (ORIGINAL_VISIBILITY_DESCRIPTOR === undefined) {
    delete (document as { visibilityState?: DocumentVisibilityState }).visibilityState;
    return;
  }
  Object.defineProperty(document, "visibilityState", ORIGINAL_VISIBILITY_DESCRIPTOR);
}

afterEach(() => {
  cleanup();
  restoreDocumentVisibility();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("useAutoRefreshTrigger", () => {
  test("fires callback on interval, window focus, and visible visibilitychange", async () => {
    // Arrange
    vi.useFakeTimers();
    setDocumentVisibility("visible");
    const onRefresh = vi.fn();
    render(<TriggerHarness onRefresh={onRefresh} />);

    // Act
    await act(async () => {
      await vi.advanceTimersByTimeAsync(RIVER_REFRESH_INTERVAL_MS);
    });
    fireEvent.focus(window);
    document.dispatchEvent(new Event("visibilitychange"));

    // Assert
    expect(onRefresh).toHaveBeenCalledTimes(3);
  });

  test("ignores visibilitychange when the document is hidden", () => {
    // Arrange
    setDocumentVisibility("hidden");
    const onRefresh = vi.fn();
    render(<TriggerHarness onRefresh={onRefresh} />);

    // Act
    document.dispatchEvent(new Event("visibilitychange"));

    // Assert
    expect(onRefresh).not.toHaveBeenCalled();
  });

  test("does nothing when callback is null", async () => {
    // Arrange
    vi.useFakeTimers();
    setDocumentVisibility("visible");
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
  test("starts with attempt 0 and initial loadKind, and increments with refresh when idle", () => {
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
    expect(screen.getByTestId("queue-attempt").textContent).toBe("0");
    expect(screen.getByTestId("queue-kind").textContent).toBe("initial");

    // Act
    act(() => {
      latestQueue.requestRefresh();
    });

    // Assert
    expect(screen.getByTestId("queue-attempt").textContent).toBe("1");
    expect(screen.getByTestId("queue-kind").textContent).toBe("refresh");
  });

  test("queues at most one trailing refresh while an active load is in flight", () => {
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

    // Act
    act(() => {
      latestQueue.beginLoad();
      latestQueue.requestRefresh();
      latestQueue.requestRefresh();
      latestQueue.requestRefresh();
    });

    // Assert: still attempt 0 while in flight
    expect(screen.getByTestId("queue-attempt").textContent).toBe("0");
    expect(screen.getByTestId("queue-kind").textContent).toBe("initial");

    // Act: finish the in-flight load
    act(() => {
      latestQueue.finishLoad();
    });

    // Assert: exactly one trailing refresh queued
    expect(screen.getByTestId("queue-attempt").textContent).toBe("1");
    expect(screen.getByTestId("queue-kind").textContent).toBe("refresh");
  });

  test("triggers refresh only when refreshTick increments, never on initial mount even in StrictMode", () => {
    // Arrange
    const { rerender } = render(
      <StrictMode>
        <QueueHarness scopeKey="paso" refreshTick={0} />
      </StrictMode>,
    );
    expect(screen.getByTestId("queue-attempt").textContent).toBe("0");
    expect(screen.getByTestId("queue-kind").textContent).toBe("initial");

    // Act
    rerender(
      <StrictMode>
        <QueueHarness scopeKey="paso" refreshTick={1} />
      </StrictMode>,
    );

    // Assert
    expect(screen.getByTestId("queue-attempt").textContent).toBe("1");
    expect(screen.getByTestId("queue-kind").textContent).toBe("refresh");
  });

  test("resets loadKind synchronously to initial when scopeKey changes A -> B -> A after a refresh", () => {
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
      latestQueue.beginLoad();
      latestQueue.finishLoad();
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
      latestQueue.beginLoad();
      latestQueue.finishLoad();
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

  test("changing scopeKey and refreshTick in the same rerender keeps initial loadKind without incrementing attempt", () => {
    // Arrange
    const { rerender } = render(<QueueHarness scopeKey="A" refreshTick={0} />);
    expect(screen.getByTestId("queue-attempt").textContent).toBe("0");
    expect(screen.getByTestId("queue-kind").textContent).toBe("initial");

    // Act
    rerender(<QueueHarness scopeKey="B" refreshTick={1} />);

    // Assert
    expect(screen.getByTestId("queue-attempt").textContent).toBe("0");
    expect(screen.getByTestId("queue-kind").textContent).toBe("initial");

    // Act: a subsequent refreshTick on the new scope does trigger refresh
    rerender(<QueueHarness scopeKey="B" refreshTick={2} />);

    // Assert
    expect(screen.getByTestId("queue-attempt").textContent).toBe("1");
    expect(screen.getByTestId("queue-kind").textContent).toBe("refresh");
  });

  test("changing scopeKey clears in-flight and pending state without requiring manual cancelLoad", () => {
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
    act(() => {
      latestQueue.beginLoad();
      latestQueue.requestRefresh();
    });

    // Act: switch scope without calling cancelLoad manually, then trigger refresh on new scope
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
    expect(screen.getByTestId("queue-attempt").textContent).toBe("1");
    expect(screen.getByTestId("queue-kind").textContent).toBe("refresh");
  });

  test("requestRetry clears pending refresh and increments attempt with initial loadKind", () => {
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

    // Act
    act(() => {
      latestQueue.beginLoad();
      latestQueue.requestRefresh();
      latestQueue.requestRetry();
    });

    // Assert
    expect(screen.getByTestId("queue-attempt").textContent).toBe("1");
    expect(screen.getByTestId("queue-kind").textContent).toBe("initial");

    // Act: finishing after retry does not trigger an extra stale refresh
    act(() => {
      latestQueue.finishLoad();
    });

    expect(screen.getByTestId("queue-attempt").textContent).toBe("1");
  });

  test("cancelLoad clears in-flight, scheduled, and pending state so subsequent scopes are not wedged", () => {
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

    // Act
    act(() => {
      latestQueue.beginLoad();
      latestQueue.requestRefresh();
      latestQueue.cancelLoad();
      latestQueue.requestRefresh();
    });

    // Assert: idle after cancelLoad, so requestRefresh increments immediately
    expect(screen.getByTestId("queue-attempt").textContent).toBe("1");
    expect(screen.getByTestId("queue-kind").textContent).toBe("refresh");
  });
});

describe("startQueuedLoad", () => {
  test("calls beginLoad and finishLoad when run settles without abort", async () => {
    // Arrange
    const queue = { beginLoad: vi.fn(), finishLoad: vi.fn(), cancelLoad: vi.fn() };
    let capturedSignal: AbortSignal | undefined;

    // Act
    startQueuedLoad({
      attempt: 0,
      queue,
      run: async (signal) => {
        capturedSignal = signal;
      },
    });
    await Promise.resolve();
    await Promise.resolve();

    // Assert
    expect(capturedSignal?.aborted).toBe(false);
    expect(queue.beginLoad).toHaveBeenCalledTimes(1);
    expect(queue.finishLoad).toHaveBeenCalledTimes(1);
    expect(queue.cancelLoad).not.toHaveBeenCalled();
  });

  test("cleanup aborts with DOMException AbortError, calls cancelLoad, and skips finishLoad", async () => {
    // Arrange
    const queue = { beginLoad: vi.fn(), finishLoad: vi.fn(), cancelLoad: vi.fn() };
    let resolveRun!: () => void;
    let capturedSignal!: AbortSignal;
    const cleanupLoad = startQueuedLoad({
      attempt: 2,
      queue,
      run: (signal) => {
        capturedSignal = signal;
        return new Promise<void>((resolve) => {
          resolveRun = resolve;
        });
      },
    });

    // Act
    cleanupLoad();
    resolveRun();
    await Promise.resolve();
    await Promise.resolve();

    // Assert
    expect(capturedSignal.aborted).toBe(true);
    expect(capturedSignal.reason).toBeInstanceOf(DOMException);
    expect((capturedSignal.reason as DOMException).name).toBe("AbortError");
    expect(queue.cancelLoad).toHaveBeenCalledTimes(1);
    expect(queue.finishLoad).not.toHaveBeenCalled();
  });
});

describe("keepReadyOnRefresh", () => {
  type Panel = { kind: "loading" } | { kind: "ready"; value: number } | { kind: "unavailable" };

  test("preserves current ready state when a refresh ends unavailable", () => {
    // Arrange
    const current: Panel = { kind: "ready", value: 755 };
    const next: Panel = { kind: "unavailable" };

    // Act
    const kept = keepReadyOnRefresh({ current, next, loadKind: "refresh" });

    // Assert
    expect(kept).toBe(current);
  });

  test("replaces current state on initial load, ready refresh, or when current is not ready", () => {
    // Arrange
    const readyCurrent: Panel = { kind: "ready", value: 721 };
    const unavailable: Panel = { kind: "unavailable" };
    const readyNext: Panel = { kind: "ready", value: 755 };
    const loadingCurrent: Panel = { kind: "loading" };

    // Act / Assert
    expect(
      keepReadyOnRefresh({ current: readyCurrent, next: unavailable, loadKind: "initial" }),
    ).toBe(unavailable);
    expect(
      keepReadyOnRefresh({ current: readyCurrent, next: readyNext, loadKind: "refresh" }),
    ).toBe(readyNext);
    expect(
      keepReadyOnRefresh({ current: loadingCurrent, next: unavailable, loadKind: "refresh" }),
    ).toBe(unavailable);
  });
});
