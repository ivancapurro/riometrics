import { InvalidClockError } from "./errors";

export function clockSkewWarning(offsetMs: number): string {
  if (!Number.isInteger(offsetMs) || offsetMs < 0) {
    throw new InvalidClockError("Clock skew must be a non-negative whole number of milliseconds");
  }
  return `Client clock is behind the morning reading by ${offsetMs} ms`;
}

export function warnIfClockSkew(offsetMs: number | null, warn: (message: string) => void): void {
  if (offsetMs === null) {
    return;
  }
  warn(clockSkewWarning(offsetMs));
}
