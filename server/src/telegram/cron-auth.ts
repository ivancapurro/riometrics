import { createHash, timingSafeEqual } from "node:crypto";

const BEARER_PREFIX = "Bearer ";
const SHA256 = "sha256";

type AuthorizeCronInput = {
  authorization: string | null;
  secret: string | undefined;
};

export function authorizeCron(input: AuthorizeCronInput): boolean {
  if (input.secret === undefined || input.secret.length === 0) {
    return false;
  }
  const expected = digest(`${BEARER_PREFIX}${input.secret}`);
  const provided = digest(input.authorization ?? "");
  return timingSafeEqual(expected, provided);
}

function digest(value: string): Buffer {
  return createHash(SHA256).update(value).digest();
}
