import { timingSafeEqual } from "node:crypto";

const BEARER_PREFIX = "Bearer ";

type AuthorizeCronInput = {
  authorization: string | null;
  secret: string | undefined;
};

export function authorizeCron(input: AuthorizeCronInput): boolean {
  if (input.secret === undefined || input.secret.length === 0) {
    return false;
  }
  const expected = Buffer.from(`${BEARER_PREFIX}${input.secret}`);
  const provided = Buffer.from(input.authorization ?? "");
  if (expected.length !== provided.length) {
    return false;
  }
  return timingSafeEqual(expected, provided);
}
