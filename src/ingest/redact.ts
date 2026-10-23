import { capCodePoints } from "./cap.ts";
import { ERROR_MAX_CHARS, MIN_SECRET_LENGTH } from "./constants.ts";
import type { Redactor } from "./ports.ts";

const REDACTED = "[redacted]";

export function createRedactor(options: { knownSecrets: readonly string[] }): Redactor {
  const known = options.knownSecrets.filter((secret) => secret.length > 0);
  return (error) => redactWith(error, known);
}

export function redactError(error: unknown): string {
  return redactWith(error, []);
}

function redactWith(error: unknown, knownSecrets: readonly string[]): string {
  const text = errorText(error);
  const secrets = [...knownSecrets, ...extractedSecrets(text)];
  const patterned = redactPatterns(text);
  return capCodePoints(replaceSecrets(patterned, secrets), ERROR_MAX_CHARS);
}

function errorText(error: unknown): string {
  if (error instanceof Error) {
    const cause = error.cause === undefined ? "" : ` ${errorText(error.cause)}`;
    return `${error.name}: ${error.message}${cause}`;
  }
  return String(error);
}

function redactPatterns(text: string): string {
  const withoutUrls = text.replace(/postgres(?:ql)?:\/\/[^\s'"<>]+/gi, REDACTED);
  const withoutPasswords = withoutUrls.replace(
    /(^|[?&\s])password\s*=\s*[^\s&'"<>]+/gi,
    `$1${REDACTED}`,
  );
  const withoutUserinfo = withoutPasswords.replace(/[^\s/:@]+:[^\s/:@]+@/g, REDACTED);
  const withoutJson = withoutUserinfo.replace(
    /"password"\s*:\s*"(?:[^"\\]|\\.)*"/gi,
    `"password":"${REDACTED}"`,
  );
  return withoutJson.replace(/Bearer\s+[^\s]+/gi, `Bearer ${REDACTED}`);
}

function extractedSecrets(text: string): string[] {
  const secrets: string[] = [];
  for (const match of text.matchAll(/postgres(?:ql)?:\/\/[^\s'"<>]+/gi)) {
    pushUrlSecrets(secrets, match[0]);
  }
  collect(secrets, text, /password\s*=\s*([^\s&'"<>]+)/gi);
  collect(secrets, text, /[^\s/:@]+:([^\s/:@]+)@/g);
  collect(secrets, text, /"password"\s*:\s*"((?:[^"\\]|\\.)*)"/gi);
  collect(secrets, text, /Bearer\s+([^\s]+)/gi);
  return secrets;
}

function collect(secrets: string[], text: string, pattern: RegExp): void {
  for (const match of text.matchAll(pattern)) {
    pushSecret(secrets, match[1]);
  }
}

function pushUrlSecrets(secrets: string[], urlText: string): void {
  try {
    const url = new URL(urlText);
    pushSecret(secrets, url.password);
    pushSecret(secrets, decodeURIComponent(url.password));
  } catch {
    // Pattern redaction still removes the raw URL text.
  }
}

function pushSecret(secrets: string[], value: string | undefined): void {
  if (value === undefined || value.length < MIN_SECRET_LENGTH) {
    return;
  }
  secrets.push(value);
  try {
    const decoded = decodeURIComponent(value);
    if (decoded !== value && decoded.length >= MIN_SECRET_LENGTH) {
      secrets.push(decoded);
    }
  } catch {
    // The raw secret is already recorded.
  }
}

function replaceSecrets(text: string, secrets: readonly string[]): string {
  let redacted = text;
  for (const secret of longestFirst(secrets)) {
    redacted = replaceOutsideMarkers(redacted, secret);
  }
  return redacted;
}

function longestFirst(secrets: readonly string[]): string[] {
  return [...new Set(secrets.filter((secret) => secret.length > 0))].sort(
    (left, right) => right.length - left.length,
  );
}

function replaceOutsideMarkers(text: string, secret: string): string {
  return text
    .split(REDACTED)
    .map((part) => part.split(secret).join(REDACTED))
    .join(REDACTED);
}
