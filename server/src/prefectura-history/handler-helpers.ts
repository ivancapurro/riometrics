import { EXPECTED_REGION } from "../constants.js";
import { PrefecturaDbConfigError } from "../errors.js";
import { createNeonSqlExecutor } from "./neon-store.js";
import type { NeonSqlExecutor } from "./types.js";

export function defaultLogError(tag: string, reason: string): void {
  console.error(tag, reason);
}

export function isUnexpectedRegion(regionOverride: string | undefined): boolean {
  const raw = regionOverride !== undefined ? regionOverride : process.env.VERCEL_REGION;
  const current = raw || undefined;
  return current !== undefined && current !== EXPECTED_REGION;
}

export function resolveNeonStore<T>(options: {
  store?: T;
  env?: Readonly<Record<string, string | undefined>>;
  envVar: string;
  missingReason: string;
  signal: AbortSignal;
  createStore: (sql: NeonSqlExecutor) => T;
}): T {
  if (options.store) {
    return options.store;
  }
  const env = options.env ?? process.env;
  const dbUrl = env[options.envVar];
  if (!dbUrl) {
    throw new PrefecturaDbConfigError(options.missingReason);
  }
  return options.createStore(createNeonSqlExecutor(dbUrl, options.signal));
}
