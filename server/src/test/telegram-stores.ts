import { createMemoryStateStore, type MemoryStateStore } from "../telegram/memory-state-store.js";
import type { AlertStateStore, TelegramAlertState } from "../telegram/types.js";

export const BLOB_PUT_ERROR = "blob put failed";

export type FailingSaveStoreOptions = {
  initial: TelegramAlertState | null;
  failOnCall: number;
  errorMessage?: string;
};

export function createAfterLoadStore(
  inner: AlertStateStore,
  afterLoad: () => Promise<void>,
): AlertStateStore {
  return {
    async load(signal) {
      const loaded = await inner.load(signal);
      await afterLoad();
      return loaded;
    },
    save: inner.save,
  };
}

export function createFailingSaveStore(options: FailingSaveStoreOptions): MemoryStateStore {
  const inner = createMemoryStateStore(options.initial);
  const errorMessage = options.errorMessage ?? BLOB_PUT_ERROR;
  let saveCalls = 0;
  return {
    async load(signal) {
      return await inner.load(signal);
    },
    async save(input) {
      saveCalls += 1;
      if (saveCalls === options.failOnCall) {
        throw new Error(errorMessage);
      }
      return await inner.save(input);
    },
    read() {
      return inner.read();
    },
    saveCount() {
      return inner.saveCount();
    },
  };
}
