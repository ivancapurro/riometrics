import { CENTIMETERS_PER_METER } from "./constants.js";
import { InvalidHeightError } from "./errors.js";
import { formatNumberUnit } from "./number-unit.js";
import { parseDigits } from "./parse-digits.js";

const HEIGHT_TEXT = /^-?(?:0|[1-9]\d{0,2})(?:[.,]\d{1,2})?$/;

export function parseHeightCentimeters(text: string): number {
  if (!HEIGHT_TEXT.test(text)) {
    throw new InvalidHeightError(text);
  }
  return heightCentimeters(signedCentimeters(text));
}

export function heightCentimeters(value: number): number {
  if (!Number.isSafeInteger(value)) {
    throw new InvalidHeightError(String(value));
  }
  return value;
}

export function formatHeightMeters(centimeters: number): string {
  const cm = heightCentimeters(centimeters);
  const sign = cm < 0 ? "-" : "";
  const absolute = Math.abs(cm);
  const whole = Math.trunc(absolute / CENTIMETERS_PER_METER);
  const fraction = absolute % CENTIMETERS_PER_METER;
  const meters = `${sign}${whole},${String(fraction).padStart(2, "0")}`;
  return formatNumberUnit(meters, "m");
}

function signedCentimeters(text: string): number {
  const negative = text.startsWith("-");
  const unsigned = negative ? text.slice(1) : text;
  const magnitude = magnitudeCentimeters(unsigned);
  return negative ? -magnitude : magnitude;
}

function magnitudeCentimeters(unsigned: string): number {
  const separator = unsigned.search(/[.,]/);
  const whole = separator === -1 ? unsigned : unsigned.slice(0, separator);
  const fraction = separator === -1 ? "" : unsigned.slice(separator + 1);
  const wholeCm = requiredDigits(whole) * CENTIMETERS_PER_METER;
  const fractionCm = requiredDigits(`${fraction}00`.slice(0, 2));
  return wholeCm + fractionCm;
}

function requiredDigits(text: string): number {
  const parsed = parseDigits(text);
  if (parsed === null) {
    throw new InvalidHeightError(text);
  }
  return parsed;
}
