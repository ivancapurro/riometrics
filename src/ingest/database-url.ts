import { IngestError } from "./errors.ts";

const STRONG_SSL_MODES: ReadonlySet<string> = new Set(["require", "verify-ca", "verify-full"]);

const TLS_MESSAGE = "DATABASE_URL must set sslmode to require, verify-ca, or verify-full";

export type TlsDatabaseUrl = {
  href: string;
  password: string;
  decodedPassword: string;
  userHost: string;
};

export function readTlsDatabaseUrl(databaseUrl: string): TlsDatabaseUrl {
  const href = databaseUrl.trim();
  const url = parseDatabaseUrl(href);
  assertConnectionShape(url);
  assertStrongTls(sslModes(url));
  return {
    href,
    password: encodedPassword(href),
    decodedPassword: decodePercent(url.password),
    userHost: `${url.username}@${url.hostname}`,
  };
}

export function databaseSecrets(database: TlsDatabaseUrl): string[] {
  return [database.password, database.decodedPassword, database.href, database.userHost];
}

function parseDatabaseUrl(databaseUrl: string): URL {
  try {
    return new URL(databaseUrl);
  } catch {
    throw new IngestError("DATABASE_URL is not a valid URL");
  }
}

function assertConnectionShape(url: URL): void {
  if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
    throw new IngestError("DATABASE_URL must use the postgres or postgresql scheme");
  }
  if (url.username === "" || url.hostname === "" || url.pathname === "" || url.pathname === "/") {
    throw new IngestError("DATABASE_URL must include a user, host, and database name");
  }
}

function sslModes(url: URL): string[] {
  const modes: string[] = [];
  for (const [key, value] of url.searchParams) {
    if (key.toLowerCase() === "sslmode") {
      modes.push(value.toLowerCase());
    }
  }
  return modes;
}

function assertStrongTls(modes: readonly string[]): void {
  if (modes.length === 0 || modes.some((mode) => !STRONG_SSL_MODES.has(mode))) {
    throw new IngestError(TLS_MESSAGE);
  }
}

function encodedPassword(href: string): string {
  const match = /:\/\/[^:/?#]*:([^@/]*)@/.exec(href);
  return match?.[1] ?? "";
}

function decodePercent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
