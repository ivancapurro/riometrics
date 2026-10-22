import { ERROR_MAX_CHARS, MIN_SECRET_LENGTH } from "./constants.ts";

const REDACTED = "[redacted]";

export function redactError(error: unknown): string {
  const text = errorText(error);
  const secrets = collectSecrets(text);
  const redacted = replaceSecrets(redactPatterns(text), secrets);
  return capError(redacted);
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
  return withoutPasswords.replace(/[^\s/:@]+:[^\s/:@]+@/g, REDACTED);
}

function collectSecrets(text: string): string[] {
  const secrets: string[] = [];
  for (const match of text.matchAll(/postgres(?:ql)?:\/\/[^\s'"<>]+/gi)) {
    pushUrlSecrets(secrets, match[0]);
  }
  for (const match of text.matchAll(/password\s*=\s*([^\s&'"<>]+)/gi)) {
    pushSecret(secrets, match[1]);
  }
  for (const match of text.matchAll(/[^\s/:@]+:([^\s/:@]+)@/g)) {
    pushSecret(secrets, match[1]);
  }
  return secrets;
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
  for (const secret of secrets) {
    redacted = redacted.split(secret).join(REDACTED);
  }
  return redacted;
}

function capError(text: string): string {
  if (text.length <= ERROR_MAX_CHARS) {
    return text;
  }
  return text.slice(0, ERROR_MAX_CHARS);
}
