import { describe, expect, test } from "vitest";
import { authorizeCron } from "./cron-auth.js";

describe("authorizeCron", () => {
  test("accepts the bearer secret", () => {
    expect(authorizeCron({ authorization: "Bearer cron-secret", secret: "cron-secret" })).toBe(
      true,
    );
  });

  test("rejects a different secret of the same length", () => {
    expect(authorizeCron({ authorization: "Bearer cron-secreT", secret: "cron-secret" })).toBe(
      false,
    );
  });

  test("rejects a different length instead of throwing", () => {
    expect(() =>
      authorizeCron({ authorization: "Bearer short", secret: "much-longer-secret" }),
    ).not.toThrow();
    expect(authorizeCron({ authorization: "Bearer short", secret: "much-longer-secret" })).toBe(
      false,
    );
    expect(authorizeCron({ authorization: null, secret: "cron-secret" })).toBe(false);
    expect(authorizeCron({ authorization: "Bearer cron-secret", secret: undefined })).toBe(false);
    expect(authorizeCron({ authorization: "Bearer cron-secret", secret: "" })).toBe(false);
  });
});
