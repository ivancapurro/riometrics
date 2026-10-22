import { LEVEL_MAX_HUNDREDTHS, LEVEL_MIN_HUNDREDTHS } from "./constants.ts";

/**
 * numeric(5,2) text: optional minus, no leading zeros, at most 3 integer
 * digits and 2 fractional digits. Comparison uses the digit text, not Number.
 */
const LEVEL_TEXT = /^-?(?:0|[1-9]\d{0,2})(?:\.\d{1,2})?$/;

export function parseLevel(text: string): string | null {
  if (!LEVEL_TEXT.test(text)) {
    return null;
  }
  return text;
}

export function levelHundredths(text: string): bigint | null {
  if (parseLevel(text) === null) {
    return null;
  }
  return hundredthsOf(text);
}

export function isLevelInRange(text: string): boolean {
  const hundredths = levelHundredths(text);
  if (hundredths === null) {
    return false;
  }
  return hundredths >= LEVEL_MIN_HUNDREDTHS && hundredths <= LEVEL_MAX_HUNDREDTHS;
}

function hundredthsOf(text: string): bigint | null {
  const negative = text.startsWith("-");
  const unsigned = negative ? text.slice(1) : text;
  const parts = unsigned.split(".");
  const whole = parts[0];
  const fraction = parts[1] ?? "";
  if (whole === undefined || !/^\d+$/.test(whole) || !/^\d{0,2}$/.test(fraction)) {
    return null;
  }
  const padded = `${fraction}00`.slice(0, 2);
  const scale = BigInt(whole) * 100n + BigInt(padded);
  return negative ? -scale : scale;
}
