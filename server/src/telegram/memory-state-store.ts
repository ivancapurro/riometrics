import type { AlertStateStore, TelegramAlertState } from "./types.js";

export type MemoryStateStore = AlertStateStore & {
  read(): TelegramAlertState | null;
  saveCount(): number;
};

export function createMemoryStateStore(
  initial: TelegramAlertState | null = null,
): MemoryStateStore {
  let current = cloneState(initial);
  let saves = 0;
  return {
    async load(signal) {
      throwIfAborted(signal);
      return cloneState(current);
    },
    async save(state, signal) {
      throwIfAborted(signal);
      saves += 1;
      current = cloneState(state);
    },
    read() {
      return cloneState(current);
    },
    saveCount() {
      return saves;
    },
  };
}

function throwIfAborted(signal: AbortSignal): void {
  if (!signal.aborted) {
    return;
  }
  if (signal.reason instanceof Error) {
    throw signal.reason;
  }
  throw new Error("The operation was aborted");
}

function cloneState(state: TelegramAlertState | null): TelegramAlertState | null {
  if (state === null) {
    return null;
  }
  return structuredClone(state);
}
