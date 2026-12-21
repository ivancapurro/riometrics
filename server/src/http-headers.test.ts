import { describe, expect, test } from "vitest";
import { buildResponseHeaders } from "./http-headers.js";

describe("buildResponseHeaders", () => {
  test("sends the same CORS headers to every caller and no Vary, so the CDN keeps one cached copy", () => {
    // Act
    const headers = buildResponseHeaders({ cacheControl: "public, s-maxage=600" });

    // Assert
    expect(headers.get("access-control-allow-origin")).toBe("*");
    expect(headers.get("access-control-allow-methods")).toBe("GET");
    expect(headers.get("vary")).toBeNull();
  });
});
