import { StateConflictError } from "./errors.js";
import type { AlertStateStore, TelegramAlertState } from "./types.js";

export type MemoryStateStore = AlertStateStore & {
  read(): TelegramAlertState | null;
  saveCount(): number;
};

export function createMemoryStateStore(
  initial: TelegramAlertState | null = null,
): MemoryStateStore {
  let current = cloneState(initial);
  let revision = initial === null ? 0 : 1;
  let saves = 0;
  const currentVersion = (): string | null => (revision === 0 ? null : String(revision));
  return {
    async load(signal) {
      throwIfAborted(signal);
      return { state: cloneState(current), version: currentVersion() };
    },
    async save(input) {
      throwIfAborted(input.signal);
      if (input.expectedVersion !== currentVersion()) {
        throw new StateConflictError();
      }
      revision += 1;
      saves += 1;
      current = cloneState(input.state);
      return String(revision);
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
